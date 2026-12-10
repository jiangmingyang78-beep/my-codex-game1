export function installRuntimeCounters() {
  performance.setResourceTimingBufferSize(3000);
  const counters = { draws: 0, links: 0, compiles: 0, driverMs: 0, uniforms: 0, warmDraws: 0, inkDraws: 0 };
  const onePixel = new WeakSet();
  const inkFragments = new WeakSet();
  const inkPrograms = new WeakSet();
  const activeInk = new WeakSet();
  for (const proto of [WebGLRenderingContext.prototype, globalThis.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue;
    for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced",
      "compileShader", "linkProgram", "getProgramParameter", "uniform1f", "uniform2f", "uniform3f",
      "uniform4f", "uniform2fv", "uniform4fv", "viewport", "shaderSource", "attachShader", "useProgram"]) {
      if (!Object.hasOwn(proto, name)) continue;
      const method = proto[name];
      proto[name] = function (...args) {
        if (name === "shaderSource" && args[1].includes("uPaperTex") && args[1].includes("uStages"))
          inkFragments.add(args[0]);
        if (name === "attachShader" && inkFragments.has(args[1])) inkPrograms.add(args[0]);
        if (name === "useProgram") {
          if (inkPrograms.has(args[0])) activeInk.add(this);
          else activeInk.delete(this);
        }
        if (name === "viewport") {
          if (args[2] === 1 && args[3] === 1) onePixel.add(this);
          else onePixel.delete(this);
        }
        if (name.startsWith("draw")) {
          counters.draws++;
          if (onePixel.has(this)) counters.warmDraws++;
          else if (activeInk.has(this)) counters.inkDraws++;
        }
        if (name.startsWith("uniform")) counters.uniforms++;
        if (name === "compileShader") counters.compiles++;
        if (name === "linkProgram") counters.links++;
        if (name === "compileShader" || name === "linkProgram" ||
          (name === "getProgramParameter" && args[1] === this.LINK_STATUS)) {
          const before = performance.now();
          try { return Reflect.apply(method, this, args); }
          finally { counters.driverMs += performance.now() - before; }
        }
        return Reflect.apply(method, this, args);
      };
    }
  }

  let previous = { ...counters };
  let priorTime = 0;
  let capture;
  let armed;
  const report = (frames) => {
    const ordered = frames.map((frame) => frame.ms).sort((a, b) => a - b);
    const sum = (key) => frames.reduce((n, frame) => n + frame[key], 0);
    return { frames: frames.length, p95Ms: ordered[Math.ceil(ordered.length * .95) - 1],
      maxMs: ordered.at(-1), drawCalls: sum("draws"), meanDrawCalls: sum("draws") / frames.length,
      meanUniformWrites: sum("uniforms") / frames.length, inkDrawCalls: sum("inkDraws"), compilations: sum("compiles"),
      links: sum("links"), driverMs: sum("driverMs") };
  };
  const collect = (count) => new Promise((resolve) => { capture = { count, resolve, frames: [] }; });
  window.addEventListener("keydown", (event) => {
    if (event.code !== armed?.code) return;
    collect(armed.count).then(armed.resolve);
    armed = null;
  }, { capture: true });

  function frame(time) {
    if (capture && priorTime) {
      const item = { ms: time - priorTime };
      for (const key of Object.keys(counters)) item[key] = counters[key] - previous[key];
      capture.frames.push(item);
      if (capture.frames.length === capture.count) {
        capture.resolve(report(capture.frames));
        capture = null;
      }
    }
    previous = { ...counters };
    priorTime = time;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.runtimePerf = {
    collect,
    arm(code, count) {
      this.pending = new Promise((resolve) => { armed = { code, count, resolve }; });
    },
    counts: () => ({ ...counters }),
  };
}

export async function firstScreen() {
  const visibleAt = performance.now();
  await document.fonts.ready;
  await Promise.all([...document.images].filter((image) => image.currentSrc && image.loading !== "lazy")
    .map((image) => image.decode().catch(() => undefined)));
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const entries = performance.getEntriesByType("resource");
  const group = (pattern) => entries.filter((item) => pattern.test(new URL(item.name).pathname));
  const sums = (items) => ({
    bytes: items.reduce((sum, item) => sum + item.transferSize, 0),
    requests: items.length,
    files: items.map((item) => ({ path: new URL(item.name).pathname, bytes: item.transferSize })),
  });
  const js = sums(group(/\.(?:m?js)$/));
  const fonts = sums(group(/\.woff2?$/));
  const portraits = sums(group(/\/portraits\/[^/]+\.webp$/));
  return { visibleMs: visibleAt, assetsReadyMs: performance.now(), js, fonts, portraits,
    totalBytes: js.bytes + fonts.bytes + portraits.bytes };
}
