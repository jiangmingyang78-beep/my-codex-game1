import { BuffTrait, HUD_ENTITY } from "@/core/ecs/hudTraits";
import { useTrait } from "./useTrait";

export function HudBuffs({ eternal }: { eternal: boolean }) {
  const buff = useTrait(HUD_ENTITY, BuffTrait);
  if (!buff) return null;
  return (
    <>
      {buff.attackBuff > 0 && (
        <p className="text-xs text-ember">
          Attack speed ×{Number(buff.attackSpeedMultiplier.toFixed(2))} ·{" "}
          {buff.attackBuff} s
        </p>
      )}
      {!eternal && buff.torch !== "normal" && (
        <p className="text-xs text-ember">
          {buff.torch === "flare"
            ? `Flare (F) · Up to ${buff.torchSeconds} s`
            : "Dimmed (G)"}
        </p>
      )}
    </>
  );
}
