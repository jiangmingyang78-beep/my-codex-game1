import { getBrowserStorage } from "./storage";

export interface PlayerFeedback {
  shake: boolean;
  heroFlashes: boolean;
  largeHud: boolean;
  volume: number;
}

const key = "emberwood-torch:feedback:v1";
const defaults: PlayerFeedback = {
  shake: true,
  heroFlashes: true,
  largeHud: false,
  volume: 1,
};

export function normalizePlayerFeedback(raw: unknown): PlayerFeedback {
  const input =
    raw && typeof raw === "object" ? (raw as Partial<PlayerFeedback>) : {};
  return {
    shake: input.shake !== false,
    heroFlashes: input.heroFlashes !== false,
    largeHud: input.largeHud === true,
    volume:
      typeof input.volume === "number" && Number.isFinite(input.volume)
        ? Math.min(1, Math.max(0, input.volume))
        : defaults.volume,
  };
}

function parse(raw: string | null): PlayerFeedback {
  try {
    return normalizePlayerFeedback(JSON.parse(raw ?? "null"));
  } catch {
    return defaults;
  }
}

function read(): PlayerFeedback {
  try {
    return parse(getBrowserStorage()?.getItem(key) ?? null);
  } catch {
    return defaults;
  }
}

let current = read();
let pending: Partial<PlayerFeedback> | null = null;
const listeners = new Set<() => void>();

export const getPlayerFeedback = () => current;
export const defaultPlayerFeedback = () => defaults;
export const getPlayerFeedbackSavePending = () => pending !== null;

export function updatePlayerFeedback(patch: Partial<PlayerFeedback>): void {
  current = normalizePlayerFeedback({ ...current, ...patch });
  pending = { ...pending, ...patch };
  try {
    const storage = getBrowserStorage();
    if (storage) {
      // Retry only touched fields, not the tab's potentially stale snapshot.
      const stored = parse(storage.getItem(key));
      const next = normalizePlayerFeedback({ ...stored, ...pending });
      storage.setItem(key, JSON.stringify(next));
      current = next;
      pending = null;
    }
  } catch {
    // Keep local edits pending if the latest record cannot be read or written.
  }
  for (const listener of listeners) listener();
}

export function subscribePlayerFeedback(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function allowCameraShake(
  pref: PlayerFeedback,
  systemReducedMotion: boolean,
): boolean {
  return !systemReducedMotion && pref.shake;
}
