import assert from "node:assert/strict";
import { test } from "node:test";
import { gateStatus } from "@/features/forestEdge/sim/cavern";
import { advance } from "@/features/forestEdge/sim/ecology";
import { entranceForecast } from "@/features/forestEdge/sim/guidance";
import { balance, freshForest } from "@/features/forestEdge/sim/state";
import { route } from "@/features/forestEdge/sim/terrain";
import { geography } from "@/features/forestEdge/sim/waterState";

test("Cavern clock forecast matches each old step across dusk, midnight and tide changes", () => {
  const template = freshForest();
  advance(template, balance.dusk - template.minute);
  assert.ok(template.night);
  let compared = 0;
  let crossed = 0;
  let steps = 0;
  for (const day of [1, 4, 7, 8]) {
    for (const layer of ["low", "high"] as const) {
      const gate = geography.chamber[layer].bank;
      for (const start of [
        geography.chamber.high.bank,
        gate,
        { x: 7, y: 16 },
      ]) {
        const state = freshForest();
        state.day = day;
        state.player = start;
        const path = route(state, start, gate);
        assert.ok(path);
        for (let minute = balance.dawn; minute < balance.dayEnd; minute++) {
          state.minute = minute;
          state.night = minute < balance.dusk ? null : template.night;
          state.water.chamber.rope = minute % 2 === 0;
          let arrival = minute;
          let next = day;
          let night = !!state.night;
          for (const _step of path) {
            steps++;
            arrival += balance.walkMinutes;
            night ||= arrival >= balance.dusk;
            if (arrival >= balance.dayEnd) {
              arrival = balance.dawn;
              next++;
            }
          }
          assert.deepEqual(
            entranceForecast(state, layer),
            {
              day: next,
              minute: arrival,
              night,
              reason: gateStatus(state, layer, next),
            },
            `${layer} from ${start.x},${start.y}, day ${day} at ${minute}`,
          );
          compared++;
          if (next !== day) crossed++;
        }
      }
    }
  }
  assert.equal(compared, 24 * (balance.dayEnd - balance.dawn));
  assert.ok(crossed > 0);
  assert.ok(steps > 100_000);
});
