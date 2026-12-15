import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { drawOmenField } from "@/survival/omenPixels.js";

const domains = ["LeyLine", "CloudQi", "Celestial", "Starlight"];

function makeScene(commands) {
  const ctx = {
    fillStyle: "",
    save() {
      commands.push(["save"]);
    },
    restore() {
      commands.push(["restore"]);
    },
    translate(x, y) {
      commands.push(["translate", x, y]);
    },
    fillRect(...args) {
      commands.push([ctx.fillStyle, ...args]);
    },
  };
  const journal = {
    day: 1,
    facilities: Object.fromEntries(
      domains.map((id, i) => [id, { x: 7 + i * 2, y: 15, level: (i % 3) + 1 }]),
    ),
    sites: [],
    discoveries: [],
    synergies: ["StarVein"],
    field: {
      ridge: { tracks: Object.fromEntries(domains.map((id) => [id, {}])) },
    },
  };
  const site = {
    id: "ridge",
    x: 4,
    y: 17,
    rune: 3,
    window: 1,
    decoy: { x: 18, y: 12 },
    water: { x: 5, y: 18 },
  };
  return {
    journal,
    site,
    run: {
      ctx,
      camera: { x: 32, y: 64 },
      player: { x: 172, y: 250 },
      survival: { omens: journal },
    },
  };
}

function renderCases(draw, commands) {
  const { journal, site, run } = makeScene(commands);
  for (const hasSite of [false, true]) {
    journal.sites = hasSite ? [site] : [];
    for (const domain of domains) {
      for (const reducedMotion of [false, true]) {
        for (let frame = 0; frame < 6; frame++) {
          run.tick = frame / 4;
          run.reducedMotion = reducedMotion;
          const ui = { domain, pos: { x: 7 + frame, y: 16 - frame } };
          draw(run, ui, {
            season: "mild",
            night: frame > 2,
            window: frame % 3,
            fraction: frame / 6,
          });
        }
      }
    }
  }
}

test("Omen directional cues keep the pre-change ordered paint commands", () => {
  const commands = [];
  renderCases(drawOmenField, commands);
  assert.equal(
    createHash("sha256").update(JSON.stringify(commands)).digest("hex"),
    "2503d31bf320f1a22ad480c1b8f342a3dd75419aff66e2e57a2c947a93334c0a",
  );
});

test("non-directional instruments and their active track skip unused bearings", (t) => {
  const { journal, site, run } = makeScene([]);
  journal.sites = [site];
  const atan2 = t.mock.method(Math, "atan2");
  const cos = t.mock.method(Math, "cos");
  const sin = t.mock.method(Math, "sin");
  const time = { season: "mild", night: true, window: 1, fraction: 0.75 };
  const pos = { x: 10, y: 16 };
  for (let frame = 0; frame < 24; frame++) {
    run.tick = frame / 4;
    drawOmenField(run, { domain: "Starlight", pos }, time);
  }
  assert.equal(atan2.mock.callCount(), 48);
  assert.equal(cos.mock.callCount(), 96);
  assert.equal(sin.mock.callCount(), 48);

  drawOmenField(run, { domain: "CloudQi", pos }, time);
  assert.equal(atan2.mock.callCount(), 51);
  assert.equal(cos.mock.callCount(), 101);
  assert.equal(sin.mock.callCount(), 51);

  journal.sites = [];
  drawOmenField(run, { domain: "LeyLine", pos }, time);
  assert.equal(atan2.mock.callCount(), 51);
  assert.equal(cos.mock.callCount(), 103);
  assert.equal(sin.mock.callCount(), 51);
});
