import { WORLD_LAYOUT } from "@/systems/world/worldLayout";
import { ADVENTURE_SPECIAL_IDS } from "../combatConstants";
import { DataIssue } from "../schemaChecks";
import {
  auxiliaryDefinitions,
  auxiliaryReferences,
} from "./auxiliaryReferences";
import { coreDefinitions, coreReferences } from "./coreReferences";

export interface ReferenceNode {
  domain: string;
  id: string;
  path: string;
}
interface ReferenceEdge {
  from: string;
  id: string;
  to: readonly ReferenceNode[];
}

interface Match {
  value: unknown;
  path: string;
  parent?: Match;
  key?: string;
}

const entries = (value: unknown): [string, unknown][] =>
  value !== null && typeof value === "object" ? Object.entries(value) : [];

function child(parent: Match, key: string, value: unknown): Match {
  return {
    value,
    key,
    parent,
    path: Array.isArray(parent.value)
      ? `${parent.path}[${key}]`
      : `${parent.path}.${key}`,
  };
}

function* children(node: Match): Generator<Match> {
  for (const [key, value] of entries(node.value)) yield child(node, key, value);
}

function* walk(node: Match, steps: string[], index = 0): Generator<Match> {
  const step = steps[index];
  if (step === undefined) {
    yield node;
    return;
  }
  if (step === "^") {
    if (node.parent) yield* walk(node.parent, steps, index + 1);
    return;
  }
  if (step === "@") {
    if (node.key !== undefined)
      yield* walk({ ...node, value: node.key }, steps, index + 1);
    return;
  }
  if (step === "**") {
    yield* walk(node, steps, index + 1);
    for (const child of children(node)) yield* walk(child, steps, index);
    return;
  }
  if (step === "[]" && !Array.isArray(node.value)) return;
  if (step === "#" || step === "*" || step === "[]") {
    for (const next of children(node))
      yield* walk(
        step === "#" ? { ...next, value: next.key } : next,
        steps,
        index + 1,
      );
    return;
  }
  const [field, expected] = step.split("=", 2);
  if (
    !node.value ||
    typeof node.value !== "object" ||
    !Object.hasOwn(node.value, field)
  )
    return;
  const value = (node.value as Record<string, unknown>)[field];
  if (expected === undefined || value === expected)
    yield* walk(child(node, field, value), steps, index + 1);
}

const idOf = (value: unknown) =>
  typeof value === "string" || typeof value === "number"
    ? String(value)
    : undefined;

/** Shared two-pass index for a single snapshot. Keep each consumer's rules separate. */
export function createReferenceGraph(
  datasets: Readonly<Record<string, unknown>>,
) {
  const tables = new Set<string>();
  const indexes = new Map<string, Map<string, ReferenceNode>>();
  const duplicates: DataIssue[] = [];
  const dangling: DataIssue[] = [];
  const edges: ReferenceEdge[] = [];
  const reachable = new Set<ReferenceNode>();

  function index(
    domain: string,
    name: string,
    selectors: string[],
    grouped = false,
  ) {
    const file = `${name}.json`;
    if (!Object.hasOwn(datasets, name)) return;
    tables.add(file);
    const map = indexes.get(domain) ?? new Map<string, ReferenceNode>();
    indexes.set(domain, map);
    for (const selector of selectors) {
      for (const match of walk(
        { value: datasets[name], path: file },
        selector.split("."),
      )) {
        const id = idOf(match.value);
        if (id === undefined) continue;
        const category = grouped
          ? `catalog.${String(Array.isArray(match.parent?.value) ? match.parent.value[1] : undefined)}`
          : domain;
        const known = grouped
          ? (indexes.get(category) ?? new Map<string, ReferenceNode>())
          : map;
        if (grouped) indexes.set(category, known);
        const earlier = known.get(id);
        if (earlier)
          duplicates.push(
            new DataIssue(
              match.path,
              `${domain === "tileCodes" ? "duplicate tile code" : "duplicate id"} ${id} (first defined at ${earlier.path})`,
            ),
          );
        else known.set(id, { domain: category, id, path: match.path });
      }
    }
  }

  function link(
    name: string,
    targets: string,
    selector: string,
    sources = datasets,
  ) {
    const file = `${name}.json`;
    if (!Object.hasOwn(sources, name)) return;
    tables.add(file);
    const domains = targets.split("|");
    const known = domains
      .map((domain) => indexes.get(domain))
      .filter((table) => table !== undefined);
    // The startup subset intentionally omits the optional authored auxiliary tables.
    if (
      !known.length &&
      !(
        Object.hasOwn(datasets, "survivalCatalog") &&
        domains.every((domain) => domain.startsWith("catalog."))
      )
    )
      return;
    for (const match of walk(
      { value: sources[name], path: file },
      selector.split("."),
    )) {
      const id = idOf(match.value);
      if (id === undefined) continue;
      const to = known.flatMap((table) => {
        const node = table.get(id);
        return node ? [node] : [];
      });
      if (!to.length)
        dangling.push(new DataIssue(match.path, `unknown id ${id}`));
      for (const node of to) reachable.add(node);
      edges.push({ from: match.path, id, to });
    }
  }

  return {
    index,
    link,
    indexes,
    tables,
    duplicates,
    dangling,
    edges,
    reachable,
  };
}

