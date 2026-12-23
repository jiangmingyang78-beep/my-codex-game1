import { DataIssue, checkData, oneOf, record, string } from "@/core/schemaChecks";

const eras = { cellar: "past", camp: "present", bank: "future" };
const plans = "aq.obs.blueprint";
const repair = "aq.obs.repaired";
const visit = "aq.obs.future_east_bank";
const action = "aq.act.can_repair";
const dry = "aq.clue.dry_channel";
const winter = "aq.obs.past_flow";

// Match the event filters in traceGraph.ts. "from" is only a visual
// association. In particular, a canal visit needs no prior repair.
const sources = new Map([
  [plans, { revealWhen: "past.knowledge_discovered", evidence: "sluice" }],
  [repair, { revealWhen: "present.landmark_built_or_repaired", evidence: "canal" }],
  [visit, { revealWhen: "future.observe", evidence: "canal" }],
  [dry, { evidence: visit }],
  [action, { availableWhen: "canRepair" }],
]);
const links = new Map([[winter, plans], [action, plans], [repair, plans], [visit, repair], [dry, visit]]);

function checkRules(row, id, expected, path, nodes, report) {
  const rules = record(row.rules, path + ".rules");
  for (const key of new Set([...Object.keys(expected[id]), ...Object.keys(rules)])) {
    const at = path + ".rules." + key;
    if (!Object.hasOwn(expected[id], key)) {
      report(new DataIssue(at, "unused trace rule"));
      continue;
    }
    checkData(() => {
      const rule = record(rules[key], at);
      nodes.set(key, { rule, at });
      const source = sources.get(key);
      if (!source) {
        // No event proves winter flow, instrument readings or deer tracks.
        const hint = record(rule.hint, at + ".hint");
        for (const lang of ["en", "zh"]) string(hint[lang], at + ".hint." + lang);
      }
      const contract = source ?? { hint: rule.hint };
      for (const field of new Set([...Object.keys(contract), ...Object.keys(rule)])) {
        if (field === "from") continue;
        if (!Object.hasOwn(contract, field) || rule[field] !== contract[field])
          report(new DataIssue(at + "." + field, rule[field] === action
            ? "actionable is not evidence" : "invalid or missing trace source"));
      }
      if (rule.from !== links.get(key))
        report(new DataIssue(at + ".from", "invalid trace link"));
    }, report);
  }
}

function checkPaths(nodes, report) {
  // Walk every component, including cycles detached from the blueprint.
  // Only the seismoscope and deer tracks stand alone.
  for (const [start, { at }] of nodes) {
    const seen = new Set();
    let key = start;
    while (nodes.has(key) && !seen.has(key)) {
      seen.add(key);
      const parent = nodes.get(key).rule.from;
      if (parent === undefined) break;
      key = parent;
    }
    if (!nodes.has(key)) report(new DataIssue(at, "missing trace endpoint"));
    else if (nodes.get(key).rule.from !== undefined) report(new DataIssue(at, "trace cycle"));
    else if (links.has(start) && key !== plans) report(new DataIssue(at, "unreachable from blueprint"));
  }
}

// The game imports these three files directly. Generic F0 content fixtures
// exercise the shared metadata contract without shipping a complete graph.
export function checkTraceGraph(snapshot, report) {
  const nodes = new Map();
  const required = new Map([
    ["cellar", ["plans"]],
    ["camp", ["rumor", "repair", "fell", "available"]],
    ["bank", ["rumor", "visit", "wet", "dry"]],
  ]);
  for (const id of required.keys()) {
    const path = `traceGraph/${id}.json`;
    if (!snapshot.tables.has(path)) report(new DataIssue(path, "missing trace node"));
  }
  for (const path of snapshot.directories.get("traceGraph") ?? []) {
    if (!snapshot.tables.has(path)) continue;
    checkData(() => {
      const row = record(snapshot.tables.get(path), path);
      const id = path.slice("traceGraph/".length, -5);
      if (!required.has(id)) {
        report(new DataIssue(path, "unreachable trace file"));
        return;
      }
      oneOf(id)(row.id, path + ".id", report);
      oneOf(eras[id])(row.era, path + ".era", report);
      oneOf(id === "cellar" ? "B2" : "B3")(row.revealId, path + ".revealId", report);
      const expected = {
        cellar: { "aq.obs.blueprint": "B2", "aq.obs.past_flow": "B2" },
        camp: { "aq.clue.leyline_reading": "B1", "aq.act.can_repair": "B3", "aq.obs.repaired": "B3" },
        bank: { "aq.clue.dry_channel": "B3", "aq.obs.future_east_bank": "B3", "aq.obs.deer_path": null },
      };
      const facts = record(row.factReveals, path + ".factReveals");
      // Column is the era. Each fact occupies one unique row in [0, 2].
      const rows = record(row.mapRows, path + ".mapRows");
      const used = new Set();
      for (const key of new Set([...Object.keys(expected[id]), ...Object.keys(facts), ...Object.keys(rows)])) {
        const y = rows[key];
        if (!Object.hasOwn(expected[id], key) || !Number.isInteger(y) || y < 0 || y > 2 || used.has(y))
          report(new DataIssue(path + ".mapRows." + key, "missing, overlapping or invalid map position"));
        used.add(y);
        if (!Object.hasOwn(expected[id], key) || facts[key] !== expected[id][key])
          report(new DataIssue(path + ".factReveals." + key, "invalid trace fact or reveal"));
      }
      checkRules(row, id, expected, path, nodes, report);
      for (const key of ["title", ...(required.get(id) ?? [])]) {
        const text = record(row[key], path + "." + key);
        for (const lang of ["en", "zh"]) string(text[lang], `${path}.${key}.${lang}`, report);
      }
    }, report);
  }
  checkPaths(nodes, report);
}
