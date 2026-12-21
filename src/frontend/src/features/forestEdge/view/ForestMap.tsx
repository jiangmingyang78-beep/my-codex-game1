import { liveWorld } from "@/adapters/liveWorld";
import { mechWeapon } from "@/core/features/flags";
import { createWorldContent } from "@/core/features/flags";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { herdRoute } from "../sim/deer";
import { height, width } from "../sim/state";
import { deerText } from "./deerText";
import { makePainter } from "./mapPainter";
import { tileSize } from "./pixelArt";
import type { ForestSession } from "./session";
import { stopForestWalk } from "./stopForestWalk";

const mapWidth = width * tileSize;
const mapHeight = height * tileSize;

export function ForestMap({ session }: { session: ForestSession }) {
  const walking = useSyncExternalStore(
    session.subscribe,
    () => session.getSnapshot().target !== null,
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const paint = makePainter(
      surface,
      liveWorld?.form.kind === "deer" ? "deer" : "hero",
    );
    const trail = session.east ? herdRoute(session.getSnapshot().state) : [];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame: number | undefined;
    let last = -1;
    let visible = true;
    let pendingPaint = false;
    function draw() {
      pendingPaint = !visible;
      if (pendingPaint) return;
      const { state, target, observing } = session.getSnapshot();
      paint(
        state,
        target,
        Math.max(0, last) / 8,
        session.east?.flowing,
        observing ? trail : undefined,
      );
      if (
        mechWeapon &&
        state.night &&
        liveWorld &&
        liveWorld.mechanisms?.nightPath(
          createWorldContent(liveWorld)(liveWorld.journal),
          liveWorld.journal,
          true,
        )
      ) {
        const ctx = surface?.getContext("2d");
        if (!ctx) return;
        ctx.save();
        ctx.fillStyle = "#ffe1a1";
        for (const p of trail)
          ctx.fillRect(p.x * tileSize + 6, p.y * tileSize + 4, 4, 2);
        ctx.restore();
      }
    }
    function animate(now: number) {
      frame = undefined;
      if (motion.matches) {
        rest();
        return;
      }
      const step = Math.floor(now / 125);
      if (last !== step || pendingPaint) {
        last = step;
        draw();
      }
      frame = requestAnimationFrame(animate);
    }
    function stopAnimating() {
      if (frame === undefined) return;
      cancelAnimationFrame(frame);
      frame = undefined;
    }
    function rest() {
      stopAnimating();
      if (last === 0 && !(visible && pendingPaint)) return;
      last = 0;
      draw();
    }
    function updateMotion() {
      if (motion.matches) rest();
      else if (visible) frame ??= requestAnimationFrame(animate);
      else stopAnimating();
    }
    if (!motion.matches) draw();
    updateMotion();
    liveWorld?.painted(surface, () =>
      JSON.stringify(session.getSnapshot().state),
    );
    const stop = session.subscribe(() => {
      if (!pendingPaint) draw();
    });
    motion.addEventListener("change", updateMotion);
    const observer = globalThis.IntersectionObserver
      ? new IntersectionObserver((entries) => {
          const entry = entries.at(-1);
          if (!entry) return;
          visible = entry.isIntersecting;
          updateMotion();
        })
      : null;
    observer?.observe(surface);
    return () => {
      stop();
      stopAnimating();
      motion.removeEventListener("change", updateMotion);
      observer?.disconnect();
    };
  }, [session]);

  const surface = (
    <div className="forest-map" aria-hidden="true">
      <canvas
        ref={canvas}
        width={mapWidth}
        height={mapHeight}
        onPointerDown={(event) => {
          if (event.isPrimary && event.button === 0)
            down.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
            };
        }}
        onPointerLeave={(event) => {
          if (down.current?.id === event.pointerId) down.current = null;
        }}
        onPointerCancel={(event) => {
          if (down.current?.id === event.pointerId) down.current = null;
        }}
        onPointerUp={(event) => {
          const start = down.current;
          if (start?.id !== event.pointerId) return;
          down.current = null;
          const bounds = event.currentTarget.getBoundingClientRect();
          const scaleX = width / bounds.width;
          const scaleY = height / bounds.height;
          const x = (event.clientX - bounds.left) * scaleX;
          const y = (event.clientY - bounds.top) * scaleY;
          if (x < 0 || y < 0 || x >= width || y >= height) return;
          if (
            Math.hypot(
              (event.clientX - start.x) * scaleX,
              (event.clientY - start.y) * scaleY,
            ) > 0.5
          )
            return;
          session.go({ x: Math.floor(x), y: Math.floor(y) });
        }}
      />
    </div>
  );
  return (
    <>
      {surface}
      <div className="forest-landmarks">
        <button
          type="button"
          aria-disabled={!walking}
          aria-keyshortcuts={walking ? "Escape" : undefined}
          onClick={() => stopForestWalk(session)}
        >
          {session.east ? deerText.stop : "Stop auto-walk"}
        </button>
      </div>
    </>
  );
}
