import type { RunState, Systems } from "@/core/types";

/** Shared by the gate action and its pre-action prompt. */
export function gateAccess(state: RunState, sys: Systems, id: string) {
  const region = sys.data.regionList.find((r) => r.entry.gateId === id);
  if (!region) return null;
  const required = region.entry.requiredPickupIds;
  return {
    region,
    minCampLevel: region.entry.minCampLevel,
    campReady: state.campLevel >= region.entry.minCampLevel,
    sealsRequired: required.length,
    sealsOwned: required.filter((sealId) => state.seals.includes(sealId))
      .length,
  };
}
