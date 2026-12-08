import type { GameplayTags } from "./gameplayTags";

interface EffectGate {
  readonly requires?: readonly string[];
  readonly blockedBy?: readonly string[];
}

export interface Modifier extends EffectGate {
  readonly op: "add" | "multiply" | "override";
  readonly value: number | (() => number);
}

export interface EffectSpec extends EffectGate {
  readonly id: string;
  readonly durationSec?: number;
  readonly maxStacks?: number;
  readonly modifiers: Readonly<Partial<Record<string, Modifier>>>;
}

export function effectAllowed(tags: GameplayTags, effect: EffectGate): boolean {
  if (effect.requires)
    for (const tag of effect.requires) if (!tags.has(tag)) return false;
  if (effect.blockedBy)
    for (const tag of effect.blockedBy) if (tags.has(tag)) return false;
  return true;
}

export function applyModifier(
  base: number,
  op: Modifier["op"],
  value: number,
): number {
  switch (op) {
    case "add":
      return base + value;
    case "multiply":
      return base * value;
    case "override":
      return value;
  }
}

export const remainingEffectTime = (remainingSec: number, sec: number) =>
  Math.max(0, remainingSec - sec);

interface ActiveEffect {
  readonly spec: EffectSpec;
  remainingSec: number;
}

/** Stack order is application order. At cap, refresh the oldest matching stack. */
export class GameplayEffects {
  private readonly active: ActiveEffect[] = [];
  private readonly byAttribute = new Map<string, ActiveEffect[]>();

  apply(spec: EffectSpec, tags: GameplayTags): boolean {
    if (!effectAllowed(tags, spec)) return false;
    const duration = spec.durationSec ?? Number.POSITIVE_INFINITY;
    const cap = spec.maxStacks ?? 1;
    if (duration <= 0 || cap < 1) return false;
    let first: ActiveEffect | undefined;
    let count = 0;
    for (const entry of this.active) {
      if (entry.spec.id !== spec.id) continue;
      first ??= entry;
      count++;
    }
    if (count >= cap && first) first.remainingSec = duration;
    else {
      this.active.push({ spec, remainingSec: duration });
      this.byAttribute.clear();
    }
    return true;
  }

  tick(sec: number): void {
    if (sec <= 0) return;
    let end = 0;
    for (const entry of this.active) {
      entry.remainingSec = remainingEffectTime(entry.remainingSec, sec);
      if (entry.remainingSec > 0) this.active[end++] = entry;
    }
    if (end !== this.active.length) this.byAttribute.clear();
    this.active.length = end;
  }

  value(attribute: string, base: number, tags: GameplayTags): number {
    let entries = this.byAttribute.get(attribute);
    if (!entries) {
      entries = this.active.filter(({ spec }) =>
        Object.hasOwn(spec.modifiers, attribute),
      );
      this.byAttribute.set(attribute, entries);
    }
    let value = base;
    for (const { spec } of entries) {
      const modifier = spec.modifiers[attribute];
      if (
        modifier &&
        effectAllowed(tags, spec) &&
        effectAllowed(tags, modifier)
      )
        value = applyModifier(
          value,
          modifier.op,
          typeof modifier.value === "number"
            ? modifier.value
            : modifier.value(),
        );
    }
    return value;
  }

  remove(id: string): void {
    let end = 0;
    for (const entry of this.active)
      if (entry.spec.id !== id) this.active[end++] = entry;
    if (end !== this.active.length) this.byAttribute.clear();
    this.active.length = end;
  }
}
