export function installRuntimeCounters() {
  performance.setResourceTimingBufferSize(3000);
  const counters = { draws: 0, links: 0, compiles: 0, driverMs: 0, uniforms: 0, warmDraws: 0, inkDraws: 0, inkSteadyDraws: 0, inkCinematicDraws: 0, inkPixels: 0, blendChanges: 0, additiveChanges: 0, lightDraws: 0, uploads: 0, uploadPixels: 0 };
  const onePixel = new WeakSet();
  const inkFragments = new WeakMap();
  const inkPrograms = new WeakMap();
  const activeInk = new WeakMap();
  const viewportPixels = new WeakMap();
  const lightFragments = new WeakSet();
  const lightPrograms = new WeakSet();
  const activeLight = new WeakSet();
  const patchedTimers = new WeakSet();
  let capture;
  for (const proto of [WebGLRenderingContext.prototype, globalThis.WebGL2RenderingContext?.prototype]) {
    if (!proto) continue;
    for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced",
      "compileShader", "linkProgram", "getProgramParameter", "uniform1f", "uniform2f", "uniform3f",
      "uniform4f", "uniform2fv", "uniform4fv", "viewport", "texImage2D", "texSubImage2D", "shaderSource", "attachShader", "useProgram", "getExtension", "blendFunc", "blendFuncSeparate"]) {
      if (!Object.hasOwn(proto, name)) continue;
      const method = proto[name];
      proto[name] = function (...args) {
        if (name === "getExtension") {
          const extension = Reflect.apply(method, this, args);
          if (extension?.getQueryObjectEXT && !patchedTimers.has(extension)) {
            const read = extension.getQueryObjectEXT;
            extension.getQueryObjectEXT = function (query, param) {
              const result = Reflect.apply(read, this, [query, param]);
              if (capture && param === this.QUERY_RESULT_EXT && result > 0 && Number.isFinite(result))
                capture.gpu.push(result / 1e6);
              return result;
            };
            patchedTimers.add(extension);
          }
          return extension;
        }
        if (name === "shaderSource" && args[1].includes("uPaperTex") && args[1].includes("uStages")) {
          const variant = args[1].includes("#define INK_CINEMATIC") ? "cinematic"
            : args[1].includes("#ifdef INK_CINEMATIC") ? "steady" : "baseline";
          inkFragments.set(args[0], variant);
        }
        if (name === "attachShader" && inkFragments.has(args[1]))
          inkPrograms.set(args[0], inkFragments.get(args[1]));
        if (name === "shaderSource" && args[1].includes("uInverseRotationMatrix") && args[1].includes("uNormSampler"))
          lightFragments.add(args[0]);
        if (name === "attachShader" && lightFragments.has(args[1])) lightPrograms.add(args[0]);
        if (name === "useProgram") {
          activeInk.set(this, inkPrograms.get(args[0]));
          if (lightPrograms.has(args[0])) activeLight.add(this);
          else activeLight.delete(this);
        }
        if (name === "blendFunc" || name === "blendFuncSeparate") {
          counters.blendChanges++;
          if (args[0] === this.ONE && args[1] === this.DST_ALPHA) counters.additiveChanges++;
        }
        if (name === "viewport") {
          viewportPixels.set(this, args[2] * args[3]);
          if (args[2] === 1 && args[3] === 1) onePixel.add(this);
          else onePixel.delete(this);
        }
        if (name.startsWith("draw")) {
          counters.draws++;
          if (activeLight.has(this)) counters.lightDraws++;
          if (onePixel.has(this)) counters.warmDraws++;
          else {
            const variant = activeInk.get(this);
            if (variant) {
              counters.inkDraws++;
              counters.inkPixels += viewportPixels.get(this) ?? 0;
              if (variant === "steady") counters.inkSteadyDraws++;
              if (variant === "cinematic") counters.inkCinematicDraws++;
            }
          }
        }
        if (name === "texImage2D" || name === "texSubImage2D") {
          const image = args.at(-1);
          const width = image?.width ?? (name === "texSubImage2D" ? args[4] : args[3]);
          const height = image?.height ?? (name === "texSubImage2D" ? args[5] : args[4]);
          counters.uploads++;
          counters.uploadPixels += Number(width) * Number(height) || 0;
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
  let armed;
  const report = ({ frames, gpu }) => {
    const samples = gpu.toSorted((a, b) => a - b);
    const mid = Math.floor(samples.length / 2);
    const gpuFrameMedianMs = !samples.length ? null : samples.length % 2
      ? samples[mid] : (samples[mid - 1] + samples[mid]) / 2;
    const ordered = frames.map((frame) => frame.ms).sort((a, b) => a - b);
    const sum = (key) => frames.reduce((n, frame) => n + frame[key], 0);
    return { frames: frames.length, p95Ms: ordered[Math.ceil(ordered.length * .95) - 1],
      meanMs: sum("ms") / frames.length, textureUploads: sum("uploads"), uploadPixels: sum("uploadPixels"),
      maxMs: ordered.at(-1), drawCalls: sum("draws"), meanDrawCalls: sum("draws") / frames.length,
      meanUniformWrites: sum("uniforms") / frames.length, inkDrawCalls: sum("inkDraws"), compilations: sum("compiles"),
      links: sum("links"), driverMs: sum("driverMs"), gpuFrameMedianMs,
      gpuFrameSamples: samples.length, inkSteadyDraws: sum("inkSteadyDraws"),
      inkCinematicDraws: sum("inkCinematicDraws"),
      meanBlendChanges: sum("blendChanges") / frames.length,
      meanAdditiveChanges: sum("additiveChanges") / frames.length,
      meanLightDraws: sum("lightDraws") / frames.length,
      meanInkPixels: sum("inkDraws") ? sum("inkPixels") / sum("inkDraws") : null };
  };
  const collect = (count, minMs = 0) => new Promise((resolve) => {
    capture = { count, resolve, frames: [], gpu: [], minMs, elapsed: 0 };
  });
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
      capture.elapsed += item.ms;
      if (capture.frames.length >= capture.count && capture.elapsed >= capture.minMs) {
        capture.resolve(report(capture));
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
