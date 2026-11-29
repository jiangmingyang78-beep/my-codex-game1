import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, webkit } from "@playwright/test";
import { timingIssues, visualIssues } from "../src/frontend/tests/lighting-stress-checks.js";

const [engine = "chromium", count = "3", ...requested] = process.argv.slice(2);
const origin = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4196/";
const workloads = requested.length ? requested : ["idle", "terrain", "enemies", "combined"];
const output = join(".cache", "lighting-stress", engine);
const fixturePath = "/tests/lighting-stress.js";
const laps = Number(count);
assert.ok(Number.isSafeInteger(laps) && laps >= 0, "Specify a trial count of zero or more");
assert.ok(["chromium", "webkit"].includes(engine), "Browser must be chromium or webkit");
await mkdir(output, { recursive: true });

const driver = engine === "webkit" ? webkit : chromium;
const browser = await driver.launch(engine === "webkit" ? {} : {
  headless: process.env.LIGHTING_HEADLESS === "1",
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === "win32" ? ["--use-angle=d3d11"] : [],
});
const results = { engine, version: browser.version(), host: process.platform, origin, renderer: null, visual: null, trials: [], failures: [] };

async function testPage(run) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
  page.on("crash", () => errors.push("page crashed"));
  page.on("console", (message) => {
    if (message.type() === "error" || /GL_INVALID|CONTEXT_LOST|WebGL.*(?:error|failed|warning)|shader.*(?:error|failed)/i.test(message.text())) errors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && new URL(response.url()).origin === new URL(origin).origin) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  try {
    await page.goto(origin);
    await page.locator('[data-ocid="title.adventure_button"]').waitFor();
    await page.evaluate(async (path) => {
      window.lightingTest = await import(path);
    }, fixturePath);
    return { result: await run(page), errors: [...new Set(errors)] };
  } finally {
    await page.close();
  }
}

async function checkpoint() {
  const filename = laps ? "results.json" : "visual-results.json";
  await writeFile(join(output, filename), JSON.stringify(results, null, 2) + "\n");
}

try {
  if (engine === "chromium") {
    const cdp = await browser.newBrowserCDPSession();
    const { gpu } = await cdp.send("SystemInfo.getInfo");
    results.renderer = { device: gpu.devices[0], glRenderer: gpu.auxAttributes.glRenderer, webgl: gpu.featureStatus.webgl };
    await cdp.detach();
  }
  const { result: visual, errors } = await testPage(async (page) => {
    await page.exposeFunction("captureLightingShot", (side, png) => writeFile(join(output, `${side}.png`), Buffer.from(png, "base64")));
    return page.evaluate(async () => {
      const test = window.lightingTest;
      return test.checkLighting(await test.openLightingScene(), window.captureLightingShot);
    });
  });
  results.visual = { ...visual, errors };
  await checkpoint();
  console.log(engine, JSON.stringify({ renderer: visual.renderer, sides: visual.sides?.map(({ facing, response }) => ({ facing, response })) }));
  results.failures.push(...visualIssues(visual).concat(errors).map((issue) => `Visual: ${issue}`));

  for (let trial = 1; trial <= laps; trial++) {
    for (const workload of workloads) {
      const { result, errors: trialErrors } = await testPage(async (page) => {
        const result = await page.evaluate(async (workload) => {
          const test = window.lightingTest;
          const fixture = await test.openLightingScene();
          const cadence = await test.displayCadence(fixture);
          return { cadence, ...await test.sampleLightingFrames(fixture, workload, cadence.p50) };
        }, workload);
        if (trial === 1 && workload === "combined") await page.screenshot({ path: join(output, "combined.png") });
        return result;
      });
      results.trials.push({ trial, ...result, errors: trialErrors });
      console.log(engine, trial, workload, JSON.stringify({
        cadence: result.cadence, timingMs: result.timingMs, missed: result.estimatedMissedSlots,
        population: result.population, anomalies: result.anomalies, errors: trialErrors,
      }));
      results.failures.push(...timingIssues(result).concat(trialErrors).map((issue) => `Trial ${trial} ${workload}: ${issue}`));
      await checkpoint();
    }
  }
} catch (error) {
  results.failures.push(error.stack ?? error.message);
} finally {
  await checkpoint();
  await browser.close();
}
assert.deepEqual(results.failures, []);
