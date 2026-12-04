import {
  type Check,
  count,
  dict,
  invalid,
  list,
  number,
  optional,
  record,
  shape,
  string,
  variant,
} from "../schemaChecks";

type BundleUnlock =
  | { kind: "plan"; plan: string }
  | { kind: "repair"; amount: number }
  | { kind: "move" | "gather"; multiplier: number };

export type BundleDefinition = {
  id: string;
  name: string;
  choose: number;
  items: Record<string, number>;
  reward: Record<string, number>;
  plans?: string[];
};

export type BundleGroup = {
  id: string;
  name: string;
  requires?: string;
  unlocks: BundleUnlock[];
  bundles: BundleDefinition[];
};

export function readBundleGroups(
  value: unknown,
  items: ReadonlySet<string>,
  plans: ReadonlySet<string>,
  path = "bundles.json",
): BundleGroup[] {
  const reference =
    (known: ReadonlySet<string>): Check =>
    (key, field) => {
      if (typeof key !== "string" || !known.has(key))
        invalid(field, "unknown ID");
    };
  const quantities: Check = (entry, field) => {
    dict(count)(entry, field);
    for (const id of Object.keys(record(entry, field)))
      reference(items)(id, field);
  };
  const boost = { multiplier: number(1.01, 1.5) };
  shape({
    groups: list(
      shape({
        id: string,
        name: string,
        requires: optional(string),
        unlocks: list(
          variant("kind", {
            plan: { plan: reference(plans) },
            repair: { amount: count },
            move: boost,
            gather: boost,
          }),
          1,
        ),
        bundles: list(
          shape({
            id: string,
            name: string,
            choose: count,
            items: quantities,
            reward: quantities,
            plans: optional(list(reference(plans), 1)),
          }),
          1,
        ),
      }),
      1,
    ),
  })(value, path);

  const { groups } = value as { groups: BundleGroup[] };
  const seenGroups = new Set<string>();
  const seenBundles = new Set<string>();
  const seenPlans = new Set<string>();
  function registerPlan(plan: string) {
    if (seenPlans.has(plan)) invalid(path, `duplicate plan unlock: ${plan}`);
    seenPlans.add(plan);
  }
  for (const group of groups) {
    if (
      seenGroups.has(group.id) ||
      (group.requires && !seenGroups.has(group.requires))
    )
      invalid(path, `duplicate or unordered group prerequisite: ${group.id}`);
    seenGroups.add(group.id);
    for (const unlock of group.unlocks) {
      if (unlock.kind === "plan") registerPlan(unlock.plan);
    }
    for (const bundle of group.bundles) {
      if (
        seenBundles.has(bundle.id) ||
        bundle.choose > Object.keys(bundle.items).length ||
        !Object.keys(bundle.reward).length
      )
        invalid(
          path,
          `invalid quantity, reward or duplicate bundle: ${bundle.id}`,
        );
      seenBundles.add(bundle.id);
      bundle.plans?.forEach(registerPlan);
    }
  }
  return groups;
}
