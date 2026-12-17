import { deserializeWorld, saveChecksum } from "./rleSaveCodec";
import { isRecord } from "./saveMigration";

const mode = "survival";
export const survivalSaveLimit = 512 * 1024;

export function exportSurvivalFile(
  payload: object,
  generation: number | null,
): string {
  return JSON.stringify({
    mode,
    schemaVersion: 1,
    generation,
    payload,
    checksum: saveChecksum([generation, payload]),
  });
}

export function parseSurvivalFile(json: string, generation: number | null) {
  if (
    json.length > survivalSaveLimit ||
    (json.length * 3 > survivalSaveLimit &&
      new TextEncoder().encode(json).byteLength > survivalSaveLimit)
  )
    throw new Error("This file exceeds the 512 KB limit.");
  const root: unknown = JSON.parse(json);
  if (!isRecord(root)) throw new Error("Choose a valid Survival save file.");
  const payload = root.mode === undefined ? root : root.payload;
  if (root.mode !== undefined) {
    if (
      root.mode !== mode ||
      root.schemaVersion !== 1 ||
      root.generation !== generation
    )
      throw new Error("This save is for another game mode or version.");
    if (root.checksum !== saveChecksum([generation, payload]))
      throw new Error("The save checksum does not match.");
  }
  const { id, payload: validated } = validateSurvivalPayload(payload);
  deserializeWorld(validated.worldGrid);
  return { id, payload: validated };
}

// Local checkpoints need the same structural checks without the portable file size cap.
export function validateSurvivalPayload(payload: unknown) {
  if (
    !isRecord(payload) ||
    !isRecord(payload.survival) ||
    !isRecord(payload.hero)
  )
    throw new Error("Choose a valid Survival save file.");
  const { survival, hero } = payload;
  const seed = survival.seed ?? null;
  if (
    (seed !== null &&
      (!Number.isSafeInteger(seed) ||
        Number(seed) < 0 ||
        Number(seed) > 0xffffffff)) ||
    !Number.isFinite(survival.age) ||
    Number(survival.age) < 0 ||
    ![hero.x, hero.y, hero.hp, hero.dx ?? 0, hero.dy ?? 1].every(
      Number.isFinite,
    ) ||
    ![hero.x, hero.y].every((n) => Math.abs(Number(n)) <= 0x1000000) ||
    Number(hero.hp) < 0 ||
    Number(hero.hp) > 100 ||
    !isRecord(survival.stock) ||
    !isRecord(survival.plots) ||
    !isRecord(survival.builds) ||
    !Array.isArray(survival.animals) ||
    !survival.animals.every(
      (a) =>
        isRecord(a) &&
        Number.isFinite(a.x) &&
        Number.isFinite(a.y) &&
        isRecord(a.home) &&
        Number.isFinite(a.home.x) &&
        Number.isFinite(a.home.y),
    ) ||
    !Object.values(survival.stock).every(
      (n) => Number.isSafeInteger(n) && Number(n) >= 0,
    )
  )
    throw new Error("The character or world data is invalid.");
  return { id: seed === null ? "classic" : String(seed), payload };
}
