// Composes the knowledge system: data, navigation, DOM bindings and frame loop.
import knowledge from "../generated/knowledge.json";
import { createAppController } from "./appController.js";
import { createCamera, stepCamera } from "./camera.js";
import { bindClock, bindKeys, bindSearch, overview } from "./controls.js";
import { createFrameLoop } from "./frameLoop.js";
import { createGalaxyView } from "./galaxy.js";
import { createKnowledgeIndex } from "./knowledgeIndex.js";
import { renderPanel } from "./panel.js";
import { createReader } from "./reader.js";
import { background, drawScene, pick } from "./render.js";
import { createRuntimeState } from "./runtimeState.js";
import { parseHash } from "./router.js";
import { buildSystem, updateSystem } from "./system.js";
import { bindUi } from "./uiBindings.js";

const elements = {
  body: document.body,
  canvas: document.getElementById("sky"),
  galaxy: document.getElementById("galaxy"),
  panel: document.getElementById("panel"),
  tip: document.getElementById("tip"),
  reader: document.getElementById("reader"),
  recenter: document.getElementById("recenter"),
  exitSolar: document.getElementById("exit-solar"),
  galacticCore: document.getElementById("galactic-core"),
  homeStar: document.getElementById("home-star"),
  enterSolar: document.getElementById("enter-solar"),
  bodies: document.getElementById("bodies"),
};
const ctx = elements.canvas.getContext("2d");
const index = createKnowledgeIndex(knowledge);
const state = createRuntimeState();
const system = buildSystem(knowledge);
const cam = createCamera();
let hits = [];

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cam.width = window.innerWidth;
  cam.height = window.innerHeight;
  const narrow = cam.width <= 900;
  cam.offsetX = narrow ? 0 : -elements.panel.offsetWidth / 2;
  cam.offsetY = narrow ? -(elements.panel.offsetHeight + 96) / 2 : 0;
  elements.canvas.width = cam.width * dpr;
  elements.canvas.height = cam.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const { app, setReader } = createAppController({
  knowledge,
  index,
  state,
  system,
  cam,
  elements,
  history: window.history,
  overview,
  renderPanel: (body) => renderPanel(elements.panel, panelActions, body),
  resize,
  clearHover: () => ui.clearHover(),
});
const { doc, openDoc, closeDoc, body, selectId, select, searchIndex } = app;
const panelActions = { knowledge, doc, selectId, openDoc, overview: app.overview };
setReader(createReader(elements.reader, { knowledge, doc, body, openDoc, closeDoc }));

const ui = bindUi({
  elements,
  app,
  cam,
  system,
  pick,
  getHits: () => hits,
  setHits: (next) => (hits = next),
  state,
});

bindSearch({ state, searchIndex, openDoc, selectId });
const clock = bindClock({ state, select });
bindKeys(app);
window.addEventListener("resize", resize);
resize();

const loop = createFrameLoop({
  ctx,
  cam,
  system,
  state,
  isGalaxy: app.isGalaxy,
  stepCamera,
  updateSystem,
  background,
  drawScene,
  createGalaxyView,
  clock,
  requestFrame: (callback) => window.requestAnimationFrame(callback),
  cancelFrame: (id) => window.cancelAnimationFrame(id),
  now: () => performance.now(),
  onHits: (next) => (hits = next),
});

const route = () => app.applyRoute(parseHash(window.location.hash));
window.addEventListener("hashchange", route);
route();
window.__kb = { app, system, cam };
loop.start();
