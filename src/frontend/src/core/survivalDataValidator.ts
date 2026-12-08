import type { dataFiles } from "./gameData";
import { invalid } from "./schemaChecks";
type SurvivalFiles = Pick<
  typeof dataFiles,
  | "weather"
  | "plants"
  | "survivalCampProjects"
  | "survivalCatalog"
  | "survivalRecipes"
  | "survivalRhythm"
>;
export function validateSurvivalReferences(files: SurvivalFiles) {
  files.weather.weathers.forEach((w, i) => {
    const p = `weather.json.weathers[${i}]`;
    if (w.durationSec[1] < w.durationSec[0])
      invalid(`${p}.durationSec[1]`, "maximum below minimum");
  });
  files.plants.plants.forEach((plant, i) => {
    const p = `plants.json.plants[${i}]`;
    if (plant.harvestMode === "fell" && !plant.stumpHp)
      invalid(`${p}.stumpHp`, "required for fell");
    for (const table of ["drops", "stumpDrops", "digDrops"] as const)
      plant[table]?.forEach((drop, j) => {
        const path = `${p}.${table}[${j}]`;
        if (drop.max < drop.min)
          invalid(`${path}.max`, "maximum below minimum");
      });
  });
  for (const [section, rows] of Object.entries(files.survivalCatalog))
    rows.forEach(([id], i) => {
      if (!/^[a-z]+-(?!0000)\d{4}$/.test(id))
        invalid(
          `survivalCatalog.json.${section}[${i}][0]`,
          "invalid content id",
        );
    });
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
  routes.forEach((route, i) =>
    route.tiers.forEach((tier, t) =>
      tier.forEach((order, o) => {
        const path = `survivalCampProjects.json.supplyRoutes[${i}].tiers[${t}][${o}]`;
        for (const key of ["cost", "reward"] as const) {
          if (!Object.keys(order[key]).length)
            invalid(`${path}.${key}`, "expected materials");
        }
      }),
    ),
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
    if ("legacyCredit" in project) {
      const materials = new Set(Object.keys(project.cost));
      for (const [item, legacyItem] of Object.entries(project.legacyCredit)) {
        if (!materials.has(item))
          invalid(`${path}.legacyCredit.${item}`, `unknown id ${item}`);
        if (materials.has(legacyItem))
          invalid(
            `${path}.legacyCredit.${item}`,
            "expected a retired material",
          );
      }
    }
    if ("requires" in project)
      for (const parent of project.requires) {
        const def =
          files.survivalCampProjects.projects[
            parent as keyof typeof files.survivalCampProjects.projects
          ];
        if (!("tier" in def) || def.tier >= project.tier)
          invalid(`${path}.requires`, "expected an earlier tier");
      }
  }
  for (const [id, recipe] of Object.entries(files.survivalRecipes)) {
    const path = `survivalRecipes.json.${id}`;
    if ("alternatives" in recipe) {
      if (!("machineOnly" in recipe) || !recipe.machineOnly)
        invalid(
          `${path}.machineOnly`,
          "alternative costs require machine processing",
        );
      recipe.alternatives.forEach((cost, i) => {
        const field = `${path}.alternatives[${i}]`;
        if (!Object.keys(cost).length) invalid(field, "expected an offering");
      });
    }
    if ("learnAt" in recipe && !("tech" in recipe))
      invalid(`${path}.tech`, "expected alternate research unlock");
  }
}
