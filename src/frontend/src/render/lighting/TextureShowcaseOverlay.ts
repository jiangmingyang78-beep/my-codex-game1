import { atmosphere } from "./AtmosphereColorCurve";
import { LightingAndAtmosphereSystem } from "./LightingAndAtmosphereSystem";
import { auditShowcase } from "./ShowcaseAudit";
import { catalogRows, groups } from "./ShowcaseCatalog";
import { createShowcaseEnvironment } from "./ShowcaseEnvironment";
import { createShowcaseFrames, showcasePageSize } from "./ShowcaseFrames";
import { SurvivalPostFX } from "./SurvivalPostFX";
export function openShowcase(
  onClose: () => void,
  reducedMotion: () => boolean,
) {
  const dialog = document.createElement("dialog");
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
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Filter assets";
  search.setAttribute("aria-label", "Filter asset names");
  nav.append(search);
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
  const paint = createShowcaseFrames(sheet, normal);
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
  let sourceRows = catalogRows(0);
  let rows = sourceRows;
  let tick = 0;
  let previous = performance.now();
  let generation = 0;
  let audit = "";
  let waitingUpload = true;
  let variant = 0;
  function updatePager() {
    previousPage.disabled = page === 0;
    nextPage.disabled = (page + 1) * showcasePageSize >= rows.length;
  }
  function filterRows() {
    const needle = search.value.trim().toLowerCase();
    rows = needle
      ? sourceRows.filter((row) => row.label.toLowerCase().includes(needle))
      : sourceRows;
    page = 0;
    audit = "";
    generation++;
    updatePager();
  }
  function reset() {
    sourceRows = catalogRows(category.selectedIndex, variant);
    filterRows();
  }
  category.onchange = reset;
  search.oninput = filterRows;
  const variation = button("Terrain variant 1/4", () => {
    variant = (variant + 1) % 4;
    category.selectedIndex = 1;
    reset();
    variation.textContent = `Terrain variant ${variant + 1}/4`;
  });
  function movePage(delta: number) {
    const focus = document.activeElement;
    page += delta;
    updatePager();
    if (focus === previousPage && previousPage.disabled) nextPage.focus();
    if (focus === nextPage && nextPage.disabled) previousPage.focus();
  }
  const previousPage = button("Previous page", () => movePage(-1));
  const nextPage = button("Next page", () => movePage(1));
  updatePager();
  const d = createShowcaseEnvironment(button);
  button("Check all", async () => {
    const current = ++generation;
    await auditShowcase(
      () => current === generation && !closed,
      (message) => {
        audit = message;
      },
    );
  });
  button("Close", close);
  function draw() {
    const now = performance.now();
    const dt = Math.min(0.5, (now - previous) / 1000);
    previous = now;
    tick++;
    const reduced = reducedMotion();
    if (d.enabled && !reduced) d.day = (d.day + (dt * d.speed) / 120) % 1;
    if (paint(rows, page, reduced ? 0 : tick)) waitingUpload = true;
    const color = atmosphere(
      d.enabled ? d.day : 0.45,
      d.storm ? "storm" : d.cold ? "cold" : "",
      false,
      d.storm && !reduced ? Math.max(0, 1 - ((now / 1000) % 4) * 7) : 0,
    );
    v.drawImage(mode.selectedIndex === 1 ? normal : sheet, 0, 0);
    if (mode.selectedIndex === 2) {
      lights ??= new LightingAndAtmosphereSystem(sheet, normal);
      if (
        lights.render(
          v,
          color,
          d.fire ? lamps : empty,
          0,
          0,
          now / 1000,
          reduced,
          1,
          waitingUpload,
        )
      )
        waitingUpload = false;
    }
    if (d.enabled && mode.selectedIndex !== 1)
      fx.draw(v, reduced ? 0 : now / 1000, d.rain, +d.cold, d.sanity, reduced);
    v.fillStyle = "#fff4dc";
    v.font = "10px sans-serif";
    for (
      let i = 0;
      i < showcasePageSize && page * showcasePageSize + i < rows.length;
      i++
    )
      v.fillText(
        rows[page * showcasePageSize + i].label,
        (i % 6) * 100 + 2,
        Math.floor(i / 6) * 96 + 83,
        96,
      );
    const update = [
      rows.length
        ? `${page + 1}/${Math.ceil(rows.length / showcasePageSize)}`
        : "No assets match this filter.",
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
  document.body.append(dialog);
  dialog.showModal();
  category.focus();
  timer = window.setInterval(draw, 150);
  draw();
  return { close };
}
