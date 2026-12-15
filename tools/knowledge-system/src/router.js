const GALAXY = "galaxy";
const BLACK_HOLE = "black-hole";
const SOLAR = "solar";

export function parseHash(hash = "") {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw || raw === GALAXY) return { kind: GALAXY, core: false };
  if (raw === BLACK_HOLE) return { kind: GALAXY, core: true };
  if (raw === SOLAR) return { kind: SOLAR };
  try {
    return { kind: "target", id: decodeURIComponent(raw) };
  } catch {
    return { kind: GALAXY, core: false };
  }
}

export function formatHash(route) {
  if (route.kind === GALAXY) return route.core ? `#${BLACK_HOLE}` : `#${GALAXY}`;
  if (route.kind === SOLAR) return `#${SOLAR}`;
  return `#${encodeURIComponent(route.id)}`;
}
