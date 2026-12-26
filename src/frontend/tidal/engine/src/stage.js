export const adult = [170, 145, 0, 190, 80, 95, 42];
export function stageOf(a) {
  if (a.egg > 0) return "egg";
  if (a.age >= adult[a.k]) return a.sex ? "male" : "female";
  if (a.k === 4 && (a.wing ?? a.age) < 26) return "nest";
  if (a.k === 6 && a.age >= 27) return "pupa";
  return "young";
}
function anchored(a) {
  const stage = stageOf(a);
  return stage === "egg" || stage === "nest" || stage === "pupa";
}
export function motion(a, wet) {
  const s = stageOf(a);
  if (["nurse", "provision", "receive"].includes(a.action))
    return a.k === 4 ? "rest" : "forage";
  if (s === "egg" || s === "pupa" || s === "nest") return "rest";
  if (
    a.dive ||
    a.action === "eat" ||
    a.action === "pollinate" ||
    a.action === "drink" ||
    a.action === "graze"
  )
    return "forage";
  if (a.rest || a.action === "perch" || a.action === "shelter") return "rest";
  if (a.k === 4 || a.k === 5 || a.k === 6 || a.speed) return "move";
  return "rest";
}

// All age windows are in simulation ticks or fractions of maturity.
export function ramp(x, start, end) {
  const t = Math.max(0, Math.min(1, (x - start) / (end - start)));
  return t * t * (3 - 2 * t);
}
export function mobility(a) {
  const t = a.age / adult[a.k];
  switch (a.k) {
    case 0:
      return 0.65 + 0.35 * ramp(t, 0, 0.72);
    case 1:
      return 0.43 + 0.57 * ramp(t, 0.04, 0.91);
    case 3:
      return 0.46 + 0.54 * ramp(t, 0.05, 0.82);
    case 4:
      if (!a.mother) return 0.48 + 0.52 * ramp(a.age, 25, 66);
      return (
        0.48 + 0.52 * ramp(0.65 * a.age + 0.35 * (26 + (a.travel || 0)), 25, 66)
      );
    case 5:
      if (!a.mother) return 0.5 + 0.5 * ramp(t, 0, 0.94);
      return (
        0.5 +
        0.5 *
          ramp(
            0.8 * t +
              0.1 * Math.min(2, (a.harvest || 0) + (a.escapes || 0) * 0.3),
            0,
            0.94,
          )
      );
    case 6:
      return 0.12 + 0.88 * ramp(a.age, 41, 48);
    default:
      return 1;
  }
}
