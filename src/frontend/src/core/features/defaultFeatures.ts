import { inkFeature } from "@/features/ink/manifest";
import { simFeatures } from "./featureRegistry";

let registered = false;

export function registerDefaultFeatures(): void {
  if (registered) return;
  registered = true;
  for (const manifest of [inkFeature]) simFeatures.register(manifest);
}
