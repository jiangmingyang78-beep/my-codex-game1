import {
  type BundleProgress,
  bundleMilestones,
} from "@/core/bundleMilestoneSystem";
import { campProjectComplete } from "./campProjects";

export function bundleBlueprintProblem(
  progress: BundleProgress,
  projects: Parameters<typeof campProjectComplete>[0],
  plan: string,
) {
  const required = bundleMilestones.planRequirement(progress, plan);
  if (!required) return "";
  if (plan === "baoli_stepwell")
    return campProjectComplete(projects, "wellhead")
      ? ""
      : `Complete ${required} or repair the camp well to unlock this blueprint.`;
  return `Complete ${required} to unlock this blueprint.`;
}
