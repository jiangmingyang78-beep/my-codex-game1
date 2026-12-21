import { lintContent } from "./content-policy.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { createReferenceGraph } from "@/core/schema/crossRefGraph";
import {
  DataIssue, DataValidationError, checkData, count, fields, list, number, oneOf, record, shape, string,
} from "@/core/schemaChecks";
import { checkMechWeapons } from "@/core/schema/mechWeapons";
import { echoView } from "@/timeline/projections/visualEchoes";

const domains = ["abilities", "forms", "landmarks", "traceGraph"];

// Keep the inventory independent of parsing and schema dispatch. A read failure
// or an omitted table must never turn a discovered file into an absent domain.
export function readDataDirectory(root) {
  const entries = readdirSync(root, { withFileTypes: true });
  const names = entries.filter(e => e.name.endsWith(".json")).map(e => e.name);
  const directories = new Map();
  for (const domain of domains) {
    const entry = entries.find(e => e.name === domain);
    if (!entry) {
      directories.set(domain, null);
      continue;
    }
    if (!entry.isDirectory()) throw new DataIssue(domain, "expected a directory");
    const files = readdirSync(resolve(root, domain), {
      recursive: true, withFileTypes: true,
    });
    const paths = [];
    for (const file of files) {
      const path = relative(root, resolve(file.parentPath, file.name)).split(sep).join("/");
      if (file.isSymbolicLink()) throw new DataIssue(path, "cannot verify symbolic link");
      if (file.isFile() && file.name.endsWith(".json")) paths.push(path);
    }
    directories.set(domain, paths.sort());
    names.push(...paths);
  }

  const tables = new Map();
  const errors = [];
  for (const path of names.sort()) {
    try {
      tables.set(path, JSON.parse(readFileSync(resolve(root, path), "utf8")));
    } catch (error) {
      errors.push(new DataIssue(path, error.message));
    }
  }
  return { directories, tables, errors };
}

// Constitution C5 and roadmap F0 specify shared metadata only. Do not close
// the payload to domain-specific fields or require an undocumented ID.
const era = oneOf("past", "present", "future");
function metadata(value, path, report) {
  const row = record(value, path);
  const check = (field, rule) =>
    checkData(() => rule(row[field], path + "." + field, report), report);
  check("era", era);
  check("eraQuestion", string);
  check("crossEraEcho", Array.isArray(row.crossEraEcho) ? list(string, 1) : string);
  if (Object.hasOwn(row, "id")) check("id", typeof row.id === "number" ? number() : string);
}

