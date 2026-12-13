import assert from "node:assert/strict";
import { createCampProjectsPanel } from "@/survival/campProjectsPanel.js";
import {
  type CampProjectId,
  campProjectAtHearth,
  campProjects,
  donateCampMaterials,
} from "@/systems/survival/campProjects";
import { it } from "./fixtures/it";

it("donation buttons agree with settlement for partial, locked and completed projects", () => {
  const list = { innerHTML: "" };
  const survival = {
    campProjects: {} as Partial<Record<CampProjectId, Record<string, number>>>,
    stock: {} as Record<string, number>,
    fuel: 1,
  };
  let nearFire = false;
  const panel = createCampProjectsPanel({
    $: (id: string) => id === "campProjectList" ? list : {},
    stockLabels: {},
    getState: () => ({
      survival, dailyClock: { duskStart: 1, nightStart: 2 }, dayTime: 0,
      weatherMods: { fireDrainMult: 1, lightRadiusMult: 1 },
    }),
    tuning: { fuelConsumptionMultiplier: 1 },
    getSurvivalCamp: () => ({}),
    canReachCell: () => nearFire,
  });
  for (const id of Object.keys(campProjects) as CampProjectId[]) {
    const project = campProjects[id];
    const items = Object.entries(project.cost);
    const [first, needed] = items[0];
    for (const unlocked of [false, true]) {
      const progress: typeof survival.campProjects = {};
      if (unlocked && "requires" in project) {
        for (const parent of project.requires as CampProjectId[])
          progress[parent] = { ...campProjects[parent].cost };
      }
      for (const paid of [{}, { [first]: needed - 1 }, { [first]: needed }, project.cost]) {
        survival.campProjects = { ...progress, [id]: { ...paid } };
        for (const stock of [{}, { [first]: 1 }, { ...project.cost }]) {
          survival.stock = stock;
          const canPay = donateCampMaterials(structuredClone(survival.campProjects), id, { ...stock });
          for (const atFire of [false, true]) {
            nearFire = atFire;
            for (const atDesk of [false, true]) {
              panel.paintCampProjects(atDesk);
              const button = list.innerHTML.match(new RegExp(`<button [^>]*data-donate="${id}"[^>]*>`));
              assert.ok(button, id);
              const nearby = campProjectAtHearth(id) ? atFire : atDesk;
              assert.equal(!button[0].includes("disabled"), nearby && canPay, id);
            }
          }
        }
      }
    }
  }
});
