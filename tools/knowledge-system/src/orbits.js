// Pure orbital math. Positions follow JPL's approximate Keplerian elements;
// distances are compressed logarithmically so Mercury and Neptune fit on one
// screen while keeping their order and eccentric shapes.
const RAD = Math.PI / 180;
export const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;

export const daysSinceJ2000 = (ms) => (ms - J2000_MS) / DAY_MS;
export const dateFromDays = (days) => new Date(J2000_MS + days * DAY_MS);

/** Sidereal period in days from the semi-major axis (Kepler's third law). */
export const periodDays = (a) => 365.25636 * a ** 1.5;

export function solveKepler(M, e) {
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 30; k++) {
    const step = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    E -= step;
    if (Math.abs(step) < 1e-12) break;
  }
  return E;
}

/** Heliocentric ecliptic position in AU for elements { a, e, i, L, peri, node } in degrees. */
export function heliocentric(el, days) {
  const n = 360 / periodDays(el.a);
  const M = ((((el.L - el.peri + n * days) % 360) + 540) % 360 - 180) * RAD;
  const E = solveKepler(M, el.e);
  const xp = el.a * (Math.cos(E) - el.e);
  const yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  return rotate(xp, yp, el);
}

function rotate(xp, yp, el) {
  const w = (el.peri - el.node) * RAD;
  const O = el.node * RAD;
  const I = el.i * RAD;
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  return {
    x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    z: sw * sI * xp + cw * sI * yp,
  };
}

/** Closed orbit outline in AU, sampled by eccentric anomaly. */
export function orbitPath(el, samples = 160) {
  const pts = [];
  for (let k = 0; k <= samples; k++) {
    const E = (k / samples) * Math.PI * 2;
    pts.push(rotate(el.a * (Math.cos(E) - el.e), el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E), el));
  }
  return pts;
}

export const SCALE = { inner: 70, perOctave: 112 };

/** Maps a distance in AU to world units: r -> 70 + 112 * log2(1 + r). */
export const compressRadius = (au) => SCALE.inner + SCALE.perOctave * Math.log2(1 + au);

export function toWorld(p) {
  const r = Math.hypot(p.x, p.y, p.z);
  if (r === 0) return { x: 0, y: 0, z: 0 };
  const k = compressRadius(r) / r;
  return { x: p.x * k, y: p.y * k, z: p.z * k };
}

/** Deterministic 0..1 generator seeded from a string, for belt and comet layout. */
export function seededRandom(seed) {
  let h = 2166136261;
  for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
