import {
  type MachineState,
  type ProcessRecipe,
  advanceMachine,
  cyclicMachineRecipes,
  readContainerDirection,
} from "@/core/machineProcessing";
import config from "@/data/survivalFacilities.json";
import recipes from "@/data/survivalRecipes.json";
import {
  insideSurvivalCamp,
  survivalCellCoordinates,
  survivalCellKey,
} from "./survivalBiomes";

export const facilities = config.facilities as Readonly<
  Record<string, Facility>
>;
export const packRules = config.inventory;
export const automationRules = config.automation;

type Base = { hp: number; color: string };
export type Facility = Base &
  (
    | { kind: "storage" }
    | { kind: "water"; radius: number; moisture: number }
    | { kind: "ward"; radius: number }
    | {
        kind: "defense";
        radius: number;
        seconds: number;
        damage: number;
        wear: number;
      }
    | {
        kind: "process";
        radius: number;
        seconds: number;
        recipe: string;
        wear: number;
        heated?: true;
      }
  );
export type FacilityState = MachineState;
type Plots = Record<string, { water: number }>;
type Enemy = { x: number; y: number; hp: number };
type WaterPlant = (x: number, y: number, moisture: number) => void;
const machineRecipes = Object.fromEntries(
  Object.values(facilities).flatMap((def) =>
    def.kind === "process"
      ? [
          [
            def.recipe,
            (recipes as unknown as Record<string, ProcessRecipe>)[def.recipe],
          ],
        ]
      : [],
  ),
);
if (cyclicMachineRecipes(machineRecipes))
  throw new Error("Automation recipes contain a production cycle");

export function readFacility(
  def: Facility,
  saved?: Partial<FacilityState>,
): FacilityState {
  const clamp = (value: unknown, max: number, fallback: number) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.min(max, value))
      : fallback;
  const stock: MachineState["stock"] = {};
  for (const [key, count] of Object.entries(saved?.stock ?? {})) {
    const amount = Math.floor(clamp(count, packRules.stackSize, 0));
    if (amount) stock[key] = amount;
  }
  const index = saved?.offeringIndex;
  const paid = saved?.offeringsPaid;
  return {
    hp: clamp(saved?.hp, def.hp, def.hp),
    progress: clamp(saved?.progress, "seconds" in def ? def.seconds : 0, 0),
    stock,
    ...(def.kind === "storage" && {
      direction: readContainerDirection(saved?.direction),
    }),
    ...(def.kind === "process" &&
      (saved?.job === "working" || saved?.job === "ready") && {
        job: saved.job,
      }),
    ...(def.kind === "process" &&
      saved?.job === "working" &&
      typeof index === "number" &&
      Number.isSafeInteger(index) &&
      machineRecipes[def.recipe].alternatives?.[index] && {
        offeringIndex: index,
      }),
    ...(def.kind === "process" &&
      typeof paid === "number" &&
      Number.isSafeInteger(paid) &&
      paid >= 0 && {
        offeringsPaid: paid,
      }),
    ...(def.kind === "process" &&
      saved?.job === "working" &&
      saved.offeringWaived === true && {
        offeringWaived: true as const,
      }),
  };
}

export function repairCampFacilities(
  states: Record<string, FacilityState>,
  builds: Record<string, string>,
  amount: number,
) {
  if (amount <= 0) return false;
  let revived = false;
  for (const cell in states) {
    const state = states[cell];
    const def = facilities[builds[cell]];
    if (
      !def ||
      state.hp >= def.hp ||
      !insideSurvivalCamp(...survivalCellCoordinates(cell))
    )
      continue;
    revived ||= state.hp === 0;
    state.hp = Math.min(def.hp, state.hp + amount);
  }
  return revived;
}

