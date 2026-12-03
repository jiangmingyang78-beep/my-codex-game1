export type ShowcaseSample = {
  label: string;
  frames?: number;
  frame: (f: number) => { image: HTMLCanvasElement; _n: HTMLCanvasElement };
};

export const showcasePageSize = 18;
const maxFrames = 24;

export function createShowcaseFrames(
  sheet: HTMLCanvasElement,
  normals: HTMLCanvasElement,
) {
  const diffuse = sheet.getContext("2d")!;
  const normal = normals.getContext("2d")!;
  const phaseBySlot = new Int8Array(showcasePageSize);
  const cached = new Map<number, ReturnType<ShowcaseSample["frame"]> | null>();
  let lastRows: readonly ShowcaseSample[] | undefined;
  let lastPage = -1;

  return function paint(
    rows: readonly ShowcaseSample[],
    page: number,
    tick: number,
  ) {
    const start = page * showcasePageSize;
    const count = Math.min(showcasePageSize, rows.length - start);
    let changed = rows !== lastRows || page !== lastPage;
    if (changed) {
      cached.clear();
      lastRows = rows;
      lastPage = page;
    }
    for (let slot = 0; slot < count; slot++) {
      const phase = tick % (rows[start + slot].frames ?? maxFrames);
      if (phase !== phaseBySlot[slot]) changed = true;
      phaseBySlot[slot] = phase;
    }
    if (!changed) return false;

    diffuse.fillStyle = "#414753";
    diffuse.fillRect(0, 0, sheet.width, sheet.height);
    normal.fillStyle = "#8080ff";
    normal.fillRect(0, 0, normals.width, normals.height);
    diffuse.imageSmoothingEnabled = normal.imageSmoothingEnabled = false;
    for (let slot = 0; slot < count; slot++) {
      const phase = phaseBySlot[slot];
      const key = slot * maxFrames + phase;
      let pair = cached.get(key);
      if (pair === undefined) {
        try {
          pair = rows[start + slot].frame(phase);
        } catch {
          pair = null;
        }
        cached.set(key, pair);
      }
      const x = (slot % 6) * 100;
      const y = Math.floor(slot / 6) * 96;
      if (pair) {
        diffuse.drawImage(pair.image, x + 18, y + 4, 64, 64);
        normal.drawImage(pair._n, x + 18, y + 4, 64, 64);
      } else {
        diffuse.fillStyle = "#ea9276";
        diffuse.fillText("Missing", x, y + 36);
      }
    }
    return true;
  };
}
