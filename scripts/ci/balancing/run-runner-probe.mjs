// Branch experiment only. The score never controls test selection.
import { chromium } from "@playwright/test";
import { cpus, availableParallelism } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (name) => JSON.parse(readFileSync(name + ".json", "utf8"));
if (process.argv[2] === "check") {
  const [a, b] = ["A", "B"].map((key) => {
    const rows = read(key);
    assert.equal(rows.length, 6);
    assert(rows.every((r) => r.status === "passed" && r.retry === 0 && r.duration > 0));
    const ids = rows.map((r) => r.id).sort();
    assert.equal(new Set(ids).size, 6);
    return ids;
  });
  assert.deepEqual(a, b);
  console.log("6 matching unique IDs per arm");
} else {
  const started = performance.now();
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader", "--enable-webgl"] });
  try {
    const page = await browser.newPage();
    const runs = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 384;
      canvas.height = 224;
      const ctx = canvas.getContext("2d");
      const gl = document.createElement("canvas").getContext("webgl");
      if (!gl) throw Error("Missing WebGL");
      const pixel = new Uint8Array(4);
      let acc = 1;
      function round() {
        const start = performance.now();
        for (let i = 0; i < 8000000; i++) acc = Math.imul(acc ^ i, 16777619);
        const js = performance.now();
        for (let i = 0; i < 10000; i++) {
          ctx.fillStyle = i % 2 ? "#f21a" : "#2058";
          ctx.fillRect(i % 304, (i * 7) % 144, 80, 80);
        }
        const alpha = ctx.getImageData(100, 100, 1, 1).data[3];
        const canvasEnd = performance.now();
        for (let i = 0; i < 64; i++) {
          gl.clearColor(i % 2, 0, 0, 1);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          if (pixel[0] !== (i % 2) * 255) throw Error("WebGL readback");
        }
        if (!alpha || gl.getError()) throw Error("Graphics probe failure");
        return { js: js - start, canvas: canvasEnd - js, gl: performance.now() - canvasEnd, acc };
      }
      round();
      return [round(), round(), round()];
    });
    const epoch = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: epoch });
    await page.clock.pauseAt(epoch + 60000);
    await page.evaluate(() => {
      window.framesDone = 0;
      function frame() { window.framesDone++; requestAnimationFrame(frame); }
      requestAnimationFrame(frame);
    });
    for (const row of runs) {
      const t = performance.now();
      await page.clock.runFor(512);
      row.clock = performance.now() - t;
    }
    assert.equal(await page.evaluate(() => window.framesDone), 96);
    const median = (key) => runs.map((row) => row[key]).sort((a, b) => a - b)[1];
    const score = ["js", "canvas", "gl", "clock"].reduce((v, key) => v * median(key), 1) ** 0.25;
    assert(Number.isFinite(score) && score > 0);
    await browser.close();
    const result = { cpu: cpus()[0].model, cores: availableParallelism(), runs, score,
      elapsed: performance.now() - started };
    console.log(result);
    writeFileSync("probe.json", JSON.stringify(result));
  } finally {
    if (browser.isConnected()) await browser.close();
  }
}
