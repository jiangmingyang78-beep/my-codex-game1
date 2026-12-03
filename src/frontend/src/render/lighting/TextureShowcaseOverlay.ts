import { atmosphere } from "./AtmosphereColorCurve";
import { LightingAndAtmosphereSystem } from "./LightingAndAtmosphereSystem";
import { catalogRows, groups } from "./ShowcaseCatalog";
import { SurvivalPostFX } from "./SurvivalPostFX";
export function openShowcase(onClose: () => void) {
  const dialog = document.createElement("dialog");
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
  let timer = 0;
  let closed = false;
  let lights: LightingAndAtmosphereSystem | undefined;

  function close() {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    lights?.destroy();
    dialog.close();
    dialog.remove();
    onClose();
  }

  dialog.setAttribute("aria-label", "Texture and Lighting Showcase");
  dialog.style.cssText =
    "width:min(950px,92vw);max-height:85vh;overflow:auto;background:#252938;color:#f4ebcb;border:1px solid #777f93;padding:16px;color-scheme:dark;";
  dialog.innerHTML =
    '<h2>Texture and Lighting Showcase</h2><nav></nav><p role="status"></p><div style="overflow-x:auto"><canvas style="width:100%;image-rendering:pixelated"></canvas></div>';
  document.body.append(dialog);
  dialog.showModal();
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "F9") return;
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  });
  const nav = dialog.querySelector("nav")!;
  const status = dialog.querySelector("p")!;
  const view = dialog.querySelector("canvas")!;
  function select(options: string[]) {
    const s = document.createElement("select");
    for (const label of options) s.add(new Option(label));
    nav.append(s);
    return s;
  }
  const category = select(groups);
  const mode = select(["Diffuse", "Normals", "Point light"]);
  function button(title: string, click: () => void) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = click;
    nav.append(b);
    return b;
  }
  const sheet = document.createElement("canvas");
  const normal = document.createElement("canvas");
  for (const c of [view, sheet, normal]) {
    c.width = 600;
    c.height = 288;
  }
  const v = view.getContext("2d")!;
  const c = sheet.getContext("2d")!;
  const n = normal.getContext("2d")!;
  const lamp = {
    id: "pointer",
    x: 300,
    y: 100,
    radius: 165,
    color: [255, 216, 164],
  };
  const lamps = [lamp];
  const empty: typeof lamps = [];
  const fx = new SurvivalPostFX();
  view.setAttribute("aria-label", "Texture and point light preview");
  category.setAttribute("aria-label", "Asset category");
  mode.setAttribute("aria-label", "Display mode");
  view.onpointermove = (e) => {
    const r = view.getBoundingClientRect();
    lamp.x = ((e.clientX - r.left) * 600) / r.width;
    lamp.y = ((e.clientY - r.top) * 288) / r.height;
  };
  let page = 0;
  let rows = catalogRows(0);
  let tick = 0;
  let previous = performance.now();
  let generation = 0;
  let audit = "";
  const cache = new Map<string, ReturnType<(typeof rows)[number]["frame"]>>();
  let variant = 0;
  function reset() {
    rows = catalogRows(category.selectedIndex, variant);
    page = 0;
    cache.clear();
    audit = "";
    generation++;
  }
  category.onchange = reset;
  const variation = button("Terrain variant 1/4", () => {
    variant = (variant + 1) % 4;
    category.selectedIndex = 1;
    reset();
    variation.textContent = `Terrain variant ${variant + 1}/4`;
  });
  button("Previous page", () => {
    page = Math.max(0, page - 1);
    cache.clear();
  });
  button("Next page", () => {
    page = Math.min(Math.ceil(rows.length / 18) - 1, page + 1);
    cache.clear();
  });
  button("Day cycle ×60", () => {
    d.enabled = true;
    d.speed = d.speed === 60 ? 1 : 60;
  });
  button("Campfire", () => {
    d.enabled = true;
    d.fire = !d.fire;
  });
  button("Rain", () => {
    d.enabled = true;
    d.rain = !d.rain;
  });
  button("Thunderstorm", () => {
    d.enabled = true;
    d.storm = !d.storm;
  });
  button("Cold", () => {
    d.enabled = true;
    d.cold = !d.cold;
  });
  button("Sanity 100/59/29/14", () => {
    d.enabled = true;
    d.sanity = ({ 100: 59, 59: 29, 29: 14, 14: 100 } as Record<number, number>)[
      d.sanity
    ];
  });
  button("Check all", async () => {
    const current = ++generation;
    let ok = 0;
    let total = 0;
    const bad: string[] = [];
    for (let group = 0; group < groups.length; group++)
      for (const row of catalogRows(group)) {
        if (current !== generation || closed) return;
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
            .getImageData(0, 0, pair.image.width, pair.image.height).data;
          let visible = false;
          for (let k = 3; k < bytes.length; k += 4) {
            if (bytes[k] !== normal[k]) throw new Error("Mismatched alpha");
            if (bytes[k]) visible = true;
          }
          if (!visible) throw new Error("Frame has no visible pixels");
          ok++;
        } catch {
          bad.push(row.label);
        }
        total++;
        if (total % 12 === 0) {
          audit = `Checking ${total}`;
          await new Promise(requestAnimationFrame);
        }
      }
    audit = `First-frame diffuse and normal pairs ${ok}/${total}, missing ${bad.length}${bad.length ? ` ${bad.join(", ")}` : ""}`;
  });
  button("Close", close);
  function draw() {
    const now = performance.now();
    const dt = Math.min(0.5, (now - previous) / 1000);
    previous = now;
    tick++;
    if (d.enabled) d.day = (d.day + (dt * d.speed) / 120) % 1;
    c.fillStyle = "#414753";
    c.fillRect(0, 0, 600, 288);
    n.fillStyle = "#8080ff";
    n.fillRect(0, 0, 600, 288);
    c.imageSmoothingEnabled = n.imageSmoothingEnabled = false;
    for (let i = 0; i < 18 && page * 18 + i < rows.length; i++) {
      const row = rows[page * 18 + i];
      const x = (i % 6) * 100;
      const y = Math.floor(i / 6) * 96;
      const phase = tick % 24;
      const key = `${i}/${phase}`;
      try {
        let p = cache.get(key);
        if (!p) {
          p = row.frame(phase);
          cache.set(key, p);
        }
        c.drawImage(p.image, x + 18, y + 4, 64, 64);
        n.drawImage(p._n, x + 18, y + 4, 64, 64);
      } catch {
        c.fillStyle = "#ea9276";
        c.fillText("Missing", x, y + 36);
      }
    }
    const color = atmosphere(
      d.enabled ? d.day : 0.45,
      d.storm ? "storm" : d.cold ? "cold" : "",
      false,
      d.storm ? Math.max(0, 1 - ((now / 1000) % 4) * 7) : 0,
    );
    v.drawImage(mode.selectedIndex === 1 ? normal : sheet, 0, 0);
    if (mode.selectedIndex === 2) {
      lights ??= new LightingAndAtmosphereSystem(sheet, normal);
      lights.render(v, color, d.fire ? lamps : empty, 0, 0, now / 1000);
    }
    if (d.enabled && mode.selectedIndex !== 1)
      fx.draw(v, now / 1000, d.rain, +d.cold, d.sanity, false);
    v.fillStyle = "#fff4dc";
    v.font = "10px sans-serif";
    for (let i = 0; i < 18 && page * 18 + i < rows.length; i++)
      v.fillText(
        rows[page * 18 + i].label,
        (i % 6) * 100 + 2,
        Math.floor(i / 6) * 96 + 83,
        96,
      );
    const update = [
      `${page + 1}/${Math.ceil(rows.length / 18)}`,
      mode.selectedIndex === 2
        ? lights?.ready
          ? "Phaser Light2D"
          : "WebGL unavailable · diffuse fallback"
        : "",
      d.enabled ? `Sanity ${d.sanity} · ${d.speed}×` : "",
      audit,
    ]
      .filter(Boolean)
      .join(" · ");
    if (status.textContent !== update) status.textContent = update;
  }
  timer = window.setInterval(draw, 150);
  draw();
  return { close };
}
