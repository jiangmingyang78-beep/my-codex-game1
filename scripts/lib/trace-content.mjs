import { DataIssue, checkData, oneOf, record, string } from "@/core/schemaChecks";

// The game imports these three files directly. Generic F0 content fixtures
// exercise the shared metadata contract without shipping a complete graph.
export function checkTraceGraph(snapshot, report) {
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
      if (required.has(id)) oneOf(id)(row.id, path + ".id", report);
      else string(row.id, path + ".id", report);
      string(row.revealId, path + ".revealId", report);
      const expected = {
        cellar: { "aq.obs.blueprint": "B2", "aq.obs.past_flow": "B2" },
        camp: { "aq.clue.leyline_reading": "B1", "aq.act.can_repair": "B3", "aq.obs.repaired": "B3" },
        bank: { "aq.clue.dry_channel": "B3", "aq.obs.future_east_bank": "B3", "aq.obs.deer_path": null },
      };
      if (required.has(id)) {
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
      }
      for (const key of ["title", ...(required.get(id) ?? [])]) {
        const text = record(row[key], path + "." + key);
        for (const lang of ["en", "zh"]) string(text[lang], `${path}.${key}.${lang}`, report);
      }
    }, report);
  }
}
