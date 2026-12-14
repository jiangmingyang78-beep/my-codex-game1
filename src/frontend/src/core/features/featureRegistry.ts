import type { Point } from "../ai/aiTypes";
import type { TraitWorld } from "../ecs/traitWorld";
import type { Check } from "../schemaChecks";
import type {
  ActionResult,
  EnemyState,
  GameEvent,
  RunState,
  Systems,
} from "../types";

export type FeatureAction = { readonly id: string; readonly action: string };
type Damage = (amount: number, cause: string) => boolean;
type Availability = (state: RunState, sys: Systems) => boolean;
type Interaction = (state: RunState, sys: Systems) => ActionResult | null;
type Modify = (
  state: RunState,
  attribute: string,
  base: number,
  sys?: Systems,
  tx?: number,
  ty?: number,
) => number;
type RuleTick = (
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
  damage: Damage,
) => void;
type CommandHandler = (
  state: RunState,
  sys: Systems,
  action: string,
  events: GameEvent[],
  damage: Damage,
) => void;

type DamageSource =
  | { kind: "strike"; enemy: EnemyState; origin: Point }
  | { kind: "crystal"; x: number; y: number; stage: number; melee: boolean };
type DamageEffect = {
  damageMultiplier: number;
  knockbackMultiplier: number;
  recordChain: () => void;
};
type AfterStep = (
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) => void;

interface FeatureData {
  readonly check: Check;
  readonly publish?: (value: unknown) => void;
}

export interface SimFeatureManifest {
  readonly id: string;
  readonly registerData?: () => Record<string, FeatureData>;
  readonly initState: (state: RunState, sys: Systems) => void;
  readonly actions?: readonly string[];
  readonly handleCommand?: CommandHandler;
  readonly tick: RuleTick;
  readonly serializeSlice: (state: RunState) => unknown;
  readonly deserializeSlice: (
    state: RunState,
    sys: Systems,
    raw: unknown,
  ) => void;
  readonly modify?: Modify;
  readonly damageCauses?: readonly string[];
  readonly blocksDamage?: (state: RunState, cause: string) => boolean;
  readonly canInteract?: Availability;
  readonly interact?: Interaction;
  readonly onBeforeDamage?: (
    state: RunState,
    sys: Systems,
    source: DamageSource,
    events: GameEvent[],
  ) => DamageEffect | undefined;
  readonly onAfterStep?: AfterStep;
  readonly onLootRoll?: (state: RunState) => number;
  readonly onRiposte?: (state: RunState, sys: Systems) => number;
  readonly digest?: (state: RunState) => readonly unknown[];
  readonly hasTag?: (state: RunState, tag: string, sys: Systems) => boolean;
  readonly publishTraits?: (
    state: RunState,
    sys: Systems,
    world: TraitWorld,
    entity: number,
  ) => void;
}

export class FeatureRegistry {
  private readonly manifests = new Map<string, SimFeatureManifest>();
  private readonly data = new Map<string, FeatureData>();
  private readonly environmental = new Set<string>();
  private readonly afterSteps: AfterStep[] = [];
  private readonly modifiers: Modify[] = [];

  register(manifest: SimFeatureManifest): void {
    if (this.manifests.has(manifest.id))
      throw new Error(`Duplicate feature ${manifest.id}`);
    const data = Object.entries(manifest.registerData?.() ?? {});
    for (const [file] of data)
      if (this.data.has(file))
        throw new Error(`Duplicate feature table ${file}`);
    this.manifests.set(manifest.id, manifest);
    for (const [file, table] of data) this.data.set(file, table);
    if (manifest.onAfterStep) this.afterSteps.push(manifest.onAfterStep);
    if (manifest.modify) this.modifiers.push(manifest.modify);
    for (const cause of manifest.damageCauses ?? [])
      this.environmental.add(cause);
  }

  has(id: string): boolean {
    return this.manifests.has(id);
  }
  accepts(id: string, action: unknown): boolean {
    return (
      typeof action === "string" &&
      this.manifests.get(id)?.actions?.includes(action) === true
    );
  }

