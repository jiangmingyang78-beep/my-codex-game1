import { describe, expect, it } from "vitest";
import { createRng, hashString, nextRandom } from "./rng";

describe("createRng", () => {
  it("returns the pinned first values for seed 6047", () => {
    const rng = createRng(6047);
    expect([rng(), rng(), rng(), rng()]).toEqual([
      0.5887491109315306, 0.6655601812526584, 0.12758082547225058, 0.9450788269750774,
    ]);
  });

  it("is deterministic for the same seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe("nextRandom", () => {
  it("advances the saved state deterministically", () => {
    const first = nextRandom(6047);
    const again = nextRandom(6047);
    expect(first).toEqual(again);
    expect(first.value).toBe(0.5887491109315306);
    expect(nextRandom(first.state).value).toBe(0.6655601812526584);
  });
});

describe("hashString", () => {
  it("returns the pinned hash for 'past'", () => {
    expect(hashString("past")).toBe(2189065757);
  });
});
