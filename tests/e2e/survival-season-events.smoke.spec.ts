
import { deserializeWorld, unpackSparse } from "../../src/frontend/src/core/rleSaveCodec";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const sounds = JSON.parse(
  readFileSync(new URL("../../src/frontend/src/data/survivalSfx.json", import.meta.url), "utf8"),
) as Record<"coldWarning" | "stormWarning" | "sanityWhisper", { freq: number }[]>;

const daySeconds = 120 + 72;
type Scenario = "cold-warning" | "storm-warning" | "muted-storm" | "darkness" | "lightning";

// Synthesized voices vary the starting pitch by less than two percent.
const hasPitch = (heard: number[], expected: number) =>
  heard.some((pitch) => Math.abs(pitch - expected) <= expected * 0.02);

async function expectCue(freqs: () => Promise<number[]>, cue: keyof typeof sounds) {
  await expect.poll(async () => {
    const heard = await freqs();
    return sounds[cue].map(({ freq }) => freq).filter((freq) => !hasPitch(heard, freq));
  }).toEqual([]);
}

async function prepareCamp(page: Page, scenario: Scenario) {
  await page.addInitScript(() => {
    const heard: number[] = [];
    Reflect.set(window, "seasonCuePitches", heard);
    const Audio = window.AudioContext ??
      Reflect.get(window, "webkitAudioContext") as typeof AudioContext | undefined;
    if (!Audio) return;
    const pendingPitch = new WeakSet<AudioParam>();
    const { createOscillator, createBiquadFilter } = Audio.prototype;
    Audio.prototype.createOscillator = function () {
      const node = createOscillator.call(this);
      pendingPitch.add(node.frequency);
      return node;
    };
    Audio.prototype.createBiquadFilter = function () {
      const node = createBiquadFilter.call(this);
      pendingPitch.add(node.frequency);
      return node;
    };
    const setValueAtTime = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, at) {
      const result = setValueAtTime.call(this, value, at);
      if (pendingPitch.delete(this)) heard.push(value);
      return result;
    };
  });
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(({ daySeconds, scenario }) => {
    const id = Object.keys(localStorage).find((candidate) =>
      candidate.includes("emberwood-survival-1") && candidate.endsWith("-52"),
    );
    if (!id) throw new Error("The temporary world was not saved");
    const save = JSON.parse(localStorage.getItem(id)!);
    const state = save.survival;
    state.peacefulNight = true;
    state.weather = { weatherId: "clear", remainingSec: 90 };
    state.fuel = 0;
    if (scenario === "darkness") {
      state.age = 160;
      state.survivalCondition.sanity = 66;
      state.survivalCondition.tier = 0;
    } else if (scenario === "lightning") {
      state.age = daySeconds * (7 + 0.22) - 2;
      Object.assign(save.hero, { x: 312, y: 264 });
      state.elements = [];
    } else {
      state.age = daySeconds * (scenario === "cold-warning" ? 1 : 5) - 4;
    }
    localStorage.setItem(id, JSON.stringify(save));
    return id;
  }, { daySeconds, scenario });
  await title.click();
  // An explicit gesture unlocks audio on the restarted page.
  await page.locator("#saveFarm").click();
  if (scenario === "muted-storm") {
    const sound = page.locator("#mute");
    await expect(sound).toHaveAccessibleName("Mute sound");
    await sound.click();
    await expect(sound).toHaveAccessibleName("Unmute sound");
    await expect(sound).not.toHaveAttribute("aria-pressed", /.+/);
  }
  const freqs = () => page.evaluate(() => Reflect.get(window, "seasonCuePitches") as number[]);
  const hasAudio = await page.evaluate(() =>
    Boolean(window.AudioContext ?? Reflect.get(window, "webkitAudioContext")),
  );
  if (!hasAudio) test.info().annotations.push({
    type: "audio capability",
    description: "This browser build has no Web Audio. HUD and gameplay checks still run.",
  });
  return { key, freqs, hasAudio };
}

for (const { scenario, cue, forecast } of [
  { scenario: "cold-warning", cue: "coldWarning", forecast: "In 2 days · Cold wave (Day 4)" },
  { scenario: "storm-warning", cue: "stormWarning", forecast: "In 2 days · Thunderstorm (Day 8)" },
] as const) {
  test("Survival schedules " + scenario + " audio when the two-day forecast begins", async ({ page }) => {
    const { freqs, hasAudio } = await prepareCamp(page, scenario);
    await expect(page.locator("#survivalForecast")).toContainText(forecast, { timeout: 15000 });
    if (hasAudio) await expectCue(freqs, cue);
  });
}

test("The forecast stays visible while Survival warning audio is muted", async ({ page }) => {
  const { freqs } = await prepareCamp(page, "muted-storm");
  await expect(page.locator("#survivalForecast")).toContainText("In 2 days · Thunderstorm (Day 8)", { timeout: 15000 });
  const output = await freqs();
  for (const { freq } of sounds.stormWarning) expect(hasPitch(output, freq)).toBe(false);
  const sound = page.getByRole("button", { name: "Unmute sound", exact: true });
  await sound.focus();
  await sound.press("Space");
  await expect(sound).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mute sound", exact: true })).toBeFocused();
});

test("Low sanity plays the synthesized whisper and the live simulation continues", async ({ page }) => {
  const { freqs, hasAudio } = await prepareCamp(page, "darkness");
  await expect(page.locator("#survivalMindLayer")).toHaveAttribute("data-sanity-tier", "1", { timeout: 15000 });
  if (hasAudio) await expectCue(freqs, "sanityWhisper");
  const fuel = page.locator('#hearthControls button[data-fuel="wood"]');
  await page.locator("#openTech").click();
  await fuel.click();
  await page.locator("#closeTech").click();
  await expect(page.locator("#survivalMindLayer")).toHaveAttribute("data-sanity-tier", "0", { timeout: 12000 });
});

test("Dry lightning reaches the camp even while the player is away from the hearth", async ({ page }) => {
  const { key } = await prepareCamp(page, "lightning");
  await expect(page.locator("#weatherLabel")).toContainText(/Thunderstorm/);
  async function scorchCells() {
    await page.locator("#saveFarm").click();
    const file = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
    const rows = [...unpackSparse(deserializeWorld(file.worldGrid).elements ?? [], 3)];
    return rows.filter(([, , embers]) => embers > 0).map(([x, y]) => ({ x, y }));
  }
  await expect.poll(scorchCells, { timeout: 15000 }).not.toHaveLength(0);
  const burns = await scorchCells();
  expect(burns.every(({ x, y }) => x >= 2 && x <= 16 && y >= 12 && y <= 22)).toBe(true);
  expect(burns).not.toContainEqual({ x: 6, y: 16 });
});
