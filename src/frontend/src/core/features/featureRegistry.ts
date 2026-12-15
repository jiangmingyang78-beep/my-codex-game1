import type { TraitWorld } from "../ecs/traitWorld";
import type { InkGestureCommand } from "../inkGestureCommand";
import type { Check } from "../schemaChecks";
import type {
  ActionResult,
  Command,
  EnemyState,
  GameEvent,
  RunState,
  Systems,
} from "../types";
import type {
  AfterStep,
  ChemistryField,
  Damage,
  DamageEffect,
  DamageSource,
  FeatureAction,
  FeatureData,
  Modify,
  PanelCommandHandler,
  SimFeatureManifest,
} from "./featureManifest";
import type { EnemyInkPolarity } from "./inkTypes";

export type { FeatureAction, SimFeatureManifest } from "./featureManifest";

const neutralField: ChemistryField = { stage: 0, protected: () => false };

export class FeatureRegistry {
  private readonly manifests = new Map<string, SimFeatureManifest>();
  private readonly data = new Map<string, FeatureData>();
  private readonly panelCommands = new Map<string, PanelCommandHandler>();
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
    const commands = Object.entries(manifest.commands ?? {});
    for (const [type] of commands)
      if (this.panelCommands.has(type))
        throw new Error(`Duplicate feature command ${type}`);
    this.manifests.set(manifest.id, manifest);
    for (const [file, table] of data) this.data.set(file, table);
    for (const [type, handler] of commands)
      this.panelCommands.set(type, handler);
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

  /** Runs a feature-owned command; undefined when no feature owns its type. */
  applyCommand(
    state: RunState,
    sys: Systems,
    command: Command,
    events: GameEvent[],
  ): { ok: boolean } | undefined {
    const handler = this.panelCommands.get(command.type);
    if (handler) return { ok: handler(state, sys, command, events) };
    // Manifests written before command registration may still own this hook.
    if (command.type === "INK_GESTURE_CAST") {
      for (const feature of this.manifests.values())
        if (feature.castGesture)
          return { ok: feature.castGesture(state, sys, command, events) };
    }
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

  interact(
    state: RunState,
    sys: Systems,
    phase: "priority" | "fallback" = "fallback",
  ): ActionResult | null {
    const hook = phase === "priority" ? "priorityInteract" : "interact";
    for (const feature of this.manifests.values()) {
      const result = feature[hook]?.(state, sys);
      if (result) return result;
    }
    return null;
  }

  castGesture(
    state: RunState,
    sys: Systems,
    command: InkGestureCommand,
    events: GameEvent[],
  ): boolean {
    return this.applyCommand(state, sys, command, events)?.ok ?? false;
  }

  enemyPolarity(
    state: RunState,
    sys: Systems,
    enemy: EnemyState,
  ): EnemyInkPolarity | undefined {
    for (const feature of this.manifests.values()) {
      const value = feature.enemyPolarity?.(state, sys, enemy);
      if (value !== undefined) return value;
    }
  }

  absorbHit(
    state: RunState,
    sys: Systems,
    polarity: EnemyInkPolarity,
    events: GameEvent[],
    phase: "beforeEvasion" | "afterEvasion",
  ): number | undefined {
    for (const feature of this.manifests.values()) {
      const value = feature.absorbHit?.(state, sys, polarity, events, phase);
      if (value !== undefined) return value;
    }
  }

  chemistryField(state: RunState): ChemistryField {
    for (const feature of this.manifests.values())
      if (feature.chemistryField) return feature.chemistryField(state);
    return neutralField;
  }

  releaseBursts(state: RunState, sys: Systems, events: GameEvent[]): void {
    for (const feature of this.manifests.values())
      feature.releaseBursts?.(state, sys, events);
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
