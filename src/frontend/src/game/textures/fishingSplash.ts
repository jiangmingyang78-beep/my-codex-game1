import splashSheet from "@/assets/survival/ice-fishing-bite.png";

const WIDTH = 20;
const HEIGHT = 12;
const FRAME_SEC = 0.045;
const FRAME_COUNT = 6;

/** The bobber owns its old drawing. This layer consumes the one-shot bite feedback. */
export function createFishingSplash(enabled: boolean) {
  const sheet = new Image();
  if (enabled) sheet.src = splashSheet;
  let x = 0;
  let y = 0;
  let born = Number.NEGATIVE_INFINITY;
  return {
    trigger(atX: number, atY: number, now: number): boolean {
      if (!enabled || sheet.naturalWidth !== WIDTH * FRAME_COUNT) return false;
      x = Math.round(atX);
      y = Math.round(atY);
      born = now;
      return true;
    },
    draw(
      ctx: CanvasRenderingContext2D,
      now: number,
      reducedMotion: boolean,
    ): void {
      const elapsedFrame = Math.floor((now - born) / FRAME_SEC);
      if (elapsedFrame < 0 || elapsedFrame >= FRAME_COUNT) return;
      const frame = reducedMotion ? 4 : elapsedFrame;
      ctx.drawImage(
        sheet,
        frame * WIDTH,
        0,
        WIDTH,
        HEIGHT,
        x - WIDTH / 2,
        y - 8,
        WIDTH,
        HEIGHT,
      );
    },
    clear(): void {
      born = Number.NEGATIVE_INFINITY;
    },
  };
}
