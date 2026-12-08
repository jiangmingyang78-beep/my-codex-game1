import type { HudModel } from "@/core/hud";

export function HudBuffs({
  hud,
}: {
  hud: Pick<HudModel, "attackSpeedBuffSecondsLeft" | "eternal" | "torch">;
}) {
  return (
    <>
      {hud.attackSpeedBuffSecondsLeft > 0 && (
        <p className="text-xs text-ember">
          Attack speed up · {Math.ceil(hud.attackSpeedBuffSecondsLeft)} s
        </p>
      )}
      {!hud.eternal && hud.torch && hud.torch.stance !== "normal" && (
        <p className="text-xs text-ember">
          {hud.torch.stance === "flare"
            ? `Flare (F) · Up to ${Math.ceil(hud.torch.remainingSec)} s`
            : "Dimmed (G)"}
        </p>
      )}
    </>
  );
}
