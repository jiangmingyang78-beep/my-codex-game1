import assert from "node:assert/strict";
import { createWeatherState, tickWeather } from "@/systems/survival/weatherSystem";
import { it } from "./fixtures/it";

it("weather transitions preserve order, exclusions and draw count", () => {
  function sample(draw: number, rain: number, excluded: string[]) {
    const state = createWeatherState(72);
    state.remainingSec = 0;
    let calls = 0;
    const rng = () => (++calls === 1 ? draw : 0.5);
    tickWeather(state, 0.01, 1, rng, { rain, scheduled: new Set(excluded) });
    assert.equal(calls, 2);
    return state.weatherId;
  }

  assert.equal(sample(0, 1, []), "clear");
  assert.equal(sample(0.5, 1, []), "light_snow");
  assert.equal(sample(0.99, 1, []), "ember_rain");
  assert.equal(sample(0.99, 0, []), "light_snow");
  assert.equal(sample(0.99, 1, ["ember_rain"]), "light_snow");
  assert.equal(sample(0.5, 0, ["clear", "light_snow"]), "clear");
});
