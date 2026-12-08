import { HUD_ENTITY, hudWorld } from "@/core/ecs/hudTraits";

let owner: object | undefined;

export function claimHud(session: object): () => void {
  owner = session;
  return () => {
    if (owner !== session) return;
    owner = undefined;
    hudWorld.clearEntity(HUD_ENTITY);
  };
}

export function resetHud(): void {
  owner = undefined;
  hudWorld.clearEntity(HUD_ENTITY);
}
