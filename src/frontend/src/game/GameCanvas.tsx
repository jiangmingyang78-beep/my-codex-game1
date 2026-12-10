import { useEffect, useRef } from "react";
import { reportFailure } from "./session/activeRun";
import { useUi } from "./ui/store";

/** Mounts one Phaser game into a full-viewport div; the effect cleanup destroys it (StrictMode-safe). */
export function GameCanvas() {
  const host = useRef<HTMLDivElement>(null);
  const inRun = useUi((state) => state.screen !== "title");
  const start = useRef<() => void>(undefined);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let starting = false;
    let stop: (() => void) | undefined;
    start.current = () => {
      if (starting) return;
      starting = true;
      void import("./createGame")
        .then(({ createGame }) => {
          if (!disposed) stop = createGame(el);
        })
        .catch((error: unknown) => {
          if (disposed) return;
          starting = false;
          reportFailure(
            "The game could not load. Return to the title and try again.",
            error,
          );
        });
    };
    const frame = matchMedia("(pointer: coarse)").matches
      ? undefined
      : requestAnimationFrame(() => start.current?.());
    return () => {
      disposed = true;
      start.current = undefined;
      if (frame !== undefined) cancelAnimationFrame(frame);
      stop?.();
    };
  }, []);
  useEffect(() => {
    if (inRun) start.current?.();
  }, [inRun]);
  return (
    <div
      ref={host}
      data-adventure-canvas
      className="absolute inset-0 touch-none"
    />
  );
}
