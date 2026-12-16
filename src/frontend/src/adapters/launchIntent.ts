import type { Shard } from "./storage/codecs";

export type LaunchIntent =
  | { kind: "new_world" }
  | {
      kind: "continue";
      worldId: string | null;
      transfer?: { txId: string; ticket: string; expectedRev: number };
    }
  | { kind: "direct_legacy"; entry: Shard | "home" }
  | { kind: "eternal" };

export function launchIntent(url: URL): LaunchIntent {
  const q = url.searchParams;
  const worldId = q.get("worldId");
  switch (q.get("launch")) {
    case "new_world":
      return { kind: "new_world" };
    case "continue":
      return {
        kind: "continue",
        worldId,
        transfer: q.has("txId")
          ? {
              txId: q.get("txId")!,
              ticket: q.get("ticket") ?? "",
              expectedRev: Number(q.get("expectedRev") ?? Number.NaN),
            }
          : undefined,
      };
    case "eternal":
      return { kind: "eternal" };
    default:
      return {
        kind: "direct_legacy",
        entry: url.pathname.endsWith("/survival.html")
          ? "survival"
          : url.pathname.endsWith("/forest-edge.html")
            ? "forest"
            : url.hash === "#adventure" || q.get("mode") === "adventure"
              ? "adventure"
              : "home",
      };
  }
}

const pages = {
  adventure: "./",
  survival: "./survival.html",
  forest: "./forest-edge.html",
};
export function worldUrl(
  shard: Shard,
  worldId: string,
  launch = "continue",
  base = location.href,
) {
  const url = new URL(pages[shard], base);
  url.searchParams.set("launch", launch);
  url.searchParams.set("worldId", worldId);
  return url;
}
