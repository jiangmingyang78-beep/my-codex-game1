import type { SimFeatureManifest } from "@/core/features/featureRegistry";
import { inkFeature } from "./ink/manifest";

/**
 * Composition root: the only place that names concrete sim features.
 * Registration order is part of the deterministic contract (modifier and hook order).
 */
export const defaultFeatureManifests: readonly SimFeatureManifest[] = [
  inkFeature,
];