export function validateContent(snapshot, echoes = echoView({}), previous) {
  const { directories, tables } = snapshot;
  const errors = [...snapshot.errors];
  const report = issue => errors.push(issue);
  const warnings = [];
  const files = new Map();
  const status = new Map();
  const datasets = Object.create(null);
  const graph = createReferenceGraph(datasets);
  const checks = [];
  for (const domain of domains) {
    const paths = directories.get(domain);
    if (paths === undefined) {
      report(new DataIssue(domain, "directory omitted from inventory"));
      status.set(domain, "FAIL");
      continue;
    }
    if (paths === null) {
      status.set(domain, "NOT_INTEGRATED");
      warnings.push(new DataIssue(domain, "NOT_INTEGRATED"));
      continue;
    }
    if (!paths.length) report(new DataIssue(domain, "no JSON files"));
    for (const path of paths) {
      if (!tables.has(path)) {
        if (!errors.some(issue => issue.path === path))
          report(new DataIssue(path, "missing discovered table"));
        files.set(path, { parsed: false, schema: "NOT_RUN" });
        continue;
      }
      const value = tables.get(path);
      const before = errors.length;
      const many = Array.isArray(value);
      const rule = many ? list(metadata, 1) : metadata;
      checkData(() => rule(value, path, report), report);
      const valid = before === errors.length;
      files.set(path, { parsed: true, value, schema: valid ? "PASS" : "FAIL" });
      if (!valid) continue;
      const name = path.slice(0, -5);
      const prefix = many ? "[]." : "";
      datasets[name] = value;
      graph.index(domain, name, [prefix + "id"]);
      checks.push([name, prefix + "crossEraEcho"]);
    }
  }

  // Only the projection defines echo keys. An empty index is intentional:
  // the startup graph otherwise skips references to absent optional domains.
  const targets = new Map();
  for (const id of Object.keys(echoes ?? {})) {
    targets.set(id, { id, domain: "echo", path: "timeline/projections/visualEchoes.ts." + id });
  }
  if (checks.length && !targets.size)
    report(new DataIssue("timeline/projections/visualEchoes.ts", "missing echo definitions"));
  graph.indexes.set("echo", targets);
  for (const [name, selector] of checks) {
    graph.link(name, "echo", selector);
    graph.link(name, "echo", selector + ".[]");
  }
  const policy = lintContent(files, previous);
  for (const issue of policy.errors) report(new DataIssue(issue.path, issue.detail));
  for (const issue of policy.warnings) warnings.push(new DataIssue(issue.path, issue.detail));
  errors.push(...graph.duplicates, ...graph.dangling);
  for (const path of tables.keys()) {
    if (path.includes("/") && !files.has(path))
      report(new DataIssue(path, "table omitted from schema validation"));
  }
  for (const domain of domains) {
    if (status.has(domain)) continue;
    const failed = errors.some(e => e.path === domain || e.path.startsWith(domain + "/"));
    status.set(domain, failed ? "FAIL" : "PASS");
  }
  return { status, files, definitions: graph.indexes, references: graph.edges, errors, warnings };
}

// The game imports these three files directly. Generic F0 content fixtures
// exercise the shared metadata contract without shipping a complete graph.
function checkTraceGraph(snapshot, report) {
  const required = new Map([
    ["cellar", ["plans"]],
    ["camp", ["rumor", "repair", "fell"]],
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
      for (const key of ["title", ...(required.get(id) ?? [])]) {
        const text = record(row[key], path + "." + key);
        for (const lang of ["en", "zh"]) string(text[lang], `${path}.${key}.${lang}`, report);
      }
    }, report);
  }
}

function checkAncientTree(snapshot, report) {
  const path = "landmarks/ancientTree.json";
  checkData(() => {
    const row = record(snapshot.tables.get(path), path);
    for (const [key, expected] of Object.entries({
      id: "ancientTree", mode: "recoverable", era: "future", crossEraEcho: "grove", revealId: "B5",
    })) oneOf(expected)(row[key], path + "." + key, report);
    for (const key of ["title", "baseline", "halfDry", "seedlings"]) {
      const text = record(row[key], path + "." + key);
      for (const lang of ["en", "zh"]) string(text[lang], `${path}.${key}.${lang}`, report);
    }
  }, report);
}

function checkLighthouse(snapshot, report) {
  const path = "landmarks/lighthouse.json";
  checkData(() => {
    const row = record(snapshot.tables.get(path), path);
    const regions = record(snapshot.tables.get("regions.json"), "regions.json");
    const objects = record(regions.worldObjects, "regions.json.worldObjects");
    string(objects.finalBeaconId, "regions.json.worldObjects.finalBeaconId", report);
    for (const [key, expected] of Object.entries({
      id: "lighthouse", beaconId: objects.finalBeaconId, mode: "permanent",
      era: "future", crossEraEcho: "grove", revealId: "B4", relatedRevealId: "F1",
    })) oneOf(expected)(row[key], path + "." + key, report);
    for (const key of ["title", "observatory", "fireWatch", "foundation", "bothLayers", "steady", "dimmed"]) {
      const text = record(row[key], path + "." + key);
      for (const lang of ["en", "zh"]) string(text[lang], `${path}.${key}.${lang}`, report);
    }
  }, report);
}

