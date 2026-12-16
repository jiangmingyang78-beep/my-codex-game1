import { launchIntent } from "./launchIntent";
import type { Shard } from "./storage/codecs";
export async function enterWorld(shard: Shard) {
  const intent = launchIntent(new URL(location.href));
  if (intent.kind === "direct_legacy") return true;
  if (intent.kind === "eternal") {
    location.replace("./?launch=eternal");
    return false;
  }
  const { startWorld } = await import("./transitionCoordinator");
  return startWorld(shard, intent);
}
