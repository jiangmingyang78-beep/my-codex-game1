import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4179";
const output = resolve(process.argv[2] ?? ".cache/survival-profile");
const sampleMs = Number(process.env.PROFILE_MS ?? 6500);
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const categories = [
  "toplevel",
  "blink.user_timing",
  "devtools.timeline",
  "disabled-by-default-devtools.timeline.frame",
  "cc",
  "gpu",
];

try {
  await mkdir(output, { recursive: true });
  for (const scenario of ["calm", "raid"]) {
    const context = await browser.newContext({
      viewport: { width: 1024, height: 640 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => process.stderr.write(error.stack + "\n"));
    await exposeProfile(page);
    await page.goto(baseURL + "/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("42");
    await page.locator("#createWorld").click();
    await page.waitForFunction(() => globalThis.ewProfileRun?.survival?.seed === 42);
    await setScenario(page, scenario);
    await page.waitForTimeout(1100);
    const client = await context.newCDPSession(page);
    const events = [];
    client.on("Tracing.dataCollected", ({ value }) => events.push(...value));
    const finished = new Promise((done) => client.once("Tracing.tracingComplete", done));
    await client.send("Tracing.start", {
      categories: categories.join(","),
      options: "record-until-full",
      transferMode: "ReportEvents",
    });
    await page.evaluate(() => {
      globalThis.ewProfile.active = true;
      performance.mark("EW.sample.start");
    });
    await page.waitForTimeout(sampleMs);
    const metadata = await page.evaluate(() => {
      performance.mark("EW.sample.end");
      const probe = globalThis.ewProfile;
      probe.active = false;
      const run = globalThis.ewProfileRun;
      return {
        seed: run.survival.seed,
        phase: run.phase,
        raidStage: run.survival.raid.stage,
        rainOrSnow: run.weatherMods.weatherId,
        motionReduced: run.reducedMotion,
        screen: [innerWidth, innerHeight],
        canvas: [run.canvas.width, run.canvas.height],
        devicePixelRatio,
        userAgent: navigator.userAgent,
        frames: probe.frames,
        maxRaiders: probe.maxRaiders,
        maxVisibleRaiders: probe.maxVisibleRaiders,
        maxImpactRings: probe.maxImpactRings,
        heroHp: run.player.hp,
      };
    });
    await client.send("Tracing.end");
    await finished;
    if (metadata.phase !== "play" || (scenario === "raid" && metadata.maxRaiders === 0))
      throw new Error("Invalid capture: " + JSON.stringify({ scenario, ...metadata }));
    const { frames, ...summary } = metadata;
    await writeFile(
      resolve(output, `Survival-${scenario}.json`),
      JSON.stringify({ traceEvents: events, metadata: { scenario, ...summary } }),
    );
    await writeFile(
      resolve(output, `Survival-${scenario}-samples.json`),
      JSON.stringify({ scenario, ...metadata }, null, 2),
    );
    console.log(scenario, events.length, summary, frames.length);
    await context.close();
  }
} finally {
  await browser.close();
}

async function exposeProfile(page) {
  await page.addInitScript(() => {
    const probe = {
      active: false,
      frames: [],
      frameStart: 0,
      previousRaf: 0,
      maxRaiders: 0,
      maxVisibleRaiders: 0,
      maxImpactRings: 0,
      begin(now) {
        if (!this.active) return;
        this.frameStart = performance.now();
        const run = globalThis.ewProfileRun;
        const raid = run.enemies.filter((enemy) => enemy.raid && enemy.hp > 0);
        this.maxRaiders = Math.max(this.maxRaiders, raid.length);
        this.maxVisibleRaiders = Math.max(
          this.maxVisibleRaiders, raid.filter((enemy) => run.inView(enemy.x, enemy.y)).length,
        );
        this.maxImpactRings = Math.max(this.maxImpactRings, run.impactRings.length);
        this.frames.push({ now, gap: this.previousRaf ? now - this.previousRaf : null });
        this.previousRaf = now;
      },
      end() {
        if (!this.active) return;
        const end = performance.now();
        performance.measure("EW.frame", { start: this.frameStart, end });
        this.frames.at(-1).cpu = end - this.frameStart;
      },
      wrap(name, method) {
        const self = this;
        return function (...args) {
          if (!self.active) return method.apply(this, args);
          const start = performance.now();
          try {
            return method.apply(this, args);
          } finally {
            performance.measure(typeof name === "string" ? name : name(...args), {
              start, end: performance.now(),
            });
          }
        };
      },
    };
    globalThis.ewProfile = probe;
  });
  await page.route("**/src/survival/main.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    const anchor = "launchSurvivalEntry(run);";
    if (!body.includes(anchor)) throw new Error("Survival launcher format changed.");
    await route.fulfill({
      response,
      body: body.replace(anchor, `
        const probe = globalThis.ewProfile;
        globalThis.ewProfileRun = run;
        run.draw = probe.wrap("EW.draw", run.draw);
        run.drawParticles = probe.wrap((glow) => glow ? "EW.particleGlow" : "EW.particles", run.drawParticles);
        run.applyLighting = probe.wrap("EW.lighting", run.applyLighting);
        run.postProcess = probe.wrap("EW.postProcess", run.postProcess);
        run.update = probe.wrap("EW.simulation", run.update);
        run.weatherRenderer.updateAndDraw = probe.wrap("EW.weather", run.weatherRenderer.updateAndDraw);
        launchSurvivalEntry(run);
      `),
    });
  });
  await page.route("**/src/survival/survivalEntryFrame.js", async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (!body.includes("function frame(now) {") || !body.includes("requestAnimationFrame(frame);"))
      throw new Error("Survival frame format changed.");
    await route.fulfill({
      response,
      body: body
        .replace("function frame(now) {", "function frame(now) { globalThis.ewProfile.begin(now);")
        .replace("requestAnimationFrame(frame);", "globalThis.ewProfile.end(); requestAnimationFrame(frame);"),
    });
  });
}

async function setScenario(page, scenario) {
  await page.evaluate(async (name) => {
    const load = (path) => import(/* @vite-ignore */ path);
    const [{ deserializeWeather, getWeatherModifiers }, { raidForecast }, { createRng }] =
      await Promise.all([
        load("/src/systems/survival/weatherSystem.ts"),
        load("/src/systems/survival/nightForecast.ts"),
        load("/src/core/rng.ts"),
      ]);
    Math.random = createRng(1617);
    const run = globalThis.ewProfileRun;
    run.setMuted(true);
    run.muted = true;
    run.survival.peacefulNight = false;
    run.autoAttackEnabled = true;
    run.enemies = [];
    run.clearParticles();
    run.weatherState = deserializeWeather({ weatherId: "light_snow", remainingSec: 120 }, 42);
    run.weatherMods = getWeatherModifiers(run.weatherState);
    const day = 4;
    run.survival.age = (day - 1) * run.DAY_SECONDS;
    run.syncDailyClock();
    const raid = { day, stage: "waiting", warning: 0, budget: 0, remaining: 0, retryAt: 0 };
    const { arrival } = raidForecast(42, run.dailyClock, 0, raid);
    run.dayTime = Math.min(arrival + 0.25, run.DAY_SECONDS - 12);
    run.survival.age += run.dayTime;
    run.survival.raid = name === "raid" ? raid : { ...raid, stage: "expired" };
    run.survival.fuel = Math.max(run.survival.fuel, 60);
    run.updateTime();
    run.tickRaid();
  }, scenario);
}
