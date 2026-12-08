import { useState } from "react";
import {
  type InkTuningParams,
  inkTuning,
  patchInkTuning,
  resetInkTuning,
} from "../../features/ink/view/lighting/inkTuning";
import { PixelButton } from "../ui/PixelButton";

interface SliderRow {
  key: keyof InkTuningParams;
  label: string;
  min: number;
  max: number;
  step: number;
}

const SLIDERS: readonly SliderRow[] = [
  {
    key: "impactFlashMs",
    label: "Impact Flash (ms)",
    min: 16,
    max: 160,
    step: 2,
  },
  {
    key: "edgeWidth",
    label: "Ink Edge Width",
    min: 0.25,
    max: 2.5,
    step: 0.05,
  },
  {
    key: "paperWorldScale",
    label: "Paper Scale",
    min: 0.5,
    max: 3.0,
    step: 0.05,
  },
  {
    key: "kasureThreshold",
    label: "Kasure Threshold",
    min: 0.35,
    max: 0.95,
    step: 0.02,
  },
  {
    key: "vermilionStrength",
    label: "Vermilion Exempt",
    min: 0.0,
    max: 2.0,
    step: 0.05,
  },
];

export function InkTuningPanel() {
  const [open, setOpen] = useState(false);
  const [vals, setVals] = useState<InkTuningParams>(() => ({ ...inkTuning }));

  const [copy, setCopy] = useState("");
  async function copyCurrent() {
    const json = JSON.stringify(inkTuning, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setCopy("Copied");
    } catch {
      setCopy(json);
    }
  }

  return (
    <div className="border-t border-border pt-1.5">
      <div className="flex items-center justify-between gap-2">
        <PixelButton
          variant="ghost"
          onClick={() => {
            if (!open) setVals({ ...inkTuning });
            setOpen(!open);
          }}
          className="px-2 py-0.5 text-xs"
        >
          {open ? "Hide Ink Tuning" : "Ink Tuning"}
        </PixelButton>
        {open && (
          <PixelButton variant="ghost" onClick={() => void copyCurrent()}>
            Copy Current Parameters JSON
          </PixelButton>
        )}
        {open && (
          <PixelButton
            variant="ghost"
            onClick={() => {
              setCopy("");
              setVals({ ...resetInkTuning() });
            }}
            className="px-2 py-0.5 text-xs"
          >
            Reset
          </PixelButton>
        )}
      </div>
      {open && (
        <div className="mt-1.5 flex flex-col gap-1">
          {copy === "Copied" ? (
            <output>Copied</output>
          ) : (
            copy && (
              <textarea
                aria-label="Current tuning JSON"
                readOnly
                value={copy}
                onFocus={(event) => event.currentTarget.select()}
              />
            )
          )}
          {SLIDERS.map((s) => (
            <label
              key={s.key}
              className="flex items-center justify-between gap-2"
            >
              <span className="truncate">{s.label}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={vals[s.key]}
                  onChange={(e) => {
                    setCopy("");
                    setVals({
                      ...patchInkTuning({ [s.key]: Number(e.target.value) }),
                    });
                  }}
                  className="w-24 accent-ember"
                />
                <span className="w-10 text-right font-mono">
                  {vals[s.key].toFixed(s.key === "impactFlashMs" ? 0 : 2)}
                </span>
              </div>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
