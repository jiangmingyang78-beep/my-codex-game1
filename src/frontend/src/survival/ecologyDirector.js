import { SimulationClock } from "../core/simulationClock";
import { directorRules, stepDirector } from "../core/tensionDirector";
import { hearth } from "../systems/survival/campProjects";
import { SIZE } from "./config.js";
import { survivalInkState } from "./inkCombat.js";

const sessions = new WeakMap();
const noEvents = [];

export function advanceEcologyDirector(run, seconds, heat) {
  const { survival, player } = run;
  let session = sessions.get(survival);
  if (!session) {
    const telemetry = () => {
      const { coldReference, threatRadiusTiles, threatBudget } = directorRules;
      const radius = threatRadiusTiles * SIZE;
      let threat = 0;
      for (const enemy of run.enemies) {
        if (!(enemy.hp > 0)) continue;
        const d2 =
          (enemy.x - run.player.x) ** 2 + (enemy.y - run.player.y) ** 2;
        if (d2 < radius * radius) threat += 1 - Math.sqrt(d2) / radius;
      }
      return {
        health: run.player.hp / run.maxHealth(),
        fuel: survival.fuel / hearth.capacity,
        cold: 1 - survival.survivalCondition.temperature / coldReference,
        threat: threat / threatBudget,
        ink: survivalInkState(run)?.stage ?? 0,
        shelter: session.heat >= 0.4,
      };
    };
    session = {
      hp: player.hp,
      heat,
      lastHit: false,
      clock: new SimulationClock(undefined, (dt) => {
        const events = session.lastHit
          ? [{ type: "combat.hit", payload: { kind: "hurt" } }]
          : noEvents;
        session.lastHit = false;
        stepDirector(
          survival,
          "survival",
          survival.seed ?? 0,
          dt,
          telemetry,
          events,
        );
      }),
    };
    sessions.set(survival, session);
  }
  session.lastHit ||= player.hp < session.hp;
  session.hp = player.hp;
  session.heat = heat;
  session.clock.advance(seconds);
}
