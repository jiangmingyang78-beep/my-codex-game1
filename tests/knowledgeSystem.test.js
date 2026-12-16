import assert from "node:assert/strict";
import test from "node:test";
import { createAppController } from "../tools/knowledge-system/src/appController.js";
import { bindCameraInput, createCamera, project, setFocus } from "../tools/knowledge-system/src/camera.js";
import { createFrameLoop } from "../tools/knowledge-system/src/frameLoop.js";
import { createKnowledgeIndex } from "../tools/knowledge-system/src/knowledgeIndex.js";
import { createRuntimeState } from "../tools/knowledge-system/src/runtimeState.js";
import { formatHash, parseHash } from "../tools/knowledge-system/src/router.js";
import { armAngle, HOME_RADIUS } from "../tools/knowledge-system/src/galacticDisk.js";
import { galaxyFrame } from "../tools/knowledge-system/src/galaxy.js";
import { renderMarkdown, resolvePath } from "../tools/knowledge-system/src/markdown.js";
import { compressRadius, heliocentric, periodDays, solveKepler } from "../tools/knowledge-system/src/orbits.js";
import { search } from "../tools/knowledge-system/src/search.js";

const earth = { a: 1.00000261, e: 0.01671123, i: 0, L: 100.46457166, peri: 102.93768193, node: 0 };

test("router preserves knowledge-system deep links and safely falls back", () => {
  assert.deepEqual(parseHash(""), { kind: "galaxy", core: false });
  assert.deepEqual(parseHash("#black-hole"), { kind: "galaxy", core: true });
  assert.deepEqual(parseHash("#docs%2FHANDOFF.md"), { kind: "target", id: "docs/HANDOFF.md" });
  assert.deepEqual(parseHash("#%E0%A4%A"), { kind: "galaxy", core: false });
  assert.equal(formatHash({ kind: "target", id: "docs/HANDOFF.md" }), "#docs%2FHANDOFF.md");
  assert.equal(formatHash({ kind: "solar" }), "#solar");
});

test("runtime state and knowledge index own fresh mutable values", () => {
  const first = createRuntimeState(0);
  const second = createRuntimeState(0);
  first.matches.add("doc");
  assert.equal(second.matches.size, 0);
  assert.equal(first.days, second.days);
  assert.equal(second.speed, 20);
  assert.equal(second.paused, false);
  assert.notEqual(first.links, second.links);
  const knowledge = { docs: [{ id: "docs/A.md", title: "A", path: "docs/A.md", headings: [], text: "alpha" }], modules: [], commits: [], comets: [] };
  const index = createKnowledgeIndex(knowledge);
  assert.equal(index.doc("docs/A.md").title, "A");
  assert.equal(index.searchIndex[0].id, "docs/A.md");
});

test("frame loop caps elapsed time and keeps galaxy outside solar updates", () => {
  const state = createRuntimeState(0);
  const beforeDays = state.days;
  const calls = [];
  let galaxy = true;
  const queue = new Map();
  let id = 0;
  function advance(time) {
    assert.equal(queue.size, 1);
    const [[key, callback]] = queue;
    queue.delete(key);
    callback(time);
  }
  const loop = createFrameLoop({
    ctx: {}, cam: {}, system: {}, state,
    isGalaxy: () => galaxy,
    stepCamera: () => calls.push("camera"),
    updateSystem: () => calls.push("system"),
    background: () => calls.push("background"),
    drawScene: () => { calls.push("solar"); return []; },
    createGalaxyView: () => { calls.push("create-galaxy"); return () => { calls.push("galaxy"); return []; }; },
    clock: { tick: () => calls.push("clock") },
    requestFrame: (callback) => { queue.set(id, callback); return id++; },
    cancelFrame: (key) => queue.delete(key),
    now: () => 0,
    onHits: () => calls.push("hits"),
  });
  loop.start();
  loop.start();
  loop.stop();
  assert.equal(queue.size, 0);
  loop.start();
  advance(1000);
  assert.equal(state.seconds, 0.1);
  assert.equal(state.days, beforeDays);
  assert.deepEqual(calls, ["camera", "background", "create-galaxy", "galaxy", "hits"]);
  galaxy = false;
  advance(1100);
  assert.equal(state.seconds, 0.2);
  assert.equal(state.days, beforeDays + 2);
  assert.deepEqual(calls.slice(-6), ["system", "camera", "background", "solar", "hits", "clock"]);
  state.paused = true;
  advance(1200);
  assert.equal(state.days, beforeDays + 2);
  galaxy = true;
  advance(1300);
  assert.deepEqual(calls.slice(-4), ["camera", "background", "galaxy", "hits"]);
  loop.stop();
  assert.equal(queue.size, 0);
});