function irrigate(
  plots: Plots,
  x: number,
  y: number,
  def: Extract<Facility, { kind: "water" }>,
  tile: number,
  waterPlant?: WaterPlant,
): void {
  const reach = Math.floor(def.radius / tile);
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      if ((dx * dx + dy * dy) * tile * tile > def.radius ** 2) continue;
      const plot = plots[survivalCellKey(x + dx, y + dy)];
      if (plot) plot.water = Math.max(plot.water, def.moisture);
      waterPlant?.(x + dx, y + dy, def.moisture);
    }
  }
}

export function canProcess(
  state: FacilityState,
  item: string,
  recipe: ProcessRecipe,
): boolean {
  if (state.job) return state.job === "working";
  return (
    state.hp > 0 &&
    [recipe.cost, ...(recipe.alternatives ?? [])].some(
      (cost) =>
        (state.stock[item] ?? 0) + recipe.count - (cost[item] ?? 0) <=
          packRules.stackSize &&
        Object.entries(cost).every(
          ([id, count]) => (state.stock[id] ?? 0) >= count,
        ),
    )
  );
}

export function tickFacilities<T extends Enemy>(
  states: Record<string, FacilityState>,
  builds: Record<string, string>,
  plots: Plots,
  recipes: Readonly<Record<string, ProcessRecipe>>,
  enemies: readonly T[],
  hit: (enemy: T, damage: number, x: number, y: number) => void,
  dt: number,
  tile: number,
  waterPlant?: WaterPlant,
  manualProcessing = true,
) {
  let exhausted = false;
  for (const id in states) {
    const state = states[id];
    const def = facilities[builds[id]];
    if (!def || state.hp <= 0) continue;
    if (def.kind === "storage" || def.kind === "ward") continue;
    if (def.kind === "process") {
      if (manualProcessing) {
        advanceMachine(state, def, recipes[def.recipe], [], dt, packRules);
        exhausted ||= !state.hp;
      }
      continue;
    }
    const [x, y] = survivalCellCoordinates(id);
    if (def.kind === "water") {
      irrigate(plots, x, y, def, tile, waterPlant);
    } else {
      state.progress = Math.min(def.seconds, state.progress + dt);
      if (state.progress < def.seconds) continue;
      const px = (x + 0.5) * tile;
      const py = (y + 0.5) * tile;
      let range = def.radius ** 2;
      let target: T | undefined;
      for (const enemy of enemies) {
        if (enemy.hp <= 0) continue;
        const sq = (enemy.x - px) ** 2 + (enemy.y - py) ** 2;
        if (sq <= range) {
          range = sq;
          target = enemy;
        }
      }
      if (!target) continue;
      state.progress = 0;
      state.hp = Math.max(0, state.hp - def.wear);
      exhausted ||= !state.hp;
      hit(target, def.damage, px, py);
    }
  }
  return exhausted;
}

type FenceKey = ReturnType<typeof survivalCellKey>;
type Buildings = Readonly<Record<string | number, string | undefined>>;
const fenceSides = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;
const fenceConnects = (kind: string | undefined) =>
  kind === "fence" || kind === "gate";

/** Only the four adjacent masks depend on a changed connection. */
export class FenceMasks {
  private readonly masks = new Map<FenceKey, number>();
  private buildings?: Buildings;
  changed(x: number, y: number, before?: string, after?: string) {
    if (fenceConnects(before) === fenceConnects(after)) return;
    for (const [dx, dy] of fenceSides)
      this.masks.delete(survivalCellKey(x + dx, y + dy));
  }

  get(buildings: Buildings, x: number, y: number, cache = true) {
    if (this.buildings !== buildings) {
      this.buildings = buildings;
      this.masks.clear();
    }
    const key = survivalCellKey(x, y);
    const saved = cache ? this.masks.get(key) : undefined;
    if (saved !== undefined) return saved;
    let mask = 0;
    for (const [i, [dx, dy]] of fenceSides.entries())
      if (fenceConnects(buildings[survivalCellKey(x + dx, y + dy)]))
        mask |= 1 << i;
    if (cache && this.masks.size < 4096) this.masks.set(key, mask);
    return mask;
  }
}
