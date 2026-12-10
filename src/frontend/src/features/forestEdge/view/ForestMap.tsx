import { useEffect, useRef } from "react";
import { height, width } from "../sim/state";
import { makePainter } from "./mapPainter";
import { tileSize } from "./pixelArt";
import type { ForestSession } from "./session";

const mapWidth = width * tileSize;
const mapHeight = height * tileSize;

export function ForestMap({ session }: { session: ForestSession }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const paint = makePainter(surface);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = -1;
    function draw() {
      const { state, target } = session.getSnapshot();
      paint(state, target, Math.max(0, last) / 8);
    }
    function animate(now: number) {
      const step = motion.matches ? 0 : Math.floor(now / 125);
      if (last !== step) {
        last = step;
        draw();
      }
      frame = requestAnimationFrame(animate);
    }
    draw();
    const stop = session.subscribe(draw);
    frame = requestAnimationFrame(animate);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [session]);

  return (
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
}
