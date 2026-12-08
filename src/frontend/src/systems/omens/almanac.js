import rules from "../../data/omenRules.json" with { type: "json" };
import survivalConfig from "../../data/survivalConfig.json" with {
  type: "json",
};
import { seededValue } from "../survival/survivalNoise.ts";
import { gap } from "./field.js";
import {
  awardResolve,
  domainMastered,
  omenReadings as rows,
  traditionProgress,
} from "./traditions.js";
export { rules };
export const domains = Object.keys(rules.domains);
export const catalog = Object.fromEntries(rows.map((r) => [r.id, r]));
export function journal(s) {
  s.omens ??= {
    day: 0,
    facilities: {},
    daily: {},
    records: {},
    focus: 0,
    ledger: {},
    field: {},
    pieces: {},
    discoveries: [],
    history: [],
    windLog: {},
    reports: [],
  };
  return s.omens;
}
export function debit(s, cost, food = 0) {
  if (
    s.hunger < food ||
    Object.entries(cost).some(([k, n]) => (s.stock[k] ?? 0) < n)
  )
    return false;
  for (const [k, n] of Object.entries(cost)) s.stock[k] -= n;
  s.hunger -= food;
  return true;
}
export function construct(s, d, p, valid, camp) {
  const j = journal(s);
  const f = j.facilities[d];
  if (!domains.includes(d)) return "Unknown instrument.";
  if (!valid) return "This tile is blocked. Move to clear ground.";
  if (!f && gap(camp, p) > 12) return "Build within 12 tiles of the hearth.";
  if (f && gap(f, p) > 2) return "Stand beside the instrument to upgrade it.";
  if (f?.level === 3) return "Instrument is fully upgraded.";
  if (!f && Object.values(j.facilities).some((a) => gap(a, p) < 1))
    return "Another instrument occupies this tile.";
  const level = (f?.level ?? 0) + 1;
  if (!debit(s, rules.levels[level - 1].build))
    return "Gather the displayed building materials.";
  j.facilities[d] = { ...p, ...f, level };
  return `${rules.domains[d].name} · tier ${level}`;
}
export const weight = (row, bias) =>
  rules.bias[bias]?.tags.some((t) => row.tags.includes(t)) ? rules.weight : 1;
