import assert from "node:assert/strict";
import test from "node:test";
import { dataFiles } from "@/core/gameData";
import { validateGameData } from "@/core/dataValidator";
import {
  type CritterWorkSite,
  type WorkCrop,
  carriedCritterItem,
  createCampCritterWork,
  critterGroundForSave,
  finishCampCritterStep,
  steerCampCritterWork,
} from "@/systems/survival/campCritterWork";
import {
  type CampCritter,
  stepCampCritters,
} from "@/systems/survival/campCritters";
import {
  campHelpersUnlocked,
  campProjectAtHearth,
  campProjects,
  campTier,
  donateCampMaterials,
  feedHearthWithTwig,
  hearth,
  helperHearthNeedsTwig,
  normalizeCampProjects,
} from "@/systems/survival/campProjects";
import { needsFarmWater, waterFarmPlot } from "@/systems/survival/plantSystem";

const depot = { x: 0, y: 0 };
const source = { x: 85, y: 30 };
const plotSite: WorkCrop = { x: 4, y: 2, at: { x: 75, y: 20 }, kind: "plot" };
const ring = {
  center: depot,
  radius: 64,
  bounds: { minX: -150, maxX: 150, minY: -150, maxY: 150 },
};

function fixture(enabled = true) {
  const work = createCampCritterWork();
  let actors: CampCritter[] = [
    { kind: "fox", x: 45, y: 0, vx: 0, vy: 0, hop: 0 },
  ];
  const state = { fuel: hearth.capacity };
  const plot = { crop: "wheat", water: 0, growth: 5 };
  const ground: Record<
    string,
    { landsAt: number; items: Record<string, number> }
  > = {
    source: { landsAt: 0, items: {} },
  };
  let scans = 0;
  const site: CritterWorkSite = {
    enabled,
    seed: 12,
    age: 0,
    depot,
    scan: () => {
      scans++;
      return {
        crops: needsFarmWater(plot) ? [plotSite] : [],
        piles: [
          {
            id: "source",
            at: source,
            items: ground.source.items,
            byFire: false,
          },
        ],
      };
    },
    path: (_from, to) => [to],
    walkable: () => true,
    lowFuel: () => helperHearthNeedsTwig(state.fuel),
    water: () => waterFarmPlot(plot),
    take: (target, item) => {
      const pile = ground[target.id].items;
      if (!(pile[item] > 0)) return false;
      pile[item]--;
      return true;
    },
    drop: (at, item) => {
      const where = at === depot ? "depot" : "source";
      const pile = (ground[where] ??= { landsAt: 0, items: {} });
      pile.items[item] = (pile.items[item] ?? 0) + 1;
    },
    feedTwig: () => feedHearthWithTwig(state),
  };
  return {
    site,
    work,
    state,
    plot,
    ground,
    get scans() {
      return scans;
    },
    step(age: number, dt = 0.1) {
      site.age = age;
      const steer = steerCampCritterWork(work, actors, site);
      actors = stepCampCritters(actors, dt, ring, depot, 0, steer);
      return finishCampCritterStep(work, actors, site);
    },
    finish() {
      for (let i = 0; i < 80; i++) {
        const end = this.step(site.age + 0.1);
        if (end) return end;
      }
    },
  };
}

test("camp workers require the new low-cost Berry Feeder and preserve the raid tier", () => {
  validateGameData(dataFiles);
  const progress = normalizeCampProjects({
    feedingTrough: campProjects.feedingTrough.cost,
  });
  assert.equal(campHelpersUnlocked(progress), false);
  const world = fixture(campHelpersUnlocked(progress));
  world.ground.source.items.wood = 4;
  world.state.fuel = 0;
  world.step(100);
  assert.equal(world.work.nextAt, undefined);
  assert.equal(world.scans, 0);
  assert.equal(world.state.fuel, 0);
  assert.equal(world.plot.water, 0);
  assert.equal(world.ground.source.items.wood, 4);
  assert.equal(campProjectAtHearth("berryFeeder"), true);
  assert.equal(campProjectAtHearth("feedingTrough"), false);
  assert.ok(
    donateCampMaterials(progress, "berryFeeder", { wood: 2, berry: 1 }),
  );
  assert.equal(campHelpersUnlocked(progress), false);
  assert.ok(donateCampMaterials(progress, "berryFeeder", { berry: 1 }));
  assert.ok(campHelpersUnlocked(progress));
  assert.equal(campTier(progress), 0);
});

