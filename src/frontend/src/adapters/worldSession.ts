import { registerDefaultFeatures } from "@/core/features/defaultFeatures";
import { loadMeta } from "@/core/meta";
import { getSystems } from "@/core/systems";
import type { Form } from "@/timeline/types";
import { futureAdapter } from "./futureAdapter";
import { pastAdapter } from "./pastAdapter";
import { presentAdapter, presentCodec } from "./presentAdapter";
import { type Shard, shardCodecs } from "./storage/codecs";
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
  const meta = loadMeta(localStorage);
  const heroes = meta.unlockedHeroes.flatMap((id) => {
    const hero = systems.data.heroes.get(id);
    return hero
      ? [
          {
            id: id as Extract<Form, { era: "past" }>["heroId"],
            name: hero.name,
          },
        ]
      : [];
  });
  const device = {
    metaUnlocks: meta.unlocks,
    unlockedHeroes: heroes.map((h) => h.id),
  };
  const codecs = shardCodecs(systems, await presentCodec());
  function open(worldId: string) {
    worldKey(worldId);
    return openWorld({ worldId, env: environment, device, codecs });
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
  return { open, heroes, canOpen };
}
