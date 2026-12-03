
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import balance from "../src/frontend/src/data/survival_balance.json" with { type: "json" };
import sounds from "../src/frontend/src/data/survivalSfx.json" with { type: "json" };

const origin = process.env.SEASON_URL ?? "http://127.0.0.1:4193";
const seed = "52";
const browser = await chromium.launch({ channel: "chrome" });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.install();
  await page.addInitScript(() => {
    const pitch = AudioParam.prototype.setValueAtTime;
    window.seasonPitches = [];
    AudioParam.prototype.setValueAtTime = function (value, at) {
      if (value >= 65) window.seasonPitches.push(value);
      return pitch.call(this, value, at);
    };
  });
  await page.route(/\/src\/survival\/main\.js(?:\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    const marker = "launchSurvivalEntry(run);";
    assert.ok(body.includes(marker), "Run this playtest against the local Vite development server");
    await route.fulfill({
      response,
      body: body.replace(marker, marker + '\nReflect.set(window, "seasonRun", run);'),
    });
  });
  await page.goto(origin + "/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill(seed);
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText(seed);
  assert.deepEqual(errors, []);
  await page.waitForFunction(() => Boolean(window.seasonRun), undefined, { timeout: 5000 });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const used = { wood: 0, charcoal: 0, bread: 0 };

  const checkpoint = () => page.evaluate(() => {
    const r = window.seasonRun;
    const s = r.survival;
    return {
      day: r.dailyClock.day,
      age: s.age,
      fuel: s.fuel,
      fullness: s.hunger,
      hp: r.player.hp,
      temp: s.survivalCondition.temperature,
      wetness: s.survivalCondition.wetness,
      sanity: s.survivalCondition.sanity,
      bread: s.stock.bread,
      wheat: s.stock.wheat,
      wood: s.stock.wood,
      charcoal: s.stock.charBlock,
      weather: r.weatherMods.weatherId,
      phase: r.phase,
      campBurns: [...r.elementGrid.lights].map(({ id }) => id),
      season: r.$("survivalSeason").textContent,
      forecast: r.$("survivalForecast").textContent,
    };
  });

  // Step the game's real player update with its normal maximum frame delta.
  // Playwright freezes real animation frames so browser time does not compete with the playtest.
  async function advance(seconds) {
    const info = await page.evaluate((seconds) => {
      const r = window.seasonRun;
      const goal = r.survival.age + seconds;
      let steps = 0;
      while (r.survival.age < goal - 1e-7 && r.phase === "play") {
        if (++steps > (seconds / 0.035 + 1) * 1.1) break;
        const dt = Math.min(0.035, goal - r.survival.age);
        r.tick += dt;
        r.clock += dt;
        r.effects(dt);
        const frozen = r.hitStop;
        r.hitStop = Math.max(0, frozen - dt);
        if (dt > frozen) r.update(dt - frozen);
        r.survivalViews.step(dt * 1000, r.phase === "play");
      }
      r.renderHud();
      r.draw();
      return { age: r.survival.age, goal, phase: r.phase, hp: r.player.hp };
    }, seconds);
    assert.ok(Math.abs(info.age - info.goal) < 1e-5, JSON.stringify(info));
    assert.deepEqual(errors, []);
  }

  const daySeconds = await page.evaluate(() => window.seasonRun.DAY_SECONDS);
  async function until(day, second = 1) {
    const next = (day - 1) * daySeconds + second;
    const before = await checkpoint();
    assert.ok(next >= before.age);
    await advance(next - before.age);
  }

  async function refuel(kind, expected) {
    const before = await checkpoint();
    await page.locator("#openTech").click();
    await page.locator('#hearthControls button[data-fuel="' + kind + '"]').click();
    const after = await checkpoint();
    const amount = Math.min(240 - before.fuel, expected);
    assert.ok(Math.abs(after.fuel - before.fuel - amount) < 0.001);
    const key = kind === "wood" ? "wood" : "charcoal";
    assert.equal(before[key] - after[key], 1);
    used[key]++;
    await page.locator("#closeTech").click();
  }

  async function feed() {
    const before = await checkpoint();
    await page.locator("#eat").click();
    const after = await checkpoint();
    assert.ok(after.fullness > before.fullness);
    assert.equal(before.bread - after.bread, 1);
    used.bread++;
  }

  async function pitches() {
    return page.evaluate(() => window.seasonPitches.splice(0));
  }

  const fresh = await checkpoint();
  await until(1, 45);
  const first = await checkpoint();
  assert.ok(fresh.fuel - first.fuel >= 20);
  assert.ok(fresh.fullness - first.fullness >= 12);
  await refuel("wood", 30);

  const canvas = await page.locator("#game").boundingBox();
  assert.ok(canvas);
  function canvasTile(dx, button = "left") {
    return page.mouse.click(canvas.x + canvas.width * ((192 + dx) / 384), canvas.y + canvas.height / 2, { button });
  }
  // The starting ingredients cover one bread. Grow the next batch in the adjacent plot.
  await canvasTile(16);
  await advance(5);
  assert.equal((await checkpoint()).bread, first.bread + 1);
  await canvasTile(-16, "right");
  await advance(0.3);
  await canvasTile(-16);
  await advance(0.3);
  await page.locator("#quickSlots").getByRole("button", { name: /Watering Can/i }).click();
  await canvasTile(-16);
  await advance(21);
  await page.locator('#quickSlots [data-quick-slot="0"]').click();
  await canvasTile(-16);
  await advance(2);
  const wheat = (await checkpoint()).wheat;
  assert.ok(wheat >= 2, "Tilled, watered wheat must fund another bread");
  await canvasTile(16);
  await advance(5);
  assert.equal((await checkpoint()).bread, first.bread + 2);

  // Prepare one fixed reserve so the same save can exercise eleven consecutive days.
  // Rates, condition, clock and weather are left as played.
  await page.evaluate(() => {
    const s = window.seasonRun.survival;
    s.stock.charBlock = 18;
    s.stock.bread += 28;
    s.stock.warm_stone = 1;
    s.stock.frost_crystal = 1;
  });

  await page.locator("#survivalSettings").click();
  await page.locator("#peacefulNight").check();
  await page.locator("#closeSurvivalSettings").click();
  assert.equal(await page.evaluate(() => window.seasonRun.getContext().state), "running");

  // Listen for the unique pitches scheduled by the actual Web Audio output.
  // Day 1 camp actions and previous sounds have finished before recording the warnings.
  await pitches();
  await until(2);
  assert.match((await checkpoint()).forecast, /In 2 days · Cold wave \(Day 4\)/);
  assert.ok((await pitches()).includes(sounds.coldWarning[0].freq), "cold warning output");

  const trace = [fresh, first, await checkpoint()];
  const burningCampTiles = new Set();
  const { strikeStart, strikeEnd, strikes } = balance.cycle.disaster;
  const strikeChecks = Array.from({ length: strikes }, (_, i) =>
    daySeconds * (strikeStart + (strikeEnd - strikeStart) * i / strikes) + 0.4,
  );
  for (let day = 2; day <= 11; day++) {
    const checkpoints = [48, day === 4 ? 100 : 96, 144, 191.8];
    if (day === 8) checkpoints.push(...strikeChecks);
    for (const second of checkpoints.sort((a, b) => a - b)) {
      const before = await checkpoint();
      if (before.fullness < 73) await feed();
      if (before.fuel < 120 && day !== 3 && day !== 4) await refuel("charBlock", 90);
      await until(day, second);
      if (day === 4 && second === 100) {
        const cold = await checkpoint();
        assert.equal(cold.weather, "blizzard");
        assert.equal(cold.fuel, 0);
        assert.ok(cold.temp < balance.limits.coldStress, JSON.stringify(cold));
        await refuel("wood", 30);
        await refuel("charBlock", 90);
        await page.keyboard.down("d");
        await advance(0.22);
        await page.keyboard.up("d");
        await advance(33.78);
        const warm = await checkpoint();
        assert.ok(warm.temp >= balance.limits.coldStress + 5, JSON.stringify({ cold, warm }));
        assert.ok(warm.wetness <= cold.wetness);
        trace.push(cold, warm);
      }
      if (day === 6 && second === 48) {
        assert.match((await checkpoint()).forecast, /In 2 days · Thunderstorm \(Day 8\)/);
        const scheduled = await pitches();
        assert.ok(sounds.stormWarning.every(({ freq }) => scheduled.includes(freq)), "storm warning output");
      }
      if (day === 8) {
        const current = await checkpoint();
        assert.equal(current.weather, "dry_thunder");
        for (const tile of current.campBurns) burningCampTiles.add(tile);
      }
    }
    trace.push(await checkpoint());
    await until(day + 1);
  }

  const end = await checkpoint();
  assert.equal(end.day, 12);
  assert.equal(end.season, trace[0].season);
  assert.equal(new Set(trace.map(({ season }) => season)).size, 4);
  assert.ok(burningCampTiles.size > 0, "Storm must actually light a camp cell");
  assert.ok(!burningCampTiles.has("element:6,16"), "The campfire is protected");
  assert.ok(trace.every(({ hp, fullness }) => hp > 0 && fullness > 0));
  assert.deepEqual(errors, []);
  const audio = await page.evaluate(async () => {
    const { playContextSfx } = await import("/src/game/audio/sfx.ts");
    const diagnostics = {};
    for (const cue of ["coldWarning", "stormWarning", "sanityWhisper"]) {
      const context = new OfflineAudioContext(1, 2 * 48000, 48000);
      playContextSfx(context, context.destination, cue);
      const samples = (await context.startRendering()).getChannelData(0);
      let peak = 0;
      let energy = 0;
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample));
        energy += sample * sample;
      }
      diagnostics[cue] = { peak, rms: Math.sqrt(energy / samples.length) };
    }
    return diagnostics;
  });
  for (const { peak } of Object.values(audio)) assert.ok(peak > 0.02 && peak < 0.5);
  console.table(trace.map(({ day, age, fuel, fullness, hp, temp, wetness, sanity, weather, season }) => ({
    day, second: Math.round(age % daySeconds), season, weather, hp,
    fuel: Math.round(fuel), fullness: Math.round(fullness),
    temp: Math.round(temp), wetness: Math.round(wetness), sanity: Math.round(sanity),
  })));
  console.log({ end, wheat, used, stormTiles: [...burningCampTiles].sort(), audio });
} finally {
  await browser.close();
}