test("an unlocked helper runs to a growing dry crop after the seeded cooldown", () => {
  const world = fixture();
  world.step(0);
  const first = world.work.nextAt!;
  assert.ok(first >= 15 && first < 25);
  assert.equal(createCampCritterWork(world.work).nextAt, first);
  world.step(first - 0.01);
  assert.equal(world.scans, 0);
  world.step(first);
  assert.equal(world.work.chore?.plan.kind, "water");
  assert.equal(world.plot.water, 0);
  assert.equal(world.finish()?.kind, "watered");
  assert.equal(world.plot.water, 21);
  assert.ok(
    world.work.nextAt! - first >= 15 && world.work.nextAt! - first < 25,
  );
  world.step(world.work.nextAt! - 0.01);
  assert.equal(world.scans, 1);
});

test("a low hearth consumes one ground twig on arrival and rolls back in-flight quantities for save", () => {
  const world = fixture();
  world.ground.source.items = { wood: 2, berry: 1 };
  world.state.fuel = 70;
  world.step(0);
  world.step(world.work.nextAt!);
  assert.equal(world.work.chore?.plan.kind, "fuel");
  for (let i = 0; i < 30 && !carriedCritterItem(world.work, 0); i++)
    world.step(world.site.age + 0.1);
  assert.equal(world.ground.source.items.wood, 1);
  assert.equal(carriedCritterItem(world.work, 0), "wood");
  assert.equal(world.state.fuel, 70);
  assert.deepEqual(
    critterGroundForSave(world.work, world.ground, world.site.age).source.items,
    { wood: 2, berry: 1 },
  );
  assert.equal(world.ground.source.items.wood, 1);
  assert.equal(world.finish()?.kind, "fueled");
  assert.equal(world.state.fuel, 88);
  assert.equal(carriedCritterItem(world.work, 0), undefined);
  assert.equal(
    critterGroundForSave(world.work, world.ground, world.site.age).source.items
      .wood,
    1,
  );
  assert.equal(world.plot.water, 0);
  assert.equal(world.ground.source.items.berry, 1);
});

test("a filled hearth keeps in-flight wood as a delivered pickup", () => {
  const world = fixture();
  world.ground.source.items.wood = 1;
  world.state.fuel = 0;
  world.step(0);
  world.step(world.work.nextAt!);
  for (let i = 0; i < 30 && !carriedCritterItem(world.work, 0); i++)
    world.step(world.site.age + 0.1);
  assert.equal(carriedCritterItem(world.work, 0), "wood");
  world.state.fuel = hearth.capacity;
  assert.equal(world.finish()?.kind, "gathered");
  assert.equal(world.state.fuel, hearth.capacity);
  assert.equal(world.ground.depot.items.wood, 1);
  assert.equal(world.ground.source.items.wood, 0);
  assert.equal(feedHearthWithTwig({ fuel: hearth.capacity * 0.6 }), false);
});

test("a full hearth gathers fallen berries without touching non-helper materials", () => {
  const world = fixture();
  world.plot.water = 16;
  world.ground.source.items = { berry: 2, iron: 9 };
  world.step(0);
  world.step(world.work.nextAt!);
  assert.equal(world.work.chore?.plan.kind, "haul");
  assert.equal(world.finish()?.kind, "gathered");
  assert.equal(world.state.fuel, hearth.capacity);
  assert.equal(world.ground.depot.items.berry, 1);
  assert.deepEqual(world.ground.source.items, { berry: 1, iron: 9 });
});

test("when the player gets to a twig first or shuts a path, the helper does not duplicate or lose it", () => {
  const world = fixture();
  world.state.fuel = 0;
  world.ground.source.items.wood = 1;
  world.step(0);
  world.step(world.work.nextAt!);
  world.ground.source.items.wood = 0;
  assert.equal(world.finish(), undefined);
  assert.equal(world.state.fuel, 0);
  assert.equal(world.ground.depot, undefined);
  world.ground.source.items.wood = 1;
  world.step(world.work.nextAt!);
  for (let i = 0; i < 30 && !carriedCritterItem(world.work, 0); i++)
    world.step(world.site.age + 0.1);
  world.site.walkable = () => false;
  world.step(world.site.age + 0.1);
  assert.equal(world.work.chore, undefined);
  assert.equal(world.state.fuel, 0);
  assert.equal(world.ground.source.items.wood, 1);
});
