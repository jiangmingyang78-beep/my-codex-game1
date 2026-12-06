import { catalogRows, groups } from "./ShowcaseCatalog";

const atmoColors = [0x586789, 0xf1bd96, 0xfff4dc, 0xbf7773, 0x586789];
function mixColor(a: number, b: number, t: number) {
  let rgb = 0;
  for (let shift = 0; shift <= 16; shift += 8) {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    rgb |= Math.round(x + (y - x) * t) << shift;
  }
  return rgb;
}

export function atmosphere(
  day: number,
  climate: string,
  raid: boolean,
  flash: number,
) {
  const p = (((day % 1) + 1) % 1) * 4;
  const i = Math.floor(p);
  const f = p - i;
  let color = mixColor(atmoColors[i], atmoColors[i + 1], f * f * (3 - 2 * f));
  if (/snow|frost|winter|cold/i.test(climate))
    color = mixColor(color, 0x8cc5d1, 0.28);
  if (/heat|summer|hot/i.test(climate)) color = mixColor(color, 0xf6bc72, 0.24);
  if (/storm|thunder/i.test(climate)) color = mixColor(color, 0x596786, 0.45);
  if (raid)
    color = mixColor(color, 0xac4244, 0.42 * Math.max(0, 1 - Math.abs(p - 3)));
  return mixColor(color, 0xffffff, Math.max(0, Math.min(1, flash)));
}

export async function auditShowcase(
  active: () => boolean,
  report: (message: string) => void,
) {
  let ok = 0;
  let total = 0;
  let mythOk = 0;
  let mythTotal = 0;
  const bad: string[] = [];
  for (let group = 0; group < groups.length; group++) {
    const myth = groups[group] === "Mythology";
    for (const row of catalogRows(group)) {
      if (!active()) return;
      if (myth) mythTotal++;
      try {
        const pair = row.frame(0);
        if (
          !pair.image.width ||
          pair.image.width !== pair._n.width ||
          pair.image.height !== pair._n.height
        )
          throw new Error("Mismatched frame sizes");
        const bytes = pair.image
          .getContext("2d")!
          .getImageData(0, 0, pair.image.width, pair.image.height).data;
        const normal = pair._n
          .getContext("2d")!
          .getImageData(0, 0, pair._n.width, pair._n.height).data;
        let visible = false;
        for (let k = 3; k < bytes.length; k += 4) {
          if (bytes[k] !== normal[k]) throw new Error("Mismatched alpha");
          if (bytes[k]) visible = true;
        }
        if (!visible) throw new Error("Frame has no visible pixels");
        ok++;
        if (myth) mythOk++;
      } catch {
        bad.push(row.label);
      }
      total++;
      if (total % 12 === 0) {
        report(`Checking ${total}`);
        await new Promise(requestAnimationFrame);
      }
    }
  }
  if (active())
    report(
      `First-frame diffuse and normal pairs ${ok}/${total}, missing ${bad.length}${bad.length ? ` ${bad.join(", ")}` : ""} · Mythology ${mythOk}/${mythTotal}`,
    );
}

export function createShowcaseEnvironment(
  button: (label: string, action: () => void) => HTMLButtonElement,
) {
  const d = {
    enabled: false,
    speed: 1,
    day: 0.5,
    rain: false,
    cold: false,
    sanity: 100,
    fire: true,
    storm: false,
  };

  function toggle(title: string, key: "fire" | "rain" | "storm" | "cold") {
    const control = button(title, () => {
      d.enabled = true;
      d[key] = !d[key];
      control.setAttribute("aria-pressed", String(d[key]));
    });
    control.setAttribute("aria-pressed", String(d[key]));
  }

  button("Day cycle ×60", () => {
    d.enabled = true;
    d.speed = d.speed === 60 ? 1 : 60;
  });
  toggle("Campfire", "fire");
  toggle("Rain", "rain");
  toggle("Thunderstorm", "storm");
  toggle("Cold", "cold");
  button("Sanity 100/59/29/14", () => {
    d.enabled = true;
    d.sanity = ({ 100: 59, 59: 29, 29: 14, 14: 100 } as Record<number, number>)[
      d.sanity
    ];
  });
  return d;
}
