import { addEnemies, enemyCount, nextFrame, openLightingScene, renderBindings } from "./lighting-stress-scene.js";

export { openLightingScene };
export const workloads = ["idle", "terrain", "enemies", "combined"];
const warmup = 40;
const frames = 140;
const terrainCadence = 4;

function percentile(sorted, fraction) {
  return sorted[Math.ceil(sorted.length * fraction) - 1];
}

function distribution(samples) {
  const sorted = samples.slice().sort((a, b) => a - b);
  return sorted.length ? {
    p50: percentile(sorted, 0.5), p95: percentile(sorted, 0.95),
    p99: percentile(sorted, 0.99), max: sorted.at(-1),
  } : null;
}

export async function displayCadence({ scene }) {
  const events = scene.game.events;
  const timestamps = [];
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      events.off("prestep", tick);
      reject(new Error("Timed out waiting for display cadence"));
    }, 15_000);
    function tick() {
      timestamps.push(performance.now());
      if (timestamps.length !== 61) return;
      clearTimeout(timeout);
      events.off("prestep", tick);
      resolve();
    }
    events.on("prestep", tick);
  });
  const gaps = timestamps.slice(1).map((t, i) => t - timestamps[i]);
  return distribution(gaps);
}

function rendererInfo(game) {
  const { gl } = game.renderer;
  const debug = gl?.getExtension("WEBGL_debug_renderer_info");
  return {
    browser: navigator.userAgent, platform: navigator.platform,
    viewport: [innerWidth, innerHeight], pixelRatio: devicePixelRatio,
    canvas: [game.canvas.width, game.canvas.height],
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    api: gl ? gl.getParameter(gl.VERSION) : "Canvas",
    vendor: debug ? gl.getParameter(debug.UNMASKED_VENDOR_WEBGL) : null,
    renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
  };
}

function takePixels(game) {
  const gl = game.renderer.gl;
  return new Promise((resolve) => game.events.once("postrender", () => {
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const bytes = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    resolve({ width, height, bytes });
  }));
}

function framePng({ width, height, bytes }) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(width, height);
  const stride = width * 4;
  for (let y = 0; y < height; y++) {
    const source = (height - 1 - y) * stride;
    image.data.set(bytes.subarray(source, source + stride), y * stride);
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/png").split(",")[1];
}

export async function captureLightingFrame({ scene }) {
  return scene.game.renderer.gl ? framePng(await takePixels(scene.game)) : null;
}

function samplePoints({ scene, roster, swatches }) {
  const camera = scene.cameras.main;
  const pixelAt = (x, y) => {
    const point = camera.matrix.transformPoint(x - camera.scrollX, y - camera.scrollY);
    return [Math.floor(point.x), Math.floor(point.y)];
  };
  const scratch = document.createElement("canvas");
  scratch.width = scratch.height = 32;
  const ctx = scratch.getContext("2d");
  const alpha = (sprite) => {
    ctx.clearRect(0, 0, 32, 32);
    const { cutX, cutY } = sprite.frame;
    ctx.drawImage(sprite.texture.getSourceImage(), cutX, cutY, 32, 32, 0, 0, 32, 32);
    return ctx.getImageData(0, 0, 32, 32).data;
  };
  const groups = roster.map(({ id, sprite, art }) => {
    const diffuse = alpha(sprite), emissive = alpha(art.emissive);
    const points = [];
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4 + 3;
        if (diffuse[i] === 255 && emissive[i] === 0) points.push(pixelAt(
          sprite.x - sprite.displayOriginX + (sprite.flipX ? 31 - x : x) + 0.5,
          sprite.y - sprite.displayOriginY + y + 0.5,
        ));
      }
    }
    return { name: id, points };
  });
  for (const { name, x, y } of swatches) {
    const points = [];
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) points.push(pixelAt(x + dx + 0.5, y + dy + 0.5));
    }
    groups.push({ name, points });
  }
  return groups;
}

