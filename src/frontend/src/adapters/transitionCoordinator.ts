import { mechWeapon } from "@/core/features/flags";
import type { Command, DeviceProgress, Form, Route } from "@/timeline/types";
import { requireUnlockedHero } from "@/timeline/validate";
import { futureAdapter, prepareFuture } from "./futureAdapter";
import { type LaunchIntent, worldUrl } from "./launchIntent";
import { type LiveWorld, installWorld, loadMechanisms } from "./liveWorld";
import { pastAdapter } from "./pastAdapter";
import type { Shard } from "./storage/codecs";
import { freezeSource } from "./storage/freeze";
import { token } from "./storage/lock";
import type { openWorld } from "./storage/world";
import { checkpointCommands, descentFor } from "./worldActions";
import { controls, failure, recent, worldMenu } from "./worldMenu";
import { directory, inspect, shardFor } from "./worldSession";

type World = ReturnType<typeof openWorld>;
type Preview = Extract<ReturnType<World["target"]>, { status: "preview" }>;
type Intent = Extract<LaunchIntent, { kind: "continue" | "new_world" }>;

export async function showWorlds() {
  try {
    worldMenu((await directory()).canOpen);
  } catch (error) {
    failure(error);
  }
}

export async function startWorld(shard: Shard, intent: Intent) {
  let id = intent.kind === "continue" ? intent.worldId : null;
  let world: World | undefined;
  let preview: Preview | undefined;
  try {
    const fresh = intent.kind === "new_world";
    if (fresh) {
      if (shard !== "survival") {
        location.replace("./survival.html?launch=new_world");
        return false;
      }
      // A URL supplied by the user can never nominate an old camp for creation.
      // Only the current history entry can retry its interrupted first write.
      id =
        typeof history.state?.creating === "string"
          ? String(history.state.creating)
          : token();
      history.replaceState(
        { creating: id },
        "",
        worldUrl("survival", id, "new_world"),
      );
    }
    const catalog = await directory();
    id ??= localStorage.getItem(recent);
    if (!id) {
      worldMenu(catalog.canOpen);
      return false;
    }
    world = catalog.open(id);
    let state = world.load();
    if (state.blocked) throw new Error("damaged pending transaction");
    if (intent.kind === "continue" && intent.transfer) {
      const { txId, ticket, expectedRev } = intent.transfer;
      const result = world.target(txId, ticket, expectedRev);
      if (result.status === "preview") preview = result;
    } else if (state.pending) state = await world.abort(state.pending);
    const { current, raw } = state;
    if (!current && !fresh) throw new Error("world not found");
    const dest = preview?.shard ?? current?.active ?? "survival";
    if (dest !== shard) {
      if (preview) throw new Error("wrong destination");
      location.replace(worldUrl(dest, id, current ? "continue" : "new_world"));
      world.dispose();
      return false;
    }
    const form = preview?.form ??
      current?.activeForm ?? { era: "present", kind: "survivor" };
    const initial = preview?.raw ?? raw;
    if (initial) inspect(shard, initial, form);
    mount(
      world,
      id,
      shard,
      form,
      initial,
      current?.rev ?? 0,
      catalog.travelHeroes(world, current, form),
      catalog.device,
      await loadMechanisms(),
      preview,
    );
    return true;
  } catch (error) {
    // Only cancel a candidate that target() actually authenticated. A stale
    // URL must never cancel someone else's valid pending transaction.
    if (preview)
      await preview.confirm(false).catch((reason) => console.warn(reason));
    world?.dispose();
    failure(error, id);
    return false;
  }
}