  init(state: RunState, sys: Systems): void {
    for (const feature of this.manifests.values())
      feature.initState(state, sys);
  }

  dataChecks(): Record<string, Check> {
    return Object.fromEntries(
      Array.from(this.data, ([file, table]) => [file, table.check]),
    );
  }

  publishData(table: string, value: unknown): void {
    this.data.get(table)?.publish?.(value);
  }

  command(
    state: RunState,
    sys: Systems,
    command: FeatureAction,
    events: GameEvent[],
    damage: Damage,
  ): void {
    if (this.accepts(command.id, command.action))
      this.manifests
        .get(command.id)
        ?.handleCommand?.(state, sys, command.action, events, damage);
  }

  tick(
    state: RunState,
    sys: Systems,
    dt: number,
    events: GameEvent[],
    damage: Damage,
  ): void {
    for (const feature of this.manifests.values())
      feature.tick(state, sys, dt, events, damage);
  }

  modify(
    state: RunState,
    attr: string,
    base: number,
    sys?: Systems,
    tx?: number,
    ty?: number,
  ): number {
    let value = base;
    for (const fn of this.modifiers)
      value = fn(state, attr, value, sys, tx, ty);
    return value;
  }

  isEnvironmentalDamage(cause: string): boolean {
    return this.environmental.has(cause);
  }
  blocksDamage(state: RunState, cause: string): boolean {
    for (const feature of this.manifests.values())
      if (feature.blocksDamage?.(state, cause)) return true;
    return false;
  }

  hasTag(state: RunState, tag: string, sys: Systems): boolean {
    for (const feature of this.manifests.values())
      if (feature.hasTag?.(state, tag, sys)) return true;
    return false;
  }

  canInteract(state: RunState, sys: Systems): boolean {
    for (const feature of this.manifests.values())
      if (feature.canInteract?.(state, sys)) return true;
    return false;
  }

  interact(state: RunState, sys: Systems): ActionResult | null {
    for (const feature of this.manifests.values()) {
      const result = feature.interact?.(state, sys);
      if (result) return result;
    }
    return null;
  }

  onBeforeDamage(
    state: RunState,
    sys: Systems,
    source: DamageSource,
    events: GameEvent[],
  ): DamageEffect | undefined {
    for (const feature of this.manifests.values()) {
      const effect = feature.onBeforeDamage?.(state, sys, source, events);
      if (effect) return effect;
    }
  }

  onAfterStep(
    state: RunState,
    sys: Systems,
    dt: number,
    events: GameEvent[],
  ): void {
    for (const fn of this.afterSteps) fn(state, sys, dt, events);
  }

  onLootRoll(state: RunState): number {
    let bonus = 0;
    for (const feature of this.manifests.values())
      bonus += feature.onLootRoll?.(state) ?? 0;
    return bonus;
  }

  onRiposte(state: RunState, sys: Systems, lightRestored: number): number {
    let total = lightRestored;
    for (const feature of this.manifests.values())
      total += feature.onRiposte?.(state, sys) ?? 0;
    return total;
  }

  serialize(state: RunState): Record<string, unknown> {
    const entries: [string, unknown][] = [];
    for (const feature of this.manifests.values()) {
      const slice = feature.serializeSlice(state);
      if (slice !== undefined) entries.push([feature.id, slice]);
    }
    return Object.fromEntries(entries);
  }

  deserialize(
    state: RunState,
    sys: Systems,
    slices: Readonly<Record<string, unknown>>,
  ): void {
    for (const feature of this.manifests.values())
      feature.deserializeSlice(
        state,
        sys,
        Object.hasOwn(slices, feature.id) ? slices[feature.id] : undefined,
      );
  }

  digest(state: RunState): unknown[] {
    const result: unknown[] = [];
    for (const feature of this.manifests.values())
      if (feature.digest) result.push(...feature.digest(state));
    return result;
  }

  publishTraits(
    state: RunState,
    sys: Systems,
    world: TraitWorld,
    entity: number,
  ): void {
    for (const feature of this.manifests.values())
      feature.publishTraits?.(state, sys, world, entity);
  }
}

export const simFeatures = new FeatureRegistry();