test("galaxy landmarks stay aligned with the rendered disc through rotation, zoom and pan", () => {
  assert.ok(HOME_RADIUS > 0.75 && HOME_RADIUS < 1);
  const x = HOME_RADIUS * Math.cos(armAngle(HOME_RADIUS));
  const y = HOME_RADIUS * Math.sin(armAngle(HOME_RADIUS));
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    for (const [yaw, pitch, zoom] of [[-0.5, 0.74, 1], [2, 0.35, 2.6], [-4, 1.5, 0.5]]) {
      const cam = { ...createCamera(), width, height, yaw, pitch, zoom };
      const { center, home, matrix } = galaxyFrame(cam);
      const [a, b, c, d, e, f] = matrix;
      assert.deepEqual(center, { x: width / 2, y: height / 2 });
      assert.equal(home.x, e + a * x + c * y);
      assert.equal(home.y, f + b * x + d * y);
      const moved = galaxyFrame({ ...cam, panX: 123, panY: -67 });
      for (const [start, end] of [[center, moved.center], [home, moved.home]]) {
        assert.ok(Math.abs(end.x - start.x - 123) < 1e-9);
        assert.ok(Math.abs(end.y - start.y + 67) < 1e-9);
      }
    }
  }
});

test("middle drag translates every depth in screen pixels without orbiting or picking", () => {
  const cam = Object.assign(createCamera(), { width: 1440, height: 900, offsetX: -185, zoom: 5 });
  const planet = { pos: cam.target };
  setFocus(cam, planet, 5);
  const goal = { ...cam.goal };
  const canvas = new EventTarget();
  canvas.setPointerCapture = () => {};
  let taps = 0;
  bindCameraInput(cam, canvas, () => taps++);
  const send = (type, button, buttons, clientX, clientY) =>
    canvas.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, button, buttons, clientX, clientY }));
  const points = [planet.pos, { x: 45, y: 30, z: -120 }];
  const before = points.map((p) => project(cam, p));
  assert.equal(send("pointerdown", 1, 4, 200, 200), false);
  send("pointermove", -1, 4, 270, 170);
  send("pointercancel", -1, 0, 270, 170);
  send("pointermove", -1, 4, 300, 200);
  send("pointerdown", 1, 4, 300, 200);
  send("pointerup", 1, 0, 300, 200);
  assert.equal(taps, 0);
  assert.equal(cam.follow, planet);
  assert.deepEqual(cam.goal, goal);
  points.forEach((p, i) => {
    const { x, y, depth, s } = before[i];
    assert.deepEqual(project(cam, p), { x: x + 70, y: y - 30, depth, s });
  });
  send("pointerdown", 0, 1, 200, 200);
  send("pointermove", -1, 1, 280, 240);
  send("pointerup", 0, 0, 280, 240);
  assert.notEqual(cam.goal.yaw, goal.yaw);
  assert.equal(project(cam, planet.pos).x, before[0].x + 70);
  setFocus(cam, null, 0.55);
  assert.deepEqual(project(cam, planet.pos), before[0]);
});

