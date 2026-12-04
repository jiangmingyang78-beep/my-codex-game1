import { index, keys, reference } from "./dataReferences";
import type { dataFiles } from "./gameData";
import { invalid } from "./schemaChecks";
type Condition =
  | { anyOf: Condition[] }
  | {
      event: string;
      enemyId?: string;
      pickupId?: string;
      itemId?: string;
      plantId?: string;
    };

type Registry = { has(id: string): boolean };
type SurvivalFiles = Pick<
  typeof dataFiles,
  | "weather"
  | "plants"
  | "survivalCampProjects"
  | "survivalCatalog"
  | "encounters"
  | "iceFishingLoot"
  | "survivalRecipes"
  | "survivalRhythm"
  | "survival_balance"
  | "metaUnlocks"
>;
export function validateSurvivalReferences(
  files: SurvivalFiles,
  items: Registry,
  enemies: Registry,
  plants: Registry,
  weather: Registry,
  pickups: Registry,
) {
  reference(
    weather,
    files.weather.defaultWeatherId,
    "weather.json.defaultWeatherId",
  );
  files.weather.weathers.forEach((w, i) => {
    const p = `weather.json.weathers[${i}]`;
    keys(weather, w.transitions, `${p}.transitions`);
    if (w.durationSec[1] < w.durationSec[0])
      invalid(`${p}.durationSec[1]`, "maximum below minimum");
  });
  keys(items, files.plants.fertilizers, "plants.json.fertilizers");
  index(
    files.plants.plants,
    (p) => p.seedItemId,
    "plants.json.plants",
    "seedItemId",
  );
  files.plants.plants.forEach((plant, i) => {
    const p = `plants.json.plants[${i}]`;
    reference(items, plant.seedItemId, `${p}.seedItemId`);
    if (plant.preferredWeather)
      reference(weather, plant.preferredWeather, `${p}.preferredWeather`);
    if (plant.harvestMode === "fell" && !plant.stumpHp)
      invalid(`${p}.stumpHp`, "required for fell");
    for (const table of ["drops", "stumpDrops", "digDrops"] as const)
      plant[table]?.forEach((drop, j) => {
        const path = `${p}.${table}[${j}]`;
        reference(items, drop.itemId, `${path}.itemId`);
        if (drop.max < drop.min)
          invalid(`${path}.max`, "maximum below minimum");
      });
  });
  const stock = new Set<string>();
  const builds = new Set<string>();
  const technologies = new Set<string>();
  const contentIds = new Set<string>();
  const contentKeys = new Set<string>();
  for (const [section, rows] of Object.entries(files.survivalCatalog))
    rows.forEach(([id, group, key], i) => {
      const path = `survivalCatalog.json.${section}[${i}]`;
      if (!/^[a-z]+-(?!0000)\d{4}$/.test(id) || contentIds.has(id))
        invalid(`${path}[0]`, "invalid or duplicate content id");
      if (contentKeys.has(`${group}:${key}`))
        invalid(`${path}[2]`, "duplicate content key");
      contentIds.add(id);
      contentKeys.add(`${group}:${key}`);
      if (group === "tech") technologies.add(key);
      if (group === "stock") stock.add(key);
      if (group === "build") builds.add(key);
    });
  const { thermal, sanity, cycle } = files.survival_balance;
  for (const id of [thermal.warmItem, thermal.coldItem]) {
    reference(stock, id, "survival_balance.json.thermal");
    reference(items, id, "survival_balance.json.thermal");
  }
  keys(
    { has: (id) => stock.has(id) || items.has(id) },
    sanity.foods,
    "survival_balance.json.sanity.foods",
  );
  for (const hazard of Object.values(cycle.hazards))
    reference(weather, hazard.weatherId, "survival_balance.json.cycle.hazards");
  const { catches, exchanges } = files.iceFishingLoot;
  const catchItems = index(
    catches,
    (entry) => entry.item,
    "iceFishingLoot.json.catches",
    "item",
  );
  for (const [i, entry] of catches.entries())
    reference(stock, entry.item, `iceFishingLoot.json.catches[${i}].item`);
  keys(catchItems, exchanges, "iceFishingLoot.json.exchanges");
  for (const [item, reward] of Object.entries(exchanges))
    keys(stock, reward, `iceFishingLoot.json.exchanges.${item}`);
  const { raid } = files.survivalRhythm;
  if (
    !(
      raid.urgentSec < raid.nearSec &&
      raid.nearSec < raid.warningMinSec &&
      raid.warningMinSec <= raid.warningMaxSec
    )
  )
    invalid("survivalRhythm.json.raid", "invalid warning stages");
  const routes = files.survivalCampProjects.supplyRoutes;
  index(routes, (r) => r.id, "survivalCampProjects.json.supplyRoutes");
  routes.forEach((route, i) =>
    route.tiers.forEach((tier, t) =>
      tier.forEach((order, o) => {
        const path = `survivalCampProjects.json.supplyRoutes[${i}].tiers[${t}][${o}]`;
        for (const key of ["cost", "reward"] as const) {
          if (!Object.keys(order[key]).length)
            invalid(`${path}.${key}`, "expected materials");
          keys(stock, order[key], `${path}.${key}`);
        }
      }),
    ),
  );
  const projectIds = new Set(Object.keys(files.survivalCampProjects.projects));
  keys(
    stock,
    files.survivalCampProjects.hearth.fuelValues,
    "survivalCampProjects.json.hearth.fuelValues",
  );
  for (const id of ["wellhead", "restCorner", "feedingTrough", "berryFeeder"]) {
    if (!Object.hasOwn(files.survivalCampProjects.projects, id))
      invalid(
        `survivalCampProjects.json.projects.${id}`,
        "missing camp project",
      );
  }
  for (const [id, project] of Object.entries(
    files.survivalCampProjects.projects,
  )) {
    const path = `survivalCampProjects.json.projects.${id}`;
    keys(stock, project.cost, `${path}.cost`);
    if ("legacyCredit" in project) {
      const materials = new Set(Object.keys(project.cost));
      keys(materials, project.legacyCredit, `${path}.legacyCredit`);
      for (const [item, legacyItem] of Object.entries(project.legacyCredit)) {
        reference(stock, legacyItem, `${path}.legacyCredit.${item}`);
        if (materials.has(legacyItem))
          invalid(
            `${path}.legacyCredit.${item}`,
            "expected a retired material",
          );
      }
    }
    if ("requires" in project)
      for (const parent of project.requires) {
        reference(projectIds, parent, `${path}.requires`);
        const def =
          files.survivalCampProjects.projects[
            parent as keyof typeof files.survivalCampProjects.projects
          ];
        if (!("tier" in def) || def.tier >= project.tier)
          invalid(`${path}.requires`, "expected an earlier tier");
      }
  }
  const unlocks = index(files.metaUnlocks, (r) => r.id, "metaUnlocks.json");
  const survivalRecipes = new Set(Object.keys(files.survivalRecipes));
  const sites = new Set(files.encounters.setPieces.map((p) => p.id));
  for (const [id, recipe] of Object.entries(files.survivalRecipes)) {
    const path = `survivalRecipes.json.${id}`;
    reference(stock, id, path);
    keys(stock, recipe.cost, `${path}.cost`);
    if ("alternatives" in recipe) {
      if (!("machineOnly" in recipe) || !recipe.machineOnly)
        invalid(
          `${path}.machineOnly`,
          "alternative costs require machine processing",
        );
      recipe.alternatives.forEach((cost, i) => {
        const field = `${path}.alternatives[${i}]`;
        if (!Object.keys(cost).length) invalid(field, "expected an offering");
        keys(stock, cost, field);
      });
    }
    if ("learnAt" in recipe) {
      reference(sites, recipe.learnAt, `${path}.learnAt`);
      if (!("tech" in recipe))
        invalid(`${path}.tech`, "expected alternate research unlock");
    }
    if ("tech" in recipe) reference(technologies, recipe.tech, `${path}.tech`);
    if ("project" in recipe)
      reference(projectIds, recipe.project, `${path}.project`);
    if ("metaUnlock" in recipe)
      reference(unlocks, recipe.metaUnlock, `${path}.metaUnlock`);
  }
  function checkCondition(c: Condition, p: string) {
    if ("anyOf" in c) {
      c.anyOf.forEach((v, i) => checkCondition(v, `${p}.anyOf[${i}]`));
      return;
    }
    if (c.enemyId) reference(enemies, c.enemyId, `${p}.enemyId`);
    if (c.itemId) reference(items, c.itemId, `${p}.itemId`);
    if (c.plantId) reference(plants, c.plantId, `${p}.plantId`);
    if (c.pickupId) reference(pickups, c.pickupId, `${p}.pickupId`);
  }
  files.metaUnlocks.forEach((u, i) => {
    reference(
      u.targetType === "plan" ? builds : survivalRecipes,
      u.targetKey,
      `metaUnlocks.json[${i}].targetKey`,
    );
    checkCondition(
      u.condition as Condition,
      `metaUnlocks.json[${i}].condition`,
    );
  });
}
