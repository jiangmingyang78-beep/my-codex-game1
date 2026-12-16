import { formatHash } from "./router.js";
import { setFocus, createCamera } from "./camera.js";

function focusZoom(body) {
  const planet = body.parent ?? body;
  if (body.kind === "sun") return 0.55;
  if (planet.kind === "planet") return Math.min(9, Math.max(1.2, 330 / (planet.moons.at(-1)?.orbit ?? planet.radius * 4)));
  return body.kind === "commit" ? 3.2 : 2.4;
}

export function createAppController({ knowledge, index, state, system, cam, elements, history, overview, renderPanel, resize, clearHover }) {
  // The initial camera and hidden galaxy overlay both start in solar mode.
  let mode = "solar";
  let reader = null;

  const app = {
    knowledge,
    searchIndex: index.searchIndex,
    state,
    doc: (id) => index.doc(id),
    body: (id) => system.byId.get(id),
    overview: () => overview(app),
    showGalaxy(core = false) {
      const entering = mode !== "galaxy";
      mode = "galaxy";
      elements.galaxy.hidden = false;
      elements.body.classList.add("galaxy-view");
      clearHover();
      state.selected = null;
      state.links = [];
      setFocus(cam, null, core ? 3.4 : 1);
      if (!core || entering) {
        cam.goal.yaw = -0.5;
        cam.goal.pitch = 0.74;
      }
      if (entering) Object.assign(cam, cam.goal);
      history.replaceState(null, "", formatHash({ kind: "galaxy", core }));
    },
    back() {
      if (mode === "galaxy" || !state.selected) app.showGalaxy();
      else app.select(null);
    },
    select(body) {
      if (mode === "galaxy") {
        mode = "solar";
        elements.galaxy.hidden = true;
        elements.body.classList.remove("galaxy-view");
        Object.assign(cam, createCamera());
        resize();
      }
      clearHover();
      state.selected = body;
      const doc = body && index.doc(body.id);
      state.links = doc ? [...new Set([...doc.refs, ...doc.refBy])] : [];
      if (body) setFocus(cam, body.kind === "sun" ? null : body.kind === "doc" || body.kind === "module" ? body.parent : body, focusZoom(body));
      else setFocus(cam, null, 0.55);
      renderPanel(body);
      history.replaceState(null, "", formatHash(body ? { kind: "target", id: body.id } : { kind: "solar" }));
    },
    selectId(id) {
      const body = system.byId.get(id);
      if (body) app.select(body);
      else if (index.doc(id)) app.openDoc(id);
    },
    openDoc(id, term = state.query.split(/\s+/)[0]) {
      const body = system.byId.get(id);
      if (body !== state.selected) app.select(body ?? system.sun);
      reader?.open(index.doc(id), term);
    },
    closeDoc() {
      reader?.close();
    },
    get readerOpen() {
      return reader?.isOpen ?? false;
    },
    jump(k) {
      app.select(k === 0 ? system.sun : system.planets[k - 1]);
    },
    applyRoute(route) {
      if (route.kind === "solar") app.select(null);
      else if (route.kind === "target" && (system.byId.has(route.id) || index.doc(route.id))) app.selectId(route.id);
      else app.showGalaxy(route.kind === "galaxy" && route.core);
    },
    isGalaxy() {
      return mode === "galaxy";
    },
  };

  return {
    app,
    setReader(nextReader) {
      reader = nextReader;
    },
  };
}