/** Inspect real framebuffer RGB at the same non-emissive points with the point light on and off. */
export async function checkLighting(fixture, capture) {
  const { scene, syncFacing } = fixture;
  const { game } = scene;
  const torch = scene.view.playerTorch;
  if (!torch) return { renderer: rendererInfo(game), bindings: renderBindings(fixture) };
  const originalSync = torch.sync;
  const { x, y } = scene.session.state.hero;
  let facing = 1, lit = true;
  torch.sync = function (_origin, fuel, ...rest) {
    originalSync.call(this, { x: x + 14 * facing, y: y + 53 }, lit ? fuel : 0, ...rest);
  };
  try {
    const sides = [];
    for (facing of [1, -1]) {
      lit = true;
      syncFacing(facing);
      await nextFrame();
      await nextFrame();
      const bindings = renderBindings(fixture);
      const on = await takePixels(game);
      if (capture) await capture(facing === 1 ? "right" : "left", framePng(on));
      const groups = samplePoints(fixture);
      lit = false;
      const off = await takePixels(game);
      const response = groups.map(({ name, points }) => {
        if (!points.length) throw new Error(`No diffuse pixels to sample: ${name}`);
        let changed = 0;
        for (const [px, py] of points) {
          if (px < 0 || px >= on.width || py < 0 || py >= on.height) throw new Error(`Lighting point is out of view: ${name}`);
          const i = ((on.height - 1 - py) * on.width + px) * 4;
          if ([0, 1, 2].some((c) => Math.abs(on.bytes[i + c] - off.bytes[i + c]) >= 5)) changed++;
        }
        return { name, changed, sampled: points.length };
      });
      const error = game.renderer.gl.getError();
      const glErrors = error ? [`0x${error.toString(16)}`] : [];
      sides.push({ facing, bindings, response, glErrors });
    }
    return { renderer: rendererInfo(game), sides };
  } finally {
    torch.sync = originalSync;
    syncFacing(1);
  }
}

export async function sampleLightingFrames(fixture, workload, refreshMs) {
  if (!workloads.includes(workload)) throw new Error(`Unknown lighting workload: ${workload}`);
  const { scene, batches } = fixture;
  const { game, session, view } = scene;
  const { state } = session;
  const terrain = workload === "terrain" || workload === "combined";
  const enemies = workload === "enemies" || workload === "combined";
  if (enemies) addEnemies(scene);
  const expectedEnemies = enemies ? enemyCount : 0;
  scene.screen = "playing";
  const enemyTotal = () => Object.keys(state.enemiesById).length;
  const population = { first: null, last: null, expected: expectedEnemies };
  const samples = { frame: [], cpu: [], render: [], terrainBatch: [] };
  const anomalies = [];
  const gl = game.renderer.gl;
  const contextLost = () => anomalies.push("webglcontextlost");
  const hidden = () => { if (document.hidden) anomalies.push("document hidden"); };
  game.canvas.addEventListener("webglcontextlost", contextLost);
  document.addEventListener("visibilitychange", hidden);
  hidden();
  let frame = 0, start = 0, previous = 0, renderStart = 0, phase = 0;
  let finish;
  const complete = new Promise((resolve, reject) => {
    const limit = setTimeout(() => reject(new Error("Timed out waiting for lighting frames")), 30_000);
    finish = () => { clearTimeout(limit); resolve(); };
  });
  function preStep() {
    start = performance.now();
    if (frame === warmup) population.first = enemyTotal();
    if (frame >= warmup) samples.frame.push(start - previous);
    previous = start;
    if (enemies) state.hero.invulnerableSec = 10;
    if (terrain && frame % terrainCadence === 0) {
      phase = (phase + 1) % batches.length;
      view.scenery.emit(batches[phase]);
      if (frame >= warmup) samples.terrainBatch.push(performance.now() - start);
    }
  }
  function preRender() {
    renderStart = performance.now();
    if (enemies) view.scenery.fx.emitHit(state.hero.x, state.hero.y, { kind: "boss" });
  }
  function postRender() {
    const end = performance.now();
    if (frame >= warmup) {
      samples.cpu.push(end - start);
      samples.render.push(end - renderStart);
    }
    if (++frame === warmup + frames) {
      population.last = enemyTotal();
      const error = gl?.getError();
      if (error) anomalies.push(`WebGL error 0x${error.toString(16)}`);
      if (gl?.isContextLost()) anomalies.push("WebGL context is lost");
      finish();
    }
  }
  game.events.on("prestep", preStep).on("prerender", preRender).on("postrender", postRender);
  try {
    await complete;
  } finally {
    game.events.off("prestep", preStep).off("prerender", preRender).off("postrender", postRender);
    game.canvas.removeEventListener("webglcontextlost", contextLost);
    document.removeEventListener("visibilitychange", hidden);
    scene.screen = "paused";
  }
  return {
    workload, frames, warmup, population, anomalies, renderer: rendererInfo(game), bindings: renderBindings(fixture),
    terrainEvents: samples.terrainBatch.length * batches[0].length,
    timingMs: Object.fromEntries(Object.entries(samples).map(([key, values]) => [key, distribution(values)])),
    overBudget: samples.frame.filter((gap) => gap > 1.5 * refreshMs).length,
    estimatedMissedSlots: samples.frame.reduce((total, gap) => total + Math.max(0, Math.round(gap / refreshMs) - 1), 0),
    atLeast50Ms: samples.frame.filter((gap) => gap >= 50).length,
    samples,
  };
}

/** From a fresh Vite title page, including native Safari's Web Inspector console. */
export async function runLightingStress(workload) {
  const fixture = await openLightingScene();
  const cadence = await displayCadence(fixture);
  const visual = await checkLighting(fixture);
  const performance = await sampleLightingFrames(fixture, workload, cadence.p50);
  return { cadence, visual, performance };
}
