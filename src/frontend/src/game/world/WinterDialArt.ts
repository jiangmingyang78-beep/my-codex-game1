type DialClock = { cycle: number; duskStart: number; nightStart: number };
type DialFace = DialClock & {
  width: number;
  height: number;
  raster: HTMLCanvasElement;
};
const dialFaces = new WeakMap<HTMLCanvasElement, DialFace>();
const dialAngle = (sec: number, cycle: number) =>
  (sec / cycle) * Math.PI * 2 - Math.PI / 2;

function dialFace(canvas: HTMLCanvasElement, clock: DialClock): DialFace {
  const saved = dialFaces.get(canvas);
  if (
    saved?.width === canvas.width &&
    saved.height === canvas.height &&
    saved.cycle === clock.cycle &&
    saved.duskStart === clock.duskStart &&
    saved.nightStart === clock.nightStart
  )
    return saved;

  const r = canvas.width / 2;
  let start = 0;
  const sectors = [
    [clock.duskStart, "#e5cc89"],
    [clock.nightStart, "#cc8475"],
    [clock.cycle, "#62729b"],
  ] as const;
  const raster = canvas.ownerDocument.createElement("canvas");
  raster.width = canvas.width;
  raster.height = canvas.height;
  const g = raster.getContext("2d")!;
  for (const [end, color] of sectors) {
    const path = new Path2D();
    path.moveTo(r, r);
    path.arc(
      r,
      r,
      r - 1,
      dialAngle(start, clock.cycle),
      dialAngle(end, clock.cycle),
    );
    path.closePath();
    g.fillStyle = color;
    g.fill(path);
    start = end;
  }
  const face = { ...clock, width: canvas.width, height: canvas.height, raster };
  dialFaces.set(canvas, face);
  return face;
}

/** Survival HUD dial: one rasterized dial face and a continuously animated hand. */
export function drawWinterDial(
  canvas: HTMLCanvasElement,
  clock: DialClock,
  time: number,
) {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(dialFace(canvas, clock).raster, 0, 0);
  const r = canvas.width / 2;
  const angle = dialAngle(time, clock.cycle);
  g.beginPath();
  g.moveTo(r, r);
  g.lineTo(r + (r - 2) * Math.cos(angle), r + (r - 2) * Math.sin(angle));
  g.strokeStyle = "#171b26";
  g.lineWidth = 2;
  g.stroke();
}
