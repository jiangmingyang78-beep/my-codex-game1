import { defaultFeatureManifests } from "@/features/index";
import { simFeatures } from "./featureRegistry";

let registered = false;

export function registerDefaultFeatures(): void {
  if (registered) return;
  registered = true;
  for (const manifest of defaultFeatureManifests)
    simFeatures.register(manifest);
}
