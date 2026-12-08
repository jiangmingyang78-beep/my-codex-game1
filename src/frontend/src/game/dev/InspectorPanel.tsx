import { useEffect, useState, useSyncExternalStore } from "react";
import { PixelButton } from "../ui/PixelButton";
import {
  FRAME_RATES,
  frameControls,
  setFrameRate,
  stepFrame,
  toggleFrames,
} from "./frameStepper";
import { getReloadStatus, subscribeReloadStatus } from "./hmrStatus";
import { readInspector } from "./statefulHmr";

export function InspectorPanel() {
  const [controls, setControls] = useState(frameControls);
  const [sample, setSample] = useState(readInspector);
  const status = useSyncExternalStore(subscribeReloadStatus, getReloadStatus);

  useEffect(() => {
    const id = window.setInterval(() => {
      setControls(frameControls());
      setSample(readInspector());
    }, 125);
    return () => window.clearInterval(id);
  }, []);

  const refresh = () => setControls(frameControls());
  const gpu = sample?.gpuMs?.toFixed(2);
  return (
    <section
      aria-label="Frame inspector"
      className="flex flex-col gap-1 border-t border-border pt-1.5"
    >
      <div className="flex gap-1.5">
        <PixelButton
          variant="ghost"
          disabled={!controls.ready}
          onClick={() => {
            toggleFrames();
            refresh();
          }}
        >
          {controls.paused ? "Resume (F8)" : "Pause (F8)"}
        </PixelButton>
        <PixelButton
          variant="ghost"
          disabled={!controls.ready}
          onClick={() => {
            stepFrame();
            refresh();
          }}
        >
          Step 1 Frame (F9)
        </PixelButton>
      </div>
      <label className="flex items-center gap-2">
        Time scale
        <input
          type="range"
          min={0}
          max={FRAME_RATES.length - 1}
          step={1}
          value={controls.rate}
          aria-valuetext={`${FRAME_RATES[controls.rate]}x`}
          onChange={(event) => {
            setFrameRate(event.currentTarget.valueAsNumber);
            refresh();
          }}
        />
        <span>{FRAME_RATES[controls.rate]}x</span>
      </label>
      {sample && (
        <output aria-label="Live run" className="font-mono">
          Tick {sample.tick} · Ink {sample.stage} {sample.polarity}
          <br />
          Hero ({sample.x.toFixed(1)}, {sample.y.toFixed(1)}) · GPU{" "}
          {gpu ? `${gpu} ms` : (sample.gpuStatus ?? "pending")}
        </output>
      )}
      <output
        aria-label="Hot reload status"
        aria-live="polite"
        className={
          status?.ok
            ? "dev-hmr-ok"
            : status
              ? "dev-hmr-error"
              : "text-muted-foreground"
        }
      >
        ●{" "}
        {status
          ? `${status.ok ? "Hot reloaded" : "Reload rejected"} ${status.file}`
          : "Waiting for changes"}
      </output>
      {status?.detail && (
        <pre className="dev-hmr-detail dev-hmr-error">{status.detail}</pre>
      )}
    </section>
  );
}
