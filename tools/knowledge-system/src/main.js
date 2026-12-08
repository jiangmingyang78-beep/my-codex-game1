// Boots the knowledge system: data, camera, frame loop and selection.
import knowledge from "../generated/knowledge.json";
import { bindCameraInput, createCamera, setFocus, stepCamera } from "./camera.js";
import { bindClock, bindKeys, bindSearch, overview } from "./controls.js";
import { h } from "./dom.js";
import { daysSinceJ2000 } from "./orbits.js";
import { renderPanel } from "./panel.js";
import { createReader } from "./reader.js";
import { drawScene, pick } from "./render.js";
import { buildSystem, updateSystem } from "./system.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const panel = document.getElementById("panel");
const tip = document.getElementById("tip");
const docs = new Map(knowledge.docs.map((d) => [d.id, d]));
const system = buildSystem(knowledge);
const cam = createCamera();
const state = { seconds: 0, days: daysSinceJ2000(Date.now()), speed: 20, paused: false, selected: null, hovered: null, matches: new Set(), links: [], query: "" };

function focusZoom(body) {
  const planet = body.parent ?? body;
  if (body.kind === "sun") return 0.55;
  if (planet.kind === "planet") return Math.min(9, Math.max(1.2, 330 / (planet.moons.at(-1)?.orbit ?? planet.radius * 4)));
  return body.kind === "commit" ? 3.2 : 2.4;
}

const app = {
  knowledge,
  state,
  doc: (id) => docs.get(id),
  body: (id) => system.byId.get(id),
  overview: () => overview(app),
  select(body) {
    state.selected = body;
    const d = body && docs.get(body.id);
    state.links = d ? [...new Set([...d.refs, ...d.refBy])] : [];
    if (body) setFocus(cam, body.kind === "sun" ? null : body.kind === "doc" || body.kind === "module" ? body.parent : body, focusZoom(body));
    else setFocus(cam, null, 0.55);
    renderPanel(panel, app, body);
    history.replaceState(null, "", body ? `#${encodeURIComponent(body.id)}` : location.pathname);
  },
  selectId(id) {
    const body = system.byId.get(id);
    if (body) app.select(body);
    else if (docs.has(id)) app.openDoc(id);
  },
  openDoc(id, term = state.query.split(/\s+/)[0]) {
    const body = system.byId.get(id);
    if (body !== state.selected) app.select(body ?? system.sun);
    reader.open(docs.get(id), term);
  },
  closeDoc: () => reader.close(),
  get readerOpen() {
    return reader.isOpen;
  },
  jump(k) {
    app.select(k === 0 ? system.sun : system.planets[k - 1]);
  },
};
const reader = createReader(document.getElementById("reader"), app);

let hits = [];
bindCameraInput(cam, canvas, (x, y) => {
  const body = pick(hits, x, y);
  if (body) app.select(body);
});
canvas.addEventListener("pointermove", (e) => {
  const body = pick(hits, e.offsetX, e.offsetY);
  state.hovered = body;
  canvas.style.cursor = body ? "pointer" : "grab";
  tip.hidden = !body;
  if (!body) return;
  const title = { sun: "Emberwood core", planet: body.cfg?.name && `${body.cfg.name} · ${body.cfg.domain}`, doc: body.item?.title, module: `src/${body.item?.name}`, commit: body.item?.subject, repo: body.id }[body.kind];
  tip.replaceChildren(h("strong", {}, title), body.kind === "commit" ? h("small", {}, body.item.date.slice(0, 10)) : null);
  tip.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 12}px)`;
});

document.getElementById("bodies").append(
  ...[system.sun, ...system.planets].map((b, k) =>
    h("button", { title: `${b.cfg.domain} (${k})`, onclick: () => app.jump(k), style: `--c:${b.cfg.color ?? "#ffc35a"}` }, h("i"), b.cfg.name ?? "Sun"),
  ),
);
bindSearch(app);
const clock = bindClock(app);
bindKeys(app);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cam.width = window.innerWidth;
  cam.height = window.innerHeight;
  const narrow = cam.width <= 900;
  cam.offsetX = narrow ? 0 : -panel.offsetWidth / 2;
  cam.offsetY = narrow ? -(panel.offsetHeight + 96) / 2 : 0;
  canvas.width = cam.width * dpr;
  canvas.height = cam.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  state.seconds += dt;
  if (!state.paused) state.days += dt * state.speed;
  updateSystem(system, state.days, state.seconds, (state.selected?.parent ?? state.selected)?.id);
  stepCamera(cam);
  hits = drawScene(ctx, cam, system, state);
  clock.tick();
  requestAnimationFrame(frame);
}

const route = () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id) app.selectId(id);
  else renderPanel(panel, app, null);
};
window.addEventListener("hashchange", route);
route();
requestAnimationFrame(frame);
window.__kb = { app, system, cam };
