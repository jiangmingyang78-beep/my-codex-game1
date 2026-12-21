// Only gate additions. Never gate knowledge, blueprints, history, the eastern
// beacon, night wolves, deer noncombat, existing equipment or combat.
// Each entry lists its owning workstream, purpose and planned removal gate.
// Keep the disabled panel out of production chunks, including lazy chunks.
export const graph = false; // F1 provenance team: graph UI. Remove at F1 acceptance.
export const ancientTree = false; // F2 ecology team: ancient tree. Remove at F2 acceptance.
export const lighthouse = false; // F3 ending team: beacon view. Remove at F3 acceptance.
export const mechWeapon = false; // G3 gear team. Remove at G3 acceptance.
const defaults = Object.freeze({
  graph,
  ancientTree,
  lighthouse,
  bird: false, // G2 fauna team: bird encounters. Remove at G2 acceptance.
  wolf: false, // G1 fauna team: new wolf encounters. Remove at G1 acceptance.
  mechWeapon,
});

type ContentKey = keyof typeof defaults;
export type ContentFlags = Readonly<Record<ContentKey, boolean>>;
type World = { readonly worldId: string };

// Keep the reader with the session, outside the save. Journal identity changes
// on travel and replay, but the world ID and this snapshot stay the same.
function bindWorld({ worldId }: World, flags: ContentFlags) {
  return (journal: World): ContentFlags => {
    if (journal.worldId !== worldId) throw new Error("wrong content world");
    return flags;
  };
}

export function createWorldContent(world: World) {
  return bindWorld(world, defaults);
}

// The unit runner uses Vite SSR. No override path in the game client.
export function createContentFixture(
  world: World,
  enabled: readonly ContentKey[],
) {
  if (!import.meta.env.SSR) throw new Error("test fixture only");
  const flags: Record<ContentKey, boolean> = { ...defaults };
  for (const key of enabled) {
    if (!Object.hasOwn(defaults, key)) throw new Error("unknown content flag");
    flags[key] = true;
  }
  return bindWorld(world, Object.freeze(flags));
}
