import {
  isRecord,
  playtestSaveGeneration,
  scopedSaveKey,
} from "../core/saveMigration.ts";

export function worldReadMessage(status) {
  if (status === "retired")
    return "This camp uses a retired map format. Export its archive or enter a seed to start a current world.";
  if (status === "future")
    return "This camp was saved in a newer version. Open it with a compatible version, import a backup, or choose another seed.";
  if (status === "unreadable")
    return "Could not access browser storage. Check storage permissions, then retry, or return to the main menu.";
  return "Could not read that saved world. Export its archive, import a backup, or choose another seed.";
}

export function createSurvivalCheckpoints(generation, version, hydrate) {
  function slot(id, prefix) {
    return id === "classic" ? prefix : `${prefix}-${id}`;
  }
  const currentKey = (id) =>
    slot(id, scopedSaveKey(`emberwood-survival-1:g${generation}`));

  function readCheckpoint(id) {
    const key = currentKey(id);
    const raw = localStorage.getItem(key);
    if (raw !== null || playtestSaveGeneration !== null) return { key, raw };
    const legacy = slot(id, "emberwood-survival-1");
    const old = localStorage.getItem(legacy);
    return old === null ? { key, raw } : { key: legacy, raw: old };
  }

  function readSave(id) {
    let checkpoint;
    try {
      checkpoint = readCheckpoint(id);
    } catch {
      return { id, status: "unreadable" };
    }
    const { key, raw } = checkpoint;
    if (raw === null) return { id, status: "missing", checkpoint };
    try {
      const payload = JSON.parse(raw);
      const savedGeneration = payload?.survival?.generationVersion;
      if (
        (Number.isSafeInteger(payload?.version) && payload.version > version) ||
        (Number.isSafeInteger(savedGeneration) && savedGeneration > generation)
      )
        return { id, status: "future", checkpoint };
      // Generation 4 used a retired map format in the unscoped slot.
      // Creating a current generation world keeps that archive in its own key.
      if (
        savedGeneration === 4 &&
        key !== currentKey(id) &&
        Number.isSafeInteger(payload?.version) &&
        payload.version >= 1 &&
        payload.survival.seed === (id === "classic" ? null : Number(id))
      )
        return { id, status: "retired", checkpoint };
      const hero = payload?.hero;
      const survival = payload?.survival;
      if (
        !isRecord(hero) ||
        ![hero.x, hero.y, hero.hp, hero.dx ?? 0, hero.dy ?? 1].every(
          Number.isFinite,
        ) ||
        !isRecord(survival?.stock) ||
        !Number.isFinite(survival.age) ||
        survival.age < 0 ||
        !isRecord(survival.builds) ||
        !isRecord(survival.plots) ||
        !Array.isArray(survival.animals)
      )
        return { id, status: "damaged", checkpoint };
      const save = hydrate(payload);
      const seed = id === "classic" ? null : Number(id);
      if (save && save.survival.seed === seed)
        return { id, status: "valid", checkpoint, save };
    } catch {
      return { id, status: "damaged", checkpoint };
    }
    return { id, status: "damaged", checkpoint };
  }

  function writeCheckpoint(id, previous, raw) {
    const actual = readCheckpoint(id);
    if (actual.key !== previous.key || actual.raw !== previous.raw)
      throw new Error(
        "This world changed in another tab. Reload it before saving again.",
      );
    const key = currentKey(id);
    localStorage.setItem(key, raw);
    return { key, raw };
  }

  return { readCheckpoint, readSave, writeCheckpoint };
}
