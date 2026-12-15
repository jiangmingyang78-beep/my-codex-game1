import { bindCameraInput } from "./camera.js";
import { h } from "./dom.js";

function tooltipTitle(body) {
  return {
    sun: "Emberwood core",
    planet: body.cfg?.name && `${body.cfg.name} · ${body.cfg.domain}`,
    doc: body.item?.title,
    module: `src/${body.item?.name}`,
    commit: body.item?.subject,
    repo: body.id,
  }[body.kind];
}

export function bindUi({ elements, app, cam, system, pick, getHits, setHits, state }) {
  const clearHover = () => {
    setHits([]);
    state.hovered = null;
    elements.tip.hidden = true;
    elements.canvas.style.cursor = "grab";
  };

  elements.recenter.onclick = () => app.showGalaxy();
  elements.exitSolar.onclick = () => app.showGalaxy();
  elements.galacticCore.onclick = () => app.showGalaxy(true);
  elements.homeStar.onclick = elements.enterSolar.onclick = () => app.select(null);

  bindCameraInput(cam, elements.canvas, (x, y) => {
    const body = pick(getHits(), x, y);
    if (body?.id === "black-hole") app.showGalaxy(true);
    else if (body?.id === "solar") app.select(null);
    else if (body) app.select(body);
  });

  elements.canvas.addEventListener("pointermove", (event) => {
    const body = pick(getHits(), event.offsetX, event.offsetY);
    state.hovered = body;
    elements.canvas.style.cursor = body ? "pointer" : "grab";
    elements.tip.hidden = !body || app.isGalaxy();
    if (elements.tip.hidden) return;
    elements.tip.replaceChildren(h("strong", {}, tooltipTitle(body)));
    if (body.kind === "commit") elements.tip.append(h("small", {}, body.item.date.slice(0, 10)));
    elements.tip.style.transform = `translate(${event.clientX + 14}px, ${event.clientY + 12}px)`;
  });

  elements.bodies.replaceChildren(
    ...[system.sun, ...system.planets].map((body, k) =>
      h("button", { title: `${body.cfg.domain} (${k})`, onclick: () => app.jump(k), style: `--c:${body.cfg.color ?? "#ffc35a"}` }, h("i"), body.cfg.name ?? "Sun"),
    ),
  );

  return { clearHover };
}
