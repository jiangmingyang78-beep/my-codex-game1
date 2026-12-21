import assert from "node:assert/strict";
import { test } from "node:test";
import wolf from "@/data/forms/wolf.json";
import { createScentField } from "@/features/forestEdge/sim/scentField";
import { WolfScentCard } from "@/features/forestEdge/view/WolfScentCard";
import {
  paintWolfScent,
  scentLayers,
  territoryThreshold,
  traceTerritory,
} from "@/features/forestEdge/view/wolfScentPainter";
import { wolfScentText } from "@/features/forestEdge/view/wolfScentText";
import { initialEcology } from "@/timeline/projections/futureEcology";
import { wolfEcology } from "@/timeline/projections/wolfEcology";

test("disabled wolf returns null before replay or Canvas access", () => {
  assert.equal(
    WolfScentCard({
      flags: { wolf: false },
      history: [],
      scentField: createScentField(),
    }),
    null,
  );
});

test("overlapping species retain distinct colors and marks as scents age", () => {
  assert.deepEqual(
    scentLayers.map((l) => l.kind),
    ["deer", "human", "wolf"],
  );
  for (const key of ["color", "texture"] as const)
    assert.equal(new Set(scentLayers.map((l) => l[key])).size, 3);

  const field = createScentField({ width: 1, height: 1, retention: 0.5 });
  const range = wolfEcology({ wolf: true }, initialEcology("cedar"));
  assert.ok(range);
  const draws: { color: string; alpha: number; rect: number[] }[] = [];
  const ctx = {
    globalAlpha: 1,
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt" as CanvasLineCap,
    fillStyle: "",
    fillRect(...rect: number[]) {
      draws.push({ color: this.fillStyle, alpha: this.globalAlpha, rect });
    },
    save() {},
    restore() {},
    beginPath() {},
    arc() {},
    fill() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
  };
  function paint() {
    draws.length = 0;
    paintWolfScent(ctx, field, range);
    return scentLayers.map(({ color }) =>
      draws.filter((d) => d.color === color),
    );
  }
  for (const { kind } of scentLayers) field.deposit(kind, 0, 0, 1);
  const fresh = paint();
  assert.equal(
    new Set(
      fresh.map((layer) =>
        JSON.stringify(layer.slice(1).map((d) => d.rect.slice(2))),
      ),
    ).size,
    3,
  );
  field.step(1);
  const older = paint();
  for (const [i, layer] of older.entries()) {
    assert.ok(layer[1].alpha < fresh[i][1].alpha);
    assert.equal(layer[0].alpha, fresh[i][0].alpha);
    field.deposit(scentLayers[i].kind, 0, 0, 1);
  }
  for (const [i, layer] of paint().entries())
    assert.ok(layer[0].alpha > older[i][0].alpha);
});

test("contours separate mask cells from empty cells, holes and exterior", () => {
  const field = createScentField({ width: 4, height: 3 });
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++)
      if (x !== 1 || y !== 1) field.deposit("wolf", x, y, (x + 1) / 4);
  field.deposit("human", 1, 1, 1);
  for (const threshold of [territoryThreshold, 0.5, 1]) {
    const mask = field.territoryMask(threshold);
    const inside = (x: number, y: number) =>
      x >= 0 && x < 4 && y >= 0 && y < 3 && mask[y * 4 + x];
    const expected: string[] = [];
    for (let y = 0; y <= 3; y++) {
      for (let x = 0; x <= 4; x++) {
        if (inside(x, y) !== inside(x - 1, y))
          expected.push([x, y, x, y + 1].join());
        if (inside(x, y) !== inside(x, y - 1))
          expected.push([x, y, x + 1, y].join());
      }
    }
    const actual: string[] = [];
    traceTerritory(
      field,
      (x, y, a, b) => {
        actual.push((x > a || y > b ? [a, b, x, y] : [x, y, a, b]).join());
      },
      threshold,
    );
    assert.deepEqual(actual.sort(), expected.sort());
  }
});

test("both languages retain the two traces without metrics or verdicts", () => {
  for (const lang of ["en", "zh"] as const) {
    const copy = wolfScentText[lang];
    for (const era of ["past", "future"] as const)
      assert.ok(copy[era].includes(wolf.traces[era][lang]));
    const text = Object.values(copy).join(" ");
    assert.doesNotMatch(
      text,
      /\p{N}|%|territoryCover|deerDensity|wolfDensity/iu,
    );
    assert.doesNotMatch(
      text,
      /\b(good|bad|evil|greedy|foolish|wise|guilty|should|because|therefore|reward|punishment)\b|好|坏|善恶|应该|罪|拯救者|破坏者|所以|因此|奖|惩/i,
    );
  }
});

test("128×128 session step benchmark separates diffusion ticks", (t) => {
  const field = createScentField();
  assert.equal(field.width * field.height, 128 * 128);
  for (const { kind } of scentLayers)
    for (let y = 0; y < field.height; y++)
      for (let x = 0; x < field.width; x++)
        field.deposit(kind, x, y, 1 + ((x + y) % 7));
  const normal: number[] = [];
  const diffusion: number[] = [];
  for (let tick = 1; tick <= 960; tick++) {
    const start = performance.now();
    field.step(tick);
    const ms = performance.now() - start;
    if (tick > 160) (tick % 8 ? normal : diffusion).push(ms);
  }
  for (const [name, samples] of Object.entries({ normal, diffusion })) {
    samples.sort((a, b) => a - b);
    const mean = samples.reduce((a, b) => a + b) / samples.length;
    const p95 = samples[Math.ceil(samples.length * 0.95) - 1];
    t.diagnostic(
      `128×128 ${name} n=${samples.length} mean=${mean.toFixed(4)} ms p95=${p95.toFixed(4)} ms (target <1 ms)`,
    );
    assert.ok(Number.isFinite(mean) && mean > 0);
  }
});