test("controller owns mode transitions without requiring a browser DOM", () => {
  const sun = { kind: "sun", id: "sun", pos: { x: 0, y: 0, z: 0 } };
  const system = { sun, planets: [], byId: new Map([[sun.id, sun]]) };
  const knowledge = { docs: [], modules: [], commits: [], comets: [] };
  const index = createKnowledgeIndex(knowledge);
  const cam = createCamera();
  const state = createRuntimeState(0);
  const hashes = [];
  const elements = { galaxy: { hidden: true }, body: { classList: { add() {}, remove() {} } } };
  const { app } = createAppController({
    knowledge, index, state, system, cam, elements,
    history: { replaceState: (_state, _title, hash) => hashes.push(hash) },
    overview: () => [],
    renderPanel: () => {},
    resize: () => {},
    clearHover: () => {},
  });
  app.applyRoute(parseHash("#black-hole"));
  assert.equal(app.isGalaxy(), true);
  assert.equal(hashes.at(-1), "#black-hole");
  assert.equal(cam.pitch, 0.74);
  assert.equal(cam.zoom, 3.4);
  cam.goal.pitch = 1.2;
  app.showGalaxy(true);
  assert.equal(cam.goal.pitch, 1.2);
  app.applyRoute(parseHash("#solar"));
  assert.equal(app.isGalaxy(), false);
  assert.equal(hashes.at(-1), "#solar");
  app.applyRoute(parseHash("#sun"));
  assert.equal(state.selected, sun);
  app.back();
  assert.equal(hashes.at(-1), "#solar");
  app.applyRoute(parseHash("#unknown"));
  assert.equal(hashes.at(-1), "#galaxy");
  assert.equal(cam.zoom, 1);
});

test("Kepler solver satisfies E - e sin E = M", () => {
  for (const e of [0, 0.2, 0.85]) {
    for (const M of [-3, -1, 0.3, 2.5]) {
      const E = solveKepler(M, e);
      assert.ok(Math.abs(E - e * Math.sin(E) - M) < 1e-9);
    }
  }
});

test("Earth sits at its J2000 mean longitude and returns after one period", () => {
  const p = heliocentric(earth, 0);
  const lon = ((Math.atan2(p.y, p.x) * 180) / Math.PI + 360) % 360;
  assert.ok(Math.abs(lon - 100.46) < 1.2, `longitude ${lon}`);
  assert.ok(Math.abs(Math.hypot(p.x, p.y) - 0.983) < 0.01);
  const q = heliocentric(earth, periodDays(earth.a));
  assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-6);
});

test("distance compression keeps planets ordered", () => {
  const radii = [0.39, 0.72, 1, 1.52, 5.2, 9.54, 19.2, 30.1].map(compressRadius);
  assert.deepEqual(radii, [...radii].sort((a, b) => a - b));
});

test("markdown escapes HTML and only links to safe targets", () => {
  const html = renderMarkdown('<script>x</script> [a](javascript:alert(1)) [b](https://x.dev) [c](../README.md) `<i>`', "docs/A.md");
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("javascript:"));
  assert.ok(html.includes('href="https://x.dev"'));
  assert.ok(html.includes('data-doc="README.md"'));
  assert.ok(html.includes("<code>&lt;i&gt;</code>"));
  assert.equal(resolvePath("tools/a/README.md", "../../docs/B.md"), "docs/B.md");
});

test("markdown renders tables, fences and task lists", () => {
  const html = renderMarkdown("# T\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```js\nlet x = 1 < 2;\n```\n- [x] done\n");
  assert.ok(html.includes('<h1 id="h-t">'));
  assert.ok(html.includes("<td>1</td><td>2</td>"));
  assert.ok(html.includes("let x = 1 &lt; 2;"));
  assert.ok(html.includes("checked"));
});

test("search requires every token and ranks title hits first", () => {
  const entry = (id, title, body) => ({ id, kind: "doc", title, sub: id, heads: "", body, low: body.toLowerCase() });
  const index = [entry("a", "Notes", "fog lantern fog"), entry("b", "Fog Guide", "lantern"), entry("c", "Other", "fog only")];
  assert.deepEqual(search(index, "fog lantern").map((r) => r.entry.id), ["b", "a"]);
  assert.deepEqual(search(index, "雾"), []);
});
