import type { MythState } from "./mythState";

export function mythClaimedToday(myth: MythState, day: number, key: string) {
  return myth.dailyClaims?.day === day && myth.dailyClaims.claims[key] === true;
}

export function claimMythToday(myth: MythState, day: number, key: string) {
  if (mythClaimedToday(myth, day, key)) return false;
  if (myth.dailyClaims?.day !== day) myth.dailyClaims = { day, claims: {} };
  myth.dailyClaims.claims[key] = true;
  return true;
}
