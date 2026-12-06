import seasons from "../../data/omenSeasons.json" with { type: "json" };
import { journal } from "./almanac.js";
import { bearing, gap } from "./field.js";
export { seasons };
export function windPeriod(s, day, yearLength) {
  const j = journal(s);
  const start = day - ((day - 1) % yearLength);
  const phase = day - start + 1;
  if (phase > 3 || !j.sites?.length) {
    if (j.windLog[start]) j.windLog[start].closed = true;
    j.wind = null;
    return;
  }
  const scar = j.sites.find((q) => q.tidal) ?? j.sites[0];
  j.windLog[start] ??= {
    start,
    site: scar.id,
    route: scar.path?.length ? scar.path : [scar, scar.decoy],
    edge: scar.path?.at(-1) ?? scar.decoy,
    choice: null,
    claimed: false,
    rewards: [],
  };
  const e = j.windLog[start];
  e.phase = phase;
  j.wind = e;
}
export function passage(s, x, y) {
  const w = s?.omens?.wind;
  const route = w?.phase === 3 ? w.route : s?.omens?.exitTrail;
  return route?.some((p) => p.x === x && p.y === y) ?? false;
}
export function windAction(s, act, p) {
  const j = journal(s);
  const w = j.wind;
  if (!w) return "The wind returns next climate cycle.";
  const site = j.sites.find((q) => q.id === w.site);
  if (w.phase === 1)
    return `Reeds whistle toward the ${site.terrain} (${bearing(p, site)}). Return tomorrow.`;
  if (w.phase === 2 && !w.choice) {
    const bed = act === "shelter";
    if (!bed && act !== "seeds")
      return "Choose between sheltering the wild herb bed and catching windborne seeds.";
    if (gap(p, bed ? site : site.decoy) > 2)
      return `Find the ${bed ? "herb bed" : "seed streamer"} near the ${site.terrain} · ${bearing(p, bed ? site : site.decoy)}`;
    w.choice = act;
    w.preparedAt = { ...p };
    const item = bed ? "driedHerb" : "seed";
    const count = bed ? 2 : 4;
    s.stock[item] += count;
    w.rewards.push({ day: j.day, owner: "camp", items: { [item]: count } });
    return bed
      ? "Brush screens sheltered the herbs. Two dried herbs stored."
      : "Four windborne seeds caught.";
  }
  if (w.phase === 3 && !w.claimed && gap(w.edge, p) < 1.1) {
    w.claimed = true;
    s.stock.stone += 2;
    s.stock.coal += 1;
    w.rewards.push({ day: j.day, owner: "camp", items: { stone: 2, coal: 1 } });
    return "The exposed shelf yields two stone and one coal.";
  }
  return w.phase === 3
    ? `Walk onto the striped shelf near the ${site.terrain} · ${bearing(p, w.edge)}`
    : "Preparation recorded. The shelf opens tomorrow.";
}
export function observe(s, p, env) {
  const j = journal(s);
  const checks = {
    bank: env.water && !env.night,
    trees: env.tree && !env.night,
    waterNight: env.water && env.night,
    shadow: !env.night && env.window !== 1,
    stone: env.rock && !env.night,
    open: !env.tree && !env.night && env.window === 1,
  };
  const found = seasons[env.season].filter(([, method]) => checks[method]);
  for (const [name, method] of found) {
    if (!j.history.some((r) => r.name === name && r.year === env.year))
      j.history.push({
        name,
        method,
        day: j.day,
        year: env.year,
        ...p,
        season: env.season,
        weather: env.weather,
        hour: env.hour,
        terrain: env.place,
      });
  }
  return (
    found.map(([n]) => n).join(" · ") ||
    "No match here. Consult the seasonal notebook for field conditions."
  );
}
export function commission(s, p, board, env, spot, fishing) {
  const j = journal(s);
  const atBoard = gap(p, board) <= 3;
  if (atBoard) {
    if (j.assignment?.result) {
      j.reports.push(j.assignment);
      j.assignment = null;
      s.stock.wheat += 1;
      return "Camp angler: survey received. One wheat for your notes.";
    }
    const omen = j.daily.Starlight?.id;
    const last = j.reports.findLast((r) => r.omen === omen) ?? j.reports.at(-1);
    j.assignment ??= { posted: j.day, omen: j.daily.Starlight?.id };
    return `Camp angler: at night, watch your float at an ice hole. Record a bite or a quiet line.${
      last
        ? ` Last time: ${last.result} at ${last.x}, ${last.y} (${last.hour}).`
        : ""
    }`;
  }
  if (!j.assignment) return "Take the angler's request at the hearth board.";
  if (j.assignment.result)
    return "Observation already recorded. Return to the hearth board.";
  if (!env.night)
    return "The angler needs a nighttime observation. Return after dark.";
  if (!spot || gap(spot, p) > 2.5 || !["bite", "waiting"].includes(fishing))
    return "Cast a line at an ice fishing hole, then record the float.";
  Object.assign(j.assignment, {
    result: fishing === "bite" ? "fish near shore" : "quiet water",
    day: j.day,
    omen: j.daily.Starlight?.id,
    ...spot,
    hour: env.hour,
  });
  return "Observation recorded. Report to the hearth board.";
}
