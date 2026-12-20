// Only ordinary Adventure primaries. Never inspect backups, world shards or other games.
export const adventurePrimary = /^(?:emberwood-playtest:v([1-9]\d*):)?emberwood-torch:run:v1$/;

type Slots = Record<string, string | null>;

export function selectAdventurePrimary(before: Slots, after: Slots, playtest: boolean) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed = [...keys].filter(
    key => adventurePrimary.test(key) && after[key] !== before[key],
  );
  if (changed.length !== 1) {
    throw new Error("Expected one changed Adventure primary, found " + changed.length);
  }
  const key = changed[0];
  const generation = adventurePrimary.exec(key)?.[1];
  if (playtest !== (generation !== undefined)) {
    throw new Error("Adventure primary belongs to the wrong build");
  }

  const raw = after[key];
  if (!raw) throw new Error("Missing disposable Adventure save");
  const save = parsePrimary(raw);
  const expected = generation === undefined ? undefined : Number(generation);
  if ((playtest && !Number.isSafeInteger(expected)) || save.playtestGeneration !== expected) {
    throw new Error("Adventure primary generation mismatch");
  }
  const previous = before[key];
  if (previous != null && save.savedAt <= parsePrimary(previous).savedAt) {
    throw new Error("Adventure save revision did not advance");
  }
  return raw;
}

function parsePrimary(raw: string) {
  let save;
  try {
    save = JSON.parse(raw);
  } catch {
    throw new Error("Invalid Adventure primary JSON");
  }
  const id = save?.state?.runId;
  if (typeof id !== "string" || !id.trim() || !Number.isSafeInteger(save.savedAt) || save.savedAt < 0) {
    throw new Error("Invalid Adventure run ID or revision");
  }
  return save;
}