function draw(seed, day, d, serial, level, previous, bias, blessed) {
  const pool = rows.filter(
    (r) =>
      r.domain === d &&
      r.tier <= level &&
      r.id !== previous &&
      (!blessed || r.good),
  );
  let ticket =
    seededValue(seed, day, serial, 100 + domains.indexOf(d)) *
    pool.reduce((sum, r) => sum + weight(r, bias), 0);
  for (const row of pool) {
    ticket -= weight(row, bias);
    if (ticket < 0) return row.id;
  }
  return pool.at(-1).id;
}
export function syncSigns(s, day, yearDay, weather) {
  const j = journal(s);
  const newDay = j.day !== day;
  if (newDay) {
    j.day = day;
    j.ledger = {};
    j.daily = {};
    j.festival = false;
    const order = [...domains].sort(
      (a, b) =>
        seededValue(s.seed, day, domains.indexOf(a), 39) -
        seededValue(s.seed, day, domains.indexOf(b), 39),
    );
    for (const [i, d] of order.entries()) {
      const id = draw(s.seed, day, d, 0, j.facilities[d]?.level ?? 1);
      j.daily[d] = { id, active: i < 2, rolls: 0, locked: false };
    }
  }
  const turns =
    !j.festival &&
    (rules.festivalDays.includes(yearDay) ||
      rules.rareWeather.includes(weather));
  if (turns) {
    j.festival = true;
    for (const a of Object.values(j.daily)) a.active = true;
  }
  if (newDay || turns) resolve(s);
  return newDay || turns;
}
export function resolve(s) {
  const j = journal(s);
  const signs = Object.fromEntries(
    Object.entries(j.daily)
      .filter(([, a]) => a.active)
      .map(([d, a]) => [d, catalog[a.id].good]),
  );
  const good = Object.values(signs).filter(Boolean).length;
  j.synergies = rules.synergies
    .filter((r) =>
      r.signs
        ? Object.entries(r.signs).every(([d, v]) => signs[d] === v)
        : j.festival && (r.good ? good === r.good : 4 - good >= r.bad),
    )
    .map((r) => r.id);
  // Per-day ledgers survive re-rolls. Each family has a separate world mutation.
  const once = (key, fn) => {
    if (!j.ledger[key]) {
      fn();
      j.ledger[key] = true;
    }
  };
  if (signs.LeyLine)
    once("quarry", () => {
      j.looseStoneDay = j.day;
    });
  if (signs.Celestial && Object.values(s.plots).some((p) => p.crop))
    once("crop", () => {
      const plot = Object.values(s.plots).find((p) => p.crop);
      plot.water = Math.max(12, plot.water ?? 0);
      plot.growth = Math.min(
        survivalConfig.wheatGrowth.target,
        (plot.growth ?? 0) + 2,
      );
    });
  if (j.synergies.includes("TurningTide"))
    once("stores", () => {
      s.stock.bread += 1;
    });
}
export function record(s, d, p) {
  const j = journal(s);
  const a = j.daily[d];
  if (!a?.active) return;
  const key = `record:${a.id}`;
  if (j.ledger[key]) return;
  j.ledger[key] = true;
  const observation = { day: j.day, x: p.x, y: p.y };
  const existing = j.records[a.id];
  if (existing?.length) existing.push(observation);
  else j.records = { ...j.records, [a.id]: [observation] };
}
export function factor(j, d) {
  const lv = j.facilities[d]?.level ?? 1;
  return (
    rules.levels[lv - 1].factor +
    (j.facilities[d]?.aligned ? 0.1 : 0) +
    (domainMastered(j.records, d) ? rules.mastery : 0)
  );
}
export function modifier(s, d) {
  const j = s?.omens;
  const a = j?.daily[d];
  if (!a?.active) return 1;
  const r = catalog[a.id];
  let amount = r.strength * factor(j, d) * rules.effectStep * (r.good ? 1 : -1);
  const link = j.synergies;
  if (
    (d === "LeyLine" && link.includes("HeavenEarth")) ||
    (d === "Celestial" && link.includes("FourSpirits"))
  )
    amount += 0.1;
  if (
    (d === "CloudQi" && link.includes("VeiledStars")) ||
    (d === "Starlight" && link.includes("WindFire"))
  )
    amount -= 0.08;
  return 1 + amount;
}
export function price(j, d, bias) {
  const f = j.facilities[d];
  const lv = rules.levels[f.level - 1];
  const multiple = j.daily[d].active ? 1 : 2;
  const cost = Object.fromEntries(
    Object.entries(lv.offering).map(([k, n]) => [k, n * multiple]),
  );
  if (rules.bias[bias]) {
    const k = rules.bias[bias].item;
    cost[k] = (cost[k] ?? 0) + multiple;
  }
  return {
    cost,
    food: Math.max(
      1,
      lv.food - Math.floor(traditionProgress(j.records).cn / 5),
    ),
  };
}
export function petition(s, d, bias, p) {
  const j = journal(s);
  const f = j.facilities[d];
  const a = j.daily[d];
  if (!f || gap(p, f) > 2) return "Stand beside the instrument.";
  if (a.locked) return "This sign has been accepted for today.";
  if (bias === "accept") {
    if (!a.active || catalog[a.id].good || a.rolls)
      return "Accept an active, unasked warning.";
    a.locked = true;
    record(s, d, p);
    return `Warning accepted. Resolve +${awardResolve(j)}.`;
  }
  const free = bias === "bless";
  if (!a.active && (free || !rules.awaken || f.level < 3))
    return "This domain is dormant.";
  if (free && j.focus < 3) return "Three resolve required.";
  const lv = rules.levels[f.level - 1];
  if (
    f.lastDay !== undefined &&
    (j.day === f.lastDay ? f.uses >= lv.uses : j.day - f.lastDay < lv.days)
  )
    return `Cooldown ends on Day ${f.lastDay + Math.max(lv.days, 1)}.`;
  const { cost, food } = price(j, d, bias);
  if (!free && !debit(s, cost, food))
    return s.hunger < food ? `Need ${food} Fullness.` : "Missing materials.";
  if (free) j.focus -= 3;
  f.uses = f.lastDay === j.day ? f.uses + 1 : 1;
  f.lastDay = j.day;
  a.id = draw(s.seed, j.day, d, ++a.rolls, f.level, a.id, bias, free);
  a.active = true;
  resolve(s);
  record(s, d, p);
  return catalog[a.id].name;
}
