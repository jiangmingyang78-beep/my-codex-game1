import type { RunState } from "@/core/types";

export function defeatGuidance(
  status: RunState["status"],
  cause: string | null,
  enemyName?: string,
): { cause: string; advice?: string } {
  if (status === "won") return { cause: "" };
  if (status === "storm_lost") {
    return {
      cause: "",
      advice:
        "Watch the storm clock and leave time to bring both Ember Seals to the Ridge Beacon.",
    };
  }
  switch (cause) {
    case "item:raw_meat":
      return {
        cause: "Eating Raw Meat cost your last point of Health.",
        advice: "Cook Raw Meat at the main campfire before eating it.",
      };
    case "hunger":
      return {
        cause: "Hunger overcame you, and you collapsed in the snow.",
        advice:
          "Carry food in your quick slots and eat before fullness runs out.",
      };
    case "darkness":
      return {
        cause: "Your torch went out and the darkness swallowed you.",
        advice:
          "Recharge in firelight before heading out at night, or carry a spare Resin Torch.",
      };
    case "ink_drain":
      return {
        cause: "The ink shift drained your last Health.",
        advice: "Stand inside a Cinnabar Seal to slow the drain.",
      };
    case "frost_spikes":
      return {
        cause: "Frost spikes took your last Health.",
        advice: "Step off ice or water, or stand inside a Cinnabar Seal.",
      };
    case "ink_backlash":
      return {
        cause: "Restoring color triggered a fatal ink backlash.",
        advice: "Leave higher ink stages while you still have Health to spare.",
      };
    case "burn":
      return {
        cause: "You were overcome by flames.",
        advice: "Step off burning ground as soon as it ignites.",
      };
    case "bog_spitter":
      return {
        cause: "The Bog Spitter caught you in its blast.",
        advice: "Move out of the marked circle as soon as it appears.",
      };
    case "projectile":
      return {
        cause: "A projectile knocked you down from afar.",
        advice: "Move sideways out of the projectile's path.",
      };
    default:
      return enemyName
        ? { cause: `You were defeated by ${enemyName}.` }
        : { cause: "You fell in the snow." };
  }
}