function checkForm(snapshot, report, id, layer, pastSpecies) {
  const path = `forms/${id}.json`;
  const disabled = (value, key) => {
    if (value !== false) throw new DataIssue(key, "expected false for noncombat " + id);
  };
  const trace = shape(fields("en zh", string));
  checkData(() => {
    const row = record(snapshot.tables.get(path), path);
    oneOf("future")(row.era, path + ".era");
    oneOf("grove")(row.crossEraEcho, path + ".crossEraEcho");
    oneOf(pastSpecies)(row.pastSpecies, path + ".pastSpecies");
    shape({
      id: oneOf(id), physicsLayer: oneOf(layer), ecologyRole: string,
      ...fields("camera palette audioBus", string),
      ...fields("colliders senses observableVars", list(string, 1)),
    })(row.form, path + ".form", report);
    shape(fields("attackKey damage drops", disabled))(row.combat, path + ".combat", report);
    shape({ past: trace, future: trace })(row.traces, path + ".traces", report);
    if (id !== "wolf") return;
    const ecology = record(row.ecology, path + ".ecology");
    for (const species of ["Deer", "Wolves"]) {
      count(ecology["min" + species], path + ".ecology.min" + species);
      count(ecology["max" + species], path + ".ecology.max" + species);
      number(ecology["min" + species], ecology["max" + species], true)(
        ecology["initial" + species], path + ".ecology.initial" + species,
      );
    }
  }, report);
}

export function checkedTables(root, previous, {
  requireMechWeapons = false, requireTraceGraph = false, requireAncientTree = false, requireLighthouse = false, requireWolf = false, requireBird = false,
} = {}) {
  const snapshot = readDataDirectory(root);
  const result = validateContent(snapshot, undefined, previous);
  if (requireMechWeapons) {
    const path = "abilities/mechWeapons.json";
    checkData(() => {
      const rows = snapshot.tables.get(path);
      checkMechWeapons(rows, path);
      for (const row of rows) {
        if (row.anchor === "canal") continue;
        const file = "landmarks/" + row.anchor + ".json";
        const anchor = record(snapshot.tables.get(file), file);
        oneOf(row.anchor)(anchor.id, file + ".id");
        oneOf(row.crossEraEcho)(anchor.crossEraEcho, file + ".crossEraEcho");
        if (row.beaconId) oneOf(row.beaconId)(anchor.beaconId, file + ".beaconId");
      }
    }, issue => {
      result.errors.push(issue);
      result.status.set("abilities", "FAIL");
    });
  }
  if (requireTraceGraph) {
    checkTraceGraph(snapshot, issue => {
      result.errors.push(issue);
      result.status.set("traceGraph", "FAIL");
    });
  }
  if (requireAncientTree) {
    checkAncientTree(snapshot, issue => {
      result.errors.push(issue);
      result.status.set("landmarks", "FAIL");
    });
  }
  if (requireLighthouse) {
    checkLighthouse(snapshot, issue => {
      result.errors.push(issue);
      result.status.set("landmarks", "FAIL");
    });
  }
  const reportForm = issue => {
    result.errors.push(issue);
    result.status.set("forms", "FAIL");
  };
  if (requireWolf) checkForm(snapshot, reportForm, "wolf", "ground", "ash_wolf");
  if (requireBird) checkForm(snapshot, reportForm, "bird", "air", "frost_crow");
  for (const warning of result.warnings) {
    if (warning.detail !== "NOT_INTEGRATED") console.warn("[validate:data]", warning.message);
  }
  for (const [domain, state] of result.status)
    console.log(`[validate:data] ${domain}/ ${state}`);
  if (result.errors.length) throw new DataValidationError(result.errors, {});
  // Auxiliary table names are top-level only. Never alias a nested basename.
  return new Map([...snapshot.tables].filter(([name]) => !name.includes("/")));
}
