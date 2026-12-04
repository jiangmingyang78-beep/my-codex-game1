import authored from "@/data/bundles.json";
import catalog from "@/data/survivalCatalog.json";
import config from "@/data/survivalConfig.json";
import { isRecord } from "./saveMigration";
import {
  type BundleDefinition,
  type BundleGroup,
  readBundleGroups,
} from "./schemas/bundles";

export type BundleProgress = {
  readonly submitted: Readonly<Record<string, readonly string[]>>;
  readonly completed: readonly string[];
  readonly unlocked: readonly string[];
};
type Stock = Record<string, number>;
type Need = { bundle: BundleDefinition; group: BundleGroup; count: number };
type Donation =
  | { ok: false; reason: "unavailable" | "materials" | "capacity" }
  | {
      ok: true;
      progress: BundleProgress;
      stock: Stock;
      added: string[];
      finished: boolean;
      unlocked: boolean;
    };

class BundleMilestoneSystem {
  private readonly byBundle = new Map<
    string,
    { bundle: BundleDefinition; group: BundleGroup }
  >();
  private readonly byItem = new Map<string, Need[]>();
  private readonly byPlan = new Map<
    string,
    { group: BundleGroup; bundle?: BundleDefinition }
  >();
  private readonly bonuses = new WeakMap<BundleProgress, typeof neutral>();

  constructor(readonly groups: readonly BundleGroup[]) {
    for (const group of groups) {
      for (const unlock of group.unlocks) {
        if (unlock.kind === "plan") this.byPlan.set(unlock.plan, { group });
      }
      for (const bundle of group.bundles) {
        this.byBundle.set(bundle.id, { bundle, group });
        for (const plan of bundle.plans ?? [])
          this.byPlan.set(plan, { group, bundle });
        for (const [item, count] of Object.entries(bundle.items)) {
          const needs = this.byItem.get(item) ?? [];
          needs.push({ bundle, group, count });
          this.byItem.set(item, needs);
        }
      }
    }
  }

  read(raw?: unknown): BundleProgress {
    const source = isRecord(raw) ? raw : {};
    const saved = isRecord(source.submitted) ? source.submitted : {};
    const submitted: Record<string, string[]> = Object.create(null);
    const completed: string[] = [];
    const unlocked: string[] = [];
    for (const group of this.groups) {
      for (const bundle of group.bundles) {
        const input = saved[bundle.id];
        const accepted = Array.isArray(input)
          ? [
              ...new Set(
                input.filter(
                  (item): item is string =>
                    typeof item === "string" &&
                    Object.hasOwn(bundle.items, item),
                ),
              ),
            ].slice(0, bundle.choose)
          : [];
        if (accepted.length) submitted[bundle.id] = accepted;
        if (
          accepted.length === bundle.choose ||
          (Array.isArray(source.completed) &&
            source.completed.includes(bundle.id))
        )
          completed.push(bundle.id);
      }
      if (
        group.bundles.every(({ id }) => completed.includes(id)) ||
        (Array.isArray(source.unlocked) && source.unlocked.includes(group.id))
      )
        unlocked.push(group.id);
    }
    return { submitted, completed, unlocked };
  }

  available(progress: BundleProgress, group: BundleGroup): boolean {
    return !group.requires || progress.unlocked.includes(group.requires);
  }

  needs(progress: BundleProgress, item: string): Need[] {
    return (this.byItem.get(item) ?? []).filter(
      ({ bundle }) =>
        !progress.completed.includes(bundle.id) &&
        !progress.submitted[bundle.id]?.includes(item),
    );
  }

  planRequirement(progress: BundleProgress, plan: string): string | undefined {
    const unlock = this.byPlan.get(plan);
    if (!unlock) return;
    const { group, bundle } = unlock;
    if (bundle)
      return progress.completed.includes(bundle.id) ? undefined : bundle.name;
    return progress.unlocked.includes(group.id) ? undefined : group.name;
  }

  perks(progress?: BundleProgress): typeof neutral {
    if (!progress) return neutral;
    const cached = this.bonuses.get(progress);
    if (cached) return cached;
    const result = { ...neutral };
    for (const group of this.groups) {
      if (!progress.unlocked.includes(group.id)) continue;
      for (const unlock of group.unlocks) {
        if (unlock.kind === "repair") result.repair += unlock.amount;
        else if (unlock.kind !== "plan")
          result[unlock.kind] *= unlock.multiplier;
      }
    }
    this.bonuses.set(progress, result);
    return result;
  }

  donate(
    progress: BundleProgress,
    stock: Readonly<Stock>,
    id: string,
    item?: string,
    canFit: (stock: Stock) => boolean = () => true,
  ): Donation {
    const entry = this.byBundle.get(id);
    if (
      !entry ||
      progress.completed.includes(id) ||
      !this.available(progress, entry.group)
    )
      return { ok: false, reason: "unavailable" };
    const { bundle, group } = entry;
    const before = progress.submitted[id] ?? [];
    const candidates = item === undefined ? Object.keys(bundle.items) : [item];
    const added = candidates
      .filter(
        (candidate) =>
          Object.hasOwn(bundle.items, candidate) &&
          !before.includes(candidate) &&
          (stock[candidate] ?? 0) >= bundle.items[candidate],
      )
      .slice(0, bundle.choose - before.length);
    if (!added.length) return { ok: false, reason: "materials" };

    const after = { ...stock };
    for (const candidate of added) after[candidate] -= bundle.items[candidate];
    const accepted = [...before, ...added];
    const finished = accepted.length === bundle.choose;
    const completed = finished
      ? [...progress.completed, id]
      : progress.completed;
    if (finished) {
      for (const [reward, count] of Object.entries(bundle.reward))
        after[reward] = (after[reward] ?? 0) + count;
      if (!canFit(after)) return { ok: false, reason: "capacity" };
    }
    const unlocked =
      !progress.unlocked.includes(group.id) &&
      group.bundles.every(({ id }) => completed.includes(id));
    return {
      ok: true,
      stock: after,
      added,
      finished,
      unlocked,
      progress: {
        submitted: { ...progress.submitted, [id]: accepted },
        completed,
        unlocked: unlocked
          ? [...progress.unlocked, group.id]
          : progress.unlocked,
      },
    };
  }
}

const neutral = { move: 1, gather: 1, repair: 0 };
const stockIds = new Set(
  Object.values(catalog).flatMap((section) =>
    section.filter((entry) => entry[1] === "stock").map((entry) => entry[2]),
  ),
);
export const bundleMilestones = new BundleMilestoneSystem(
  readBundleGroups(authored, stockIds, new Set(Object.keys(config.plans))),
);
