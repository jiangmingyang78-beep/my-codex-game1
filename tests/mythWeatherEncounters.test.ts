import assert from "node:assert/strict";
import test from "node:test";
import { climateForDay } from "@/core/cyclePressureSystem";
import {
  applyFolkloreWeather,
  currentFolklore,
  selectFolkloreWeather,
} from "@/systems/myth/folkloreWeather";
import { foxLanternTracks, settleFolkloreEncounter, settleMythSite } from "@/systems/myth/mythEncounters";
import { readMythState } from "@/systems/myth/mythState";
import { createSurvivalWorld } from "@/systems/survival/survivalWorldGen";
import { createWeatherState, getWeatherModifiers } from "@/systems/survival/weatherSystem";

const context = {
  seed: 52, generation: 6, day: 1, age: 30, season: "mild", hazard: false,
  phase: "day", baseWeather: "clear", shore: false, festival: false,
  sanity: 80, auspicious: false,
};

test("folklore weather is generation-gated, applies local effects, and yields to forced disasters", () => {
  for (const day of [4, 8]) assert.ok(climateForDay(day).hazard);
  for (const [id, patch] of [
    ["kitsune_sunshower", {}],
    ["vadavagni_mist", { season: "winter", shore: true }],
    ["indra_downpour", { season: "monsoon" }],
    ["auspicious_snow", { season: "winter" }],
    ["hyakki_mist", { phase: "night", festival: true }],
  ] as const) {
    const myth = readMythState();
    assert.equal(selectFolkloreWeather(myth, { ...context, ...patch, generation: 5 }, () => 0), undefined);
    assert.equal(selectFolkloreWeather(myth, { ...context, ...patch, hazard: true }, () => 0), undefined);
    const active = selectFolkloreWeather(myth, { ...context, ...patch }, () => 0)!;
    assert.equal(active.id, id);
    const mods = getWeatherModifiers(createWeatherState(52));
    applyFolkloreWeather(mods, active);
    assert.equal(mods.name, active.name);
    assert.ok(mods.tintAlpha >= active.effect.tintAlpha);
    const loaded = readMythState(JSON.parse(JSON.stringify(myth)));
    assert.equal(currentFolklore(loaded, 31)?.id, id);
    assert.equal(currentFolklore(loaded, 300), undefined);
    assert.equal(selectFolkloreWeather(loaded, { ...context, ...patch, age: 300 }, () => 0), undefined);
  }
});

test("site and daily folklore choices pay their costs and cannot replay after a reload", () => {
  const myth = readMythState();
  const stock = { water: 1, wheat: 2, ofuda: 1 };
  const site = "hanba_staff@2,1";
  assert.equal(settleMythSite(myth, stock, "hanba_staff", site, false)?.loot, undefined);
  assert.equal(stock.water, 1);
  assert.deepEqual(settleMythSite(myth, stock, "hanba_staff", site, true)?.loot, { firewash_fiber: 1, wood: 1 });
  assert.equal(stock.water, 0);
  assert.deepEqual(settleMythSite(myth, stock, "jingwei_silt", "jingwei_silt@2,2", false)?.loot, { xirang_silt: 3 });

  const visit = { ...context, x: 0, y: 0, light: false, daring: false, trueClue: true };
  assert.ok(settleFolkloreEncounter(myth, stock, "agni_flicker", visit)?.loot?.homa_ghee);
  assert.equal(stock.wheat, 1);
  assert.ok(settleFolkloreEncounter(myth, stock, "kitsune_parade", visit)?.loot?.kitsunebi_dust);
  assert.ok(settleFolkloreEncounter(myth, stock, "samudra_pool", {
    ...visit, season: "winter", daring: true,
  })?.loot?.soma_dew);
  assert.ok(settleFolkloreEncounter(myth, stock, "yuki_knock", { ...visit, season: "winter" })?.loot?.yuki_marrow);
  assert.equal(stock.ofuda, 0);
  const replay = readMythState(JSON.parse(JSON.stringify(myth)));
  assert.equal(settleMythSite(replay, stock, "hanba_staff", site, true)?.loot, undefined);
  assert.equal(settleFolkloreEncounter(replay, stock, "agni_flicker", visit), null);
  assert.equal(foxLanternTracks(52, 1).filter((trail) => trail.genuine).length, 1);
});

test("generation six places mythology sites after the established sites", () => {
  const existing = createSurvivalWorld(52, 1, true, 5).encounters;
  const expansion = createSurvivalWorld(52, 1, true, 6).encounters;
  assert.deepEqual(expansion.slice(0, existing.length), existing);
  assert.ok(expansion.some((site) => site.templateId === "hanba_staff"));
  assert.ok(expansion.some((site) => site.templateId === "jingwei_silt"));
});