/** Resolves all declared ID edges in deterministic file, rule, and authored-row order. */
export function validateCrossReferences(
  datasets: Readonly<Record<string, unknown>>,
  authored = datasets,
) {
  const graph = createReferenceGraph(datasets);
  const { index, link, indexes } = graph;
  const { tables, duplicates, dangling, edges, reachable } = graph;

  for (const [domain, file, ...paths] of [
    ...coreDefinitions,
    ...auxiliaryDefinitions,
  ])
    index(domain, file, paths);
  index("contentKeys", "survivalCatalog", ["*.[].2"], true);

  for (const [domain, ids, source] of [
    ["specialHandlers", ADVENTURE_SPECIAL_IDS, "combatConstants.ts"],
    ["layoutSpawns", Object.keys(WORLD_LAYOUT.spawns), "worldLayout.ts"],
    [
      "layoutRenewable",
      Object.keys(WORLD_LAYOUT.renewableWoodTiles),
      "worldLayout.ts",
    ],
    ["baseRock", ["coal", "stone"], "survivalRockArt"],
  ] as const)
    indexes.set(
      domain,
      new Map(ids.map((id) => [id, { domain, id, path: `${source}.${id}` }])),
    );

  const resourceIds = WORLD_LAYOUT.regions.flatMap(({ nodes }) =>
    (nodes ?? []).flatMap(({ idPrefix, count }) =>
      Array.from({ length: count }, (_, i) => `${idPrefix}_${i + 1}`),
    ),
  );
  indexes.set(
    "layoutNodes",
    new Map(
      resourceIds.map((id) => [
        id,
        { domain: "layoutNodes", id, path: `worldLayout.ts.${id}` },
      ]),
    ),
  );

  for (const [file, refs] of Object.entries({
    ...coreReferences,
    ...auxiliaryReferences,
  }))
    for (const [domain, selectors] of Object.entries(refs))
      for (const selector of selectors) link(file, domain, selector);

  for (const [file, selector] of [
    ["enemies", "enemies.[].extends"],
    ["items", "items.[].extends"],
    ["recipes", "recipes.[].extends"],
    ["mythEquipment", "[].extends"],
    ["survivalRecipes", "*.extends"],
  ])
    link(file, file, selector, authored);

  // Fauna metadata shares the same region field, with optional references to world anchors.
  for (const name of Object.keys(datasets)
    .filter((key) => /^adventure[A-Z]/.test(key))
    .sort()) {
    if (name === "adventureGear" || name === "adventureLandmarks") continue;
    link(name, "regions", "region");
    link(name, "relays", "relayId");
    link(name, "storyProps", "shelterId");
    link(name, "layoutNodes", "forageNode");
  }

  const orphans = [...indexes.values()].flatMap((table) =>
    [...table.values()].filter((node) => !reachable.has(node)),
  );
  return { duplicates, dangling, orphans, edges, tables: [...tables].sort() };
}
