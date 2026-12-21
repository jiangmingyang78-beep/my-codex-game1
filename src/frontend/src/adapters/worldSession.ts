import { registerDefaultFeatures } from "@/core/features/defaultFeatures";
import { createWorldContent } from "@/core/features/flags";
import { loadMeta } from "@/core/meta";
import { getSystems } from "@/core/systems";
import type { DeviceProgress, Form, Past } from "@/timeline/types";
import { futureAdapter } from "./futureAdapter";
import { pastAdapter } from "./pastAdapter";
import { presentAdapter, presentCodec } from "./presentAdapter";
import { type Shard, shardCodecs } from "./storage/codecs";
import type { Manifest } from "./storage/manifest";
import { openWorld } from "./storage/world";
import { environment, worldKey } from "./worldMenu";

const adapters = {
  adventure: pastAdapter,
  survival: presentAdapter,
  forest: futureAdapter,
};
export const shardFor = {
  past: "adventure",
  present: "survival",
  future: "forest",
} as const;
export function inspect(shard: Shard, raw: string, form: Form) {
  if (shardFor[form.era] !== shard) throw new Error("wrong era");
  const body = adapters[shard].inspect(raw, form);
  if (!Object.values(body).every(Number.isFinite))
    throw new Error("invalid coordinates");
  return body;
}
export async function directory() {
  registerDefaultFeatures();
  const systems = getSystems();
  function device(): DeviceProgress {
    const meta = loadMeta(localStorage);
    return {
      metaUnlocks: meta.unlocks,
      unlockedHeroes: meta.unlockedHeroes as DeviceProgress["unlockedHeroes"],
    };
  }
  function hero(id: Past["heroId"]) {
    const hero = systems.data.heroes.get(id);
    return hero ? [{ id, name: hero.name }] : [];
  }
  const heroes = device().unlockedHeroes.flatMap(hero);
  const codecs = shardCodecs(systems, await presentCodec());
  function open(worldId: string) {
    worldKey(worldId);
    return openWorld({
      worldId,
      flags: createWorldContent({ worldId })({ worldId }),
      env: environment,
      device,
      codecs,
      inspectPast: pastAdapter.inspect,
    });
  }
  function canOpen(id: string) {
    let world: ReturnType<typeof openWorld> | undefined;
    try {
      world = open(id);
      const { current, raw, blocked } = world.load();
      if (!current || !raw || blocked) return false;
      inspect(current.active, raw, current.activeForm);
      return true;
    } catch {
      return false;
    } finally {
      world?.dispose();
    }
  }
  function travelHeroes(
    world: ReturnType<typeof openWorld>,
    current: Manifest | null,
    form: Form,
  ) {
    const past =
      current?.activeForm.era === "past"
        ? current.activeForm
        : current?.receipts.find(
            ({ request }) => request.route.targetForm.era === "past",
          )?.request.route.targetForm;
    if (past?.era !== "past") return heroes;
    const unlocked = heroes.filter(({ id }) => id === past.heroId);
    if (unlocked.length || form.era !== "present" || !world.canResumePast(past))
      return unlocked;
    return hero(past.heroId);
  }
  return { open, travelHeroes, device, canOpen };
}
