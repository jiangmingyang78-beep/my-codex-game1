export type MachineStock = Record<string, number>;
export type ContainerDirection = "input" | "output" | "both";
type MachineJob = "working" | "ready";
export type ProcessSpec = { seconds: number; recipe: string; wear: number };
export type ProcessRecipe = {
  cost: MachineStock;
  alternatives?: readonly MachineStock[];
  count: number;
};
export type MachineState = {
  hp: number;
  progress: number;
  stock: MachineStock;
  job?: MachineJob;
  offeringIndex?: number;
  offeringsPaid?: number;
  offeringWaived?: true;
  direction?: ContainerDirection;
};
type Capacity = { stackSize: number; chestTypes: number };

export function readContainerDirection(value: unknown): ContainerDirection {
  return value === "input" || value === "output" ? value : "both";
}

function spend(stock: MachineStock, id: string, count: number): void {
  stock[id] -= count;
  if (!stock[id]) delete stock[id];
}

function add(stock: MachineStock, id: string, count: number): void {
  stock[id] = (stock[id] ?? 0) + count;
}

function reserve(
  state: MachineState,
  containers: readonly MachineState[],
  cost: MachineStock,
): boolean {
  const sources = containers.length
    ? [
        state,
        ...containers.filter((chest) => chest.direction === "input"),
        ...containers.filter((chest) => chest.direction !== "input"),
      ]
    : [state];
  const draws: { stock: MachineStock; id: string; count: number }[] = [];
  for (const [id, count] of Object.entries(cost)) {
    let left = count;
    for (const source of sources) {
      if (source.direction === "output" || source.hp <= 0) continue;
      const amount = Math.min(left, source.stock[id] ?? 0);
      if (amount) draws.push({ stock: source.stock, id, count: amount });
      left -= amount;
      if (!left) break;
    }
    if (left) return false;
  }
  for (const draw of draws) spend(draw.stock, draw.id, draw.count);
  return true;
}

function storeOutput(
  state: MachineState,
  containers: readonly MachineState[],
  id: string,
  count: number,
  capacity: Capacity,
): boolean {
  if (!containers.length) {
    if ((state.stock[id] ?? 0) + count > capacity.stackSize) return false;
    add(state.stock, id, count);
    return true;
  }
  const destinations = [
    ...containers.filter((chest) => chest.direction === "output"),
    ...containers.filter((chest) => chest.direction !== "output"),
  ];
  const targets: { stock: MachineStock; amount: number }[] = [];
  let left = count;
  for (const matching of [true, false]) {
    for (const chest of destinations) {
      if (chest.direction === "input" || chest.hp <= 0) continue;
      const existing = chest.stock[id] ?? 0;
      if (
        Boolean(existing) !== matching ||
        (!matching &&
          Object.values(chest.stock).filter((n) => n > 0).length >=
            capacity.chestTypes)
      )
        continue;
      const amount = Math.min(left, capacity.stackSize - existing);
      if (amount <= 0) continue;
      targets.push({ stock: chest.stock, amount });
      left -= amount;
      if (!left) break;
    }
    if (!left) break;
  }
  if (left) return false;
  for (const { stock, amount } of targets) add(stock, id, amount);
  return true;
}

export function advanceMachine(
  state: MachineState,
  spec: ProcessSpec,
  recipe: ProcessRecipe,
  containers: readonly MachineState[],
  dt: number,
  capacity: Capacity,
  freeOfferingEvery?: number,
): void {
  if (state.job === "ready") {
    if (storeOutput(state, containers, spec.recipe, recipe.count, capacity))
      clearMachineOutput(state);
    return;
  }
  if (!(state.hp > 0) || !(dt > 0)) return;
  if (!state.job) {
    if (
      freeOfferingEvery &&
      (state.offeringsPaid ?? 0) >= freeOfferingEvery - 1
    ) {
      state.offeringsPaid = 0;
      state.offeringWaived = true;
    } else if (!reserve(state, containers, recipe.cost)) {
      const index = recipe.alternatives?.findIndex((cost) =>
        reserve(state, containers, cost),
      );
      if (index === undefined || index < 0) return;
      state.offeringIndex = index;
    }
    state.job = "working";
  }
  state.progress = Math.min(spec.seconds, state.progress + dt);
  if (state.progress < spec.seconds) return;
  state.hp = Math.max(0, state.hp - spec.wear);
  state.job = "ready";
  if (state.offeringWaived) state.offeringWaived = undefined;
  else if (freeOfferingEvery)
    state.offeringsPaid = (state.offeringsPaid ?? 0) + 1;
  if (state.offeringIndex !== undefined) state.offeringIndex = undefined;
  if (storeOutput(state, containers, spec.recipe, recipe.count, capacity))
    clearMachineOutput(state);
}

export function clearMachineOutput(state: MachineState): void {
  state.progress = 0;
  state.job = undefined;
}

/** Dismantling returns reserved materials or the complete, uncollected batch. */
export function machineSalvage(
  state: MachineState,
  spec: ProcessSpec,
  recipe: ProcessRecipe,
): MachineStock {
  const loot = { ...state.stock };
  if (state.job === "working" && !state.offeringWaived) {
    const cost =
      recipe.alternatives?.[state.offeringIndex ?? -1] ?? recipe.cost;
    for (const [id, count] of Object.entries(cost)) add(loot, id, count);
  } else if (state.job === "ready") add(loot, spec.recipe, recipe.count);
  return loot;
}

/** Any path from a producer back to itself would let chests sustain a recipe loop. */
export function cyclicMachineRecipes(
  recipes: Readonly<Record<string, ProcessRecipe>>,
): boolean {
  const visited = new Set<string>();
  const open = new Set<string>();
  function visit(id: string): boolean {
    if (open.has(id)) return true;
    if (visited.has(id)) return false;
    open.add(id);
    const { cost, alternatives = [] } = recipes[id];
    for (const ingredients of [cost, ...alternatives]) {
      for (const input of Object.keys(ingredients)) {
        if (Object.hasOwn(recipes, input) && visit(input)) return true;
      }
    }
    open.delete(id);
    visited.add(id);
    return false;
  }
  return Object.keys(recipes).some(visit);
}