function mount(
  world: World,
  id: string,
  shard: Shard,
  form: Form,
  raw: string | null,
  initialRev: number,
  heroes: ReturnType<Awaited<ReturnType<typeof directory>>["travelHeroes"]>,
  device: () => DeviceProgress,
  mechanisms: LiveWorld["mechanisms"],
  preview?: Preview,
) {
  let rev = initialRev;
  const release = freezeSource();
  let painted = false;
  let failed = false;
  let queue = Promise.resolve();
  const timeout = setTimeout(
    () => live.fail(new Error("frame timeout")),
    30000,
  );
  async function persist(
    value: string,
    commands: readonly Command[] = checkpointCommands(live),
  ) {
    inspect(shard, value, form);
    const result = await world.write(
      {
        kind: rev ? "autosave" : "create",
        txId:
          mechWeapon && commands[0]?.commandId.startsWith("mech:")
            ? commands[0].commandId
            : token(),
        expectedRev: rev,
        shard,
        commands,
      },
      value,
    );
    if (result.status !== "committed") throw new Error("publication failed");
    rev = result.rev;
    live.raw = value;
    const check = world.load();
    live.current = check.current;
    live.journal = check.journal;
  }
  async function ready(value: string, snapshot: () => string) {
    const actual = inspect(shard, value, form);
    if (raw) {
      const expected = inspect(shard, raw, form);
      if (
        actual.x !== expected.x ||
        actual.y !== expected.y ||
        actual.hp !== expected.hp
      )
        throw new Error("body mismatch");
    }
    if (preview) {
      const result = await preview.confirm(true);
      if (!("rev" in result) || result.replayed)
        throw new Error("superseded preview");
      rev = result.rev;
    } else if (!raw) await persist(value);
    const check = world.load();
    if (
      check.current?.rev !== rev ||
      check.current.active !== shard ||
      check.pending ||
      failed
    )
      throw new Error("world changed");
    live.current = check.current;
    live.journal = check.journal;
    history.replaceState(null, "", worldUrl(shard, id));
    localStorage.setItem(recent, id);
    controls(
      form,
      heroes,
      (target) => void travel(target, snapshot).catch(live.fail),
    );
    release();
    live.frozen = false;
  }
  async function travel(target: Form, snapshot: () => string) {
    if (live.frozen) return;
    if (target.era === "past")
      requireUnlockedHero(target, device(), world.canResumePast);
    live.frozen = true;
    freezeSource();
    window.dispatchEvent(new Event("emberwood:freeze"));
    const source = snapshot();
    await queue;
    if (failed) return;
    await persist(source);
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
    inspect(next, candidate, target);
    const txId = token();
    let route: Route;
    if (form.era === "present" && target.era !== "present")
      route = { activeForm: form, targetForm: target };
    else if (form.era !== "present" && target.era === "present")
      route = { activeForm: form, targetForm: target };
    else throw new Error("invalid route");
    const descent = descentFor(current, route, txId);
    const result = await world.write(
      {
        kind: "transfer",
        shard: next,
        txId,
        expectedRev: rev,
        descent: mechanisms?.wickReturn(live.journal, descent) ?? descent,
      },
      candidate,
    );
    if (result.status !== "staged") throw new Error("not staged");
    const url = worldUrl(next, id);
    url.searchParams.set("txId", txId);
    url.searchParams.set("ticket", result.ticket);
    url.searchParams.set("expectedRev", String(rev));
    try {
      location.assign(url);
    } catch (error) {
      await world.abort(result.ticket);
      throw error;
    }
  }
  const loaded = world.load();
  const live: LiveWorld = {
    mechanisms,
    readForest: () => world.exportShard("forest"),
    worldId: id,
    current: loaded.current,
    journal: loaded.journal,
    get presentDay(): number {
      return Math.max(
        live.readDay?.() ?? 1,
        live.journal.events.at(-1)?.presentDay ?? 1,
      );
    },
    shard,
    form,
    raw,
    frozen: true,
    save(value, commands) {
      if (live.frozen) return Promise.resolve(false);
      const batch = checkpointCommands(live, commands);
      const task = queue.then(() => {
        if (failed) throw new Error("closed");
        return persist(value, batch);
      });
      queue = task.catch(live.fail);
      return task.then(
        () => true,
        () => false,
      );
    },
    painted(canvas, snapshot) {
      if (painted || failed) return;
      painted = true;
      clearTimeout(timeout);
      try {
        if (!canvas.isConnected || !canvas.width || !canvas.height)
          throw new Error("no surface");
        void ready(snapshot(), snapshot).catch(live.fail);
      } catch (error) {
        live.fail(error);
      }
    },
    fail(error) {
      if (failed) return;
      failed = true;
      clearTimeout(timeout);
      live.frozen = true;
      if (preview && rev === initialRev)
        void preview.confirm(false).catch((reason) => console.warn(reason));
      failure(error, id);
    },
  };
  installWorld(live);
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) {
      clearTimeout(timeout);
      world.dispose();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) location.replace(worldUrl(shard, id));
  });
}
