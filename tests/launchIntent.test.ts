import assert from "node:assert/strict";
import test from "node:test";
import { launchIntent, worldUrl } from "@/adapters/launchIntent";
import { pastAdapter } from "@/adapters/pastAdapter";
import { futureAdapter } from "@/adapters/futureAdapter";
import { encodeRun } from "@/core/runArchive";
import { createRun } from "@/core/run";

const base = "https://example.test/games/emberwood/";
const intent = (suffix: string) => launchIntent(new URL(suffix, base));

test("legacy routes never create a timeline and do not consume query-only transaction hints", () => {
  for (const [path, entry] of [
    ["", "home"], ["index.html", "home"], ["#adventure", "adventure"],
    ["?launch=direct_legacy&mode=adventure", "adventure"],
    ["survival.html?renderer=canvas", "survival"],
    ["forest-edge.html?txId=ignored", "forest"],
  ]) assert.deepEqual(intent(path), { kind: "direct_legacy", entry });
  assert.deepEqual(intent("?launch=new_world&worldId=old"), { kind: "new_world" });
  assert.deepEqual(intent("?launch=eternal"), { kind: "eternal" });
});

test("Pages keeps the project directory and drops stale tickets on all routes", () => {
  for (const [shard, path] of [
    ["adventure", ""], ["survival", "survival.html"], ["forest", "forest-edge.html"],
  ] as const) {
    const url = worldUrl(shard, "abc", "continue", base + "forest-edge.html?txId=old#old");
    assert.equal(url.href, base + path + "?launch=continue&worldId=abc");
  }
  assert.deepEqual(intent("?launch=continue&worldId=abc&txId=t&ticket=n&expectedRev=42"), {
    kind: "continue", worldId: "abc", transfer: { txId: "t", ticket: "n", expectedRev: 42 },
  });
});

test("adapters reject a different body or invalid coordinates before accepting a frame", () => {
  const hero = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
  const deer = { era: "future", kind: "deer" } as const;
  const adventure = createRun({ seed: 38, heroId: hero.heroId });
  const past = encodeRun(adventure, 123, true);
  const future = futureAdapter.create();
  assert.equal(pastAdapter.inspect(past, hero).hp, adventure.hero.hp);
  assert.throws(() => pastAdapter.inspect(past, { ...hero, heroId: "gale_smith" }));
  assert.throws(() => pastAdapter.inspect(past, deer));
  assert.throws(() => futureAdapter.inspect(future, hero));
  adventure.hero.x = -100;
  assert.throws(() => pastAdapter.inspect(encodeRun(adventure, 123, true), hero));
  const forest = JSON.parse(future);
  forest.player.x = -1;
  assert.throws(() => futureAdapter.inspect(JSON.stringify(forest), deer));
});
