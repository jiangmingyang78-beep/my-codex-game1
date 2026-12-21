import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { BirdCanopyCard } from "@/features/forestEdge/view/BirdCanopyCard";
import { birdCanopy, locateBird, perches, postures } from "@/features/forestEdge/view/birdCanopyPainter";
import { canopyText } from "@/features/forestEdge/view/birdCanopyText";
import { initialEcology } from "@/timeline/projections/futureEcology";

// The frontend workspace owns React. Render with the same instance as the card.
const frontend = createRequire(new URL("../src/frontend/package.json", import.meta.url));
const { createElement } = frontend("react");
const { renderToStaticMarkup } = frontend("react-dom/server");
const flags = { bird: true };
const seed = initialEcology("cedar");

function sample(cover: number) {
  return { ...seed, zones: { ...seed.zones, valley: { cover, traces: 0 } } };
}

test("no bird panel by default or with the flag off", () => {
  assert.equal(birdCanopy({ bird: false }, seed), null);
  for (const flags of [undefined, { bird: false }]) {
    assert.equal(renderToStaticMarkup(createElement(BirdCanopyCard, { flags, snapshot: seed })), "");
  }
});

test("all continuity values select the projected route and retain both human traces", () => {
  for (let cover = 0; cover <= 100; cover++) {
    const snapshot = sample(cover);
    const route = cover >= 50 ? ["ridge", "grove", "valley"]
      : cover ? ["ridge", "edge", "valley"] : ["ridge", "valley"];
    const points = cover >= 50 ? "76,48 130,24 184,48"
      : cover ? "76,48 130,76 184,48" : "76,48 184,48";
    for (const posture of postures) {
      const scene = birdCanopy(flags, snapshot, posture);
      assert.ok(scene);
      assert.deepEqual(scene.route, route);
      assert.equal(scene.points, points);
      assert.deepEqual(scene.landmarks, ["lighthouse", "stoneRing"]);
    }
    for (const lang of ["en", "zh"] as const) {
      const html = renderToStaticMarkup(createElement(BirdCanopyCard, { snapshot, flags, lang }));
      assert.ok(html.includes(`points="${points}"`));
      for (const id of ["lighthouse", "stoneRing"]) {
        assert.match(html, new RegExp(`<path data-landmark="${id}" d="M`));
      }
      assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
      assert.ok(html.includes(canopyText[lang].perched));
      const english = lang === "en";
      assert.match(html, english ? /eastern beacon/ : /东端灯塔/);
      assert.match(html, english ? /stone ring/ : /石圈/);
      if (cover === 0) {
        assert.match(html, english ? /flock flies straight from the ridge to the valley/ : /鸟群从山脊直飞山谷/);
        assert.doesNotMatch(html, /treetops|树冠/);
      } else {
        assert.ok(html.includes(canopyText[lang].future));
      }
      assert.doesNotMatch(html.replace(/<[^>]+>/g, ""), /\d|cover|canopyContinuity/i);
    }
  }
});

test("the branch and both perches use the frost border token", () => {
  const html = renderToStaticMarkup(createElement(BirdCanopyCard, { snapshot: sample(0), flags }));
  assert.equal(html.match(/fill="oklch\(var\(--border\)\)"/g)?.length, 1 + perches.length);
});

test("every integer point on or inside each perch radius snaps only when perched", () => {
  for (const perch of perches) {
    for (let dx = -5; dx <= 5; dx++) {
      for (let dy = -5; dy <= 5; dy++) {
        const point = { x: perch.x + dx, y: perch.y + dy };
        const valid = dx * dx + dy * dy <= 16;
        assert.deepEqual(locateBird("perched", point), valid
          ? { ...perch, snapped: true } : { ...point, snapped: false });
        for (const mode of ["low", "high"] as const) {
          assert.deepEqual(locateBird(mode, point), { ...point, snapped: false });
        }
      }
    }
    assert.equal(locateBird("perched", { ...perch, x: perch.x + 4.001 }).snapped, false);
  }
});

test("outliers and nonfinite inputs never land or clip the silhouette", () => {
  const values = [-Infinity, -1, 0, 10, 98, 108, 230, 240, 1e9, Infinity, NaN];
  for (const x of values) for (const y of values) for (const posture of postures) {
    const p = locateBird(posture, { x, y });
    assert.ok(p.x >= 10 && p.x <= 230 && p.y >= 10 && p.y <= 98);
    assert.equal(p.snapped, false);
  }
  assert.deepEqual(locateBird("low", { x: 241, y: -1 }), { x: 230, y: 10, snapped: false });
});

test("both languages describe traces and wind cues without ratings or readings", () => {
  for (const t of Object.values(canopyText)) {
    assert.match(t.past, /singed|焦痕/);
    assert.match(t.future, /flock|鸟群/);
    assert.match(t.wind, /no wind reading|没有风向读数/);
    assert.doesNotMatch(Object.values(t).join(" "),
      /\d|%|cover|canopyContinuity|good|bad|better|worse|success|fail|reward|punish|should|because|therefore|greedy|foolish|wise|guilty|好|坏|优|劣|成功|失败|奖励|惩罚|应该|所以|因此|罪|拯救者|破坏者/i);
  }
});

test("changing height and returning to the branch leaves the snapshot intact", () => {
  const snapshot = sample(49);
  const before = structuredClone(snapshot);
  const start = birdCanopy(flags, snapshot);
  assert.ok(start?.position.snapped);
  const heights = [...postures, "perched" as const].map((mode) => {
    const scene = birdCanopy(flags, snapshot, mode);
    assert.ok(scene);
    assert.deepEqual(snapshot, before);
    assert.deepEqual(scene.route, start.route);
    return scene.position.y;
  });
  assert.deepEqual(heights, [76, 48, 18, 76]);
  assert.deepEqual(birdCanopy(flags, snapshot, "perched"), start);
});
