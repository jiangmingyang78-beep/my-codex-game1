export type ScrollInscription = {
  weather: string;
  stage: string;
  number: string;
  sealed: boolean;
};

export interface ScrollFrame {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  pictureWidth: number;
  pictureHeight: number;
  margin: number;
  top: number;
}

// Four hand-drawn seal glyphs. Read the right column first, then the left.
const SEAL = [
  [
    [1, 5, 5, 1, 9, 5],
    [3, 4, 7, 4],
    [2, 6, 8, 6],
    [5, 4, 5, 9, 4, 9],
    [3, 7, 1, 9],
    [7, 7, 9, 9],
  ],
  [
    [2, 1, 2, 5, 1, 9],
    [2, 5, 4, 8],
    [1, 3, 0, 5],
    [3, 3, 4, 4],
    [5, 2, 9, 2, 8, 5, 6, 6, 5, 7],
    [5, 2, 5, 5, 4, 7],
    [6, 4, 9, 7],
    [6, 7, 8, 8],
    [5, 8, 8, 9],
  ],
  [
    [5, 1, 5, 2],
    [1, 4, 1, 3, 9, 3, 9, 4],
    [2, 5, 8, 5],
    [5, 5, 5, 8],
    [5, 7, 8, 7],
    [3, 6, 2, 8, 1, 9],
    [2, 8, 5, 9, 9, 9],
  ],
  [
    [2, 2, 8, 2],
    [1, 4, 9, 4],
    [5, 2, 5, 5, 4, 7, 1, 9],
    [5, 5, 6, 7, 9, 9],
  ],
] as const;

function paintSeal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 26, size / 26);
  ctx.fillStyle = "#a83126";
  ctx.fillRect(0, 0, 26, 26);
  ctx.strokeStyle = "#f9e9cd";
  ctx.lineWidth = 0.63;
  ctx.strokeRect(1, 1, 24, 24);
  ctx.lineJoin = "round";
  ctx.lineCap = "square";
  ctx.lineWidth = 1.1;
  for (let i = 0; i < SEAL.length; i++) {
    const left = i < 2 ? 14 : 3;
    const top = i % 2 ? 14 : 3;
    for (const stroke of SEAL[i]) {
      ctx.beginPath();
      ctx.moveTo(left + stroke[0], top + stroke[1]);
      for (let j = 2; j < stroke.length; j += 2)
        ctx.lineTo(left + stroke[j], top + stroke[j + 1]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The sole live-source copy. Run in the requested post-render event before WebGL discards its backbuffer. */
export function copyScrollFrame(source: HTMLCanvasElement): ScrollFrame {
  const scale = Math.min(
    1400 / source.width,
    1000 / source.height,
    Math.max(1, 920 / source.width),
  );
  const pictureWidth = Math.max(1, Math.round(source.width * scale));
  const pictureHeight = Math.max(1, Math.round(source.height * scale));
  const margin = 36;
  const top = 87;
  const canvas = document.createElement("canvas");
  canvas.width = pictureWidth + margin * 2;
  canvas.height = pictureHeight + top + 81;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable.");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, margin, top, pictureWidth, pictureHeight);
  return { canvas, ctx, pictureWidth, pictureHeight, margin, top };
}

/** Add the page design after the game has yielded the render task. */
export function paintScrollMount(
  frame: ScrollFrame,
  note: ScrollInscription,
): void {
  const { canvas, ctx, margin, top, pictureWidth, pictureHeight } = frame;
  const right = margin + pictureWidth;
  const bottom = top + pictureHeight;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#eee0bf";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#665140";
  ctx.lineWidth = 1;
  ctx.strokeRect(13.5, 13.5, canvas.width - 27, canvas.height - 27);
  ctx.strokeStyle = "#a38b66";
  ctx.strokeRect(18.5, 18.5, canvas.width - 37, canvas.height - 37);
  ctx.strokeStyle = "#3d332c";
  ctx.strokeRect(margin - 3.5, top - 3.5, pictureWidth + 7, pictureHeight + 7);

  ctx.textBaseline = "middle";
  ctx.fillStyle = "#332a24";
  ctx.font = "22px Georgia, serif";
  ctx.fillText(
    note.sealed ? "The Final Impression" : "Emberwood",
    margin,
    43,
    pictureWidth,
  );
  ctx.fillStyle = "#624f3e";
  ctx.font = "13px Georgia, serif";
  ctx.fillText(`${note.weather}  ·  ${note.stage}`, margin, 67, pictureWidth);
  ctx.font = "13px monospace";
  ctx.fillText(
    `No. ${note.number}`,
    margin,
    bottom + 43,
    Math.max(1, pictureWidth - 75),
  );
  paintSeal(ctx, right - 51, bottom + 14, 51);
}
