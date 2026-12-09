import assert from "node:assert/strict";
import test from "node:test";
import { readSurvivalCondition } from "@/core/survivalCouplingSystem";
import { provisionProblem } from "@/survival/provisionEffects.js";

test("A hot provision only explains retained protection when it cannot help", () => {
  const provision = { health: 1, warmth: 30 };
  const survival = {
    cozyMode: true,
    age: 10.25,
    warmUntil: 70,
    temperature: 100,
    hunger: 100,
    shivering: false,
    warmRestSec: 0,
    survivalCondition: readSurvivalCondition(),
  };
  const check = (hp = 6) => provisionProblem(provision, survival, { hp }, "driedHerb");
  assert.equal(check(), "No recovery. Cold resistance won't extend (60 s left).");
  assert.equal(check(5), "");
  survival.warmUntil = 40.25;
  assert.equal(check(), "No recovery. Cold resistance won't extend (30 s left).");
  survival.warmUntil -= 0.01;
  assert.equal(check(), "");
  survival.warmUntil = 70;
  survival.shivering = true;
  assert.equal(check(), "");
  assert.equal(survival.shivering, true);
});
