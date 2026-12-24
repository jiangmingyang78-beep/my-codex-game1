import type { Form, Route } from "@/timeline/types";
import { prepareBrook } from "./frozenBrook";
import { futureAdapter, prepareFuture } from "./futureAdapter";
import { type LaunchIntent, worldUrl } from "./launchIntent";
import type { LiveWorld } from "./liveWorld";
import { pastAdapter } from "./pastAdapter";
import { token } from "./storage/lock";
import type { openWorld } from "./storage/world";
import { descentFor } from "./worldActions";
import { inspect, shardFor } from "./worldSession";

export type Destination = "frozen_brook";
export type Travel = (target: Form, destination?: Destination) => void;

type World = ReturnType<typeof openWorld>;
type Preview = Extract<ReturnType<World["target"]>, { status: "preview" }>;
type Intent = Extract<LaunchIntent, { kind: "continue" | "new_world" }>;

export function campRoute(activeForm: Form, targetForm: Form): Route {
  if (activeForm.era === "present" && targetForm.era !== "present")
    return { activeForm, targetForm };
  if (activeForm.era !== "present" && targetForm.era === "present")
    return { activeForm, targetForm };
  throw new Error("invalid route");
}

// Only a verified preview can be confirmed by the destination's first frame.
// A committed ticket reloads the active shard without applying its rewards again.
export async function resumeTravel(world: World, intent: Intent) {
  let preview: Preview | undefined;
  let state = world.load();
  if (state.blocked) throw new Error("damaged pending transaction");
  if (intent.kind === "continue" && intent.transfer) {
    const { txId, ticket, expectedRev } = intent.transfer;
    const result = world.target(txId, ticket, expectedRev);
    if (result.status === "preview") preview = result;
  } else if (state.pending) state = await world.abort(state.pending);
  return { state, preview };
}

// The caller freezes input and drains the save queue before staging a trip.
// Settlement stays in the destination's atomic publication, including returns.
export async function stageTravel(
  world: World,
  live: LiveWorld,
  route: Route,
  rev: number,
  navigate: (url: URL) => void,
  destination?: Destination,
) {
  const { targetForm: target } = route;
  const id = live.worldId;
  const { current } = world.load();
  if (!current || current.rev !== rev) throw new Error("stale checkpoint");
  const next = shardFor[target.era];
  let candidate: string;
  if (current.shards[next]) candidate = world.exportShard(next);
  else if (target.era === "future") candidate = futureAdapter.create();
  else if (target.era === "past") candidate = pastAdapter.create(target);
  else throw new Error("missing camp");
  if (target.era === "future")
    candidate = prepareFuture(candidate, live.journal, live.presentDay);
  if (destination === "frozen_brook") {
    if (target.era !== "past") throw new Error("invalid destination");
    candidate = prepareBrook(candidate, target);
  }
  inspect(next, candidate, target);
  const txId = token();
  const result = await world.write(
    {
      kind: "transfer",
      shard: next,
      txId,
      expectedRev: rev,
      descent: descentFor(current, route, txId),
    },
    candidate,
  );
  if (result.status !== "staged") throw new Error("not staged");
  const url = worldUrl(next, id);
  url.searchParams.set("txId", txId);
  url.searchParams.set("ticket", result.ticket);
  url.searchParams.set("expectedRev", String(rev));
  try {
    navigate(url);
  } catch (error) {
    await world.abort(result.ticket);
    throw error;
  }
}
