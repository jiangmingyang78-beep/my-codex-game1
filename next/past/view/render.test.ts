import { describe, expect, it } from "vitest";
import { pastContent } from "../sim/combat/content";
import { DROP_STYLE, ENEMY_STYLE } from "./render";
import { SPRITES } from "./sprites";

/** Card 1.3 acceptance 4: each creature and drop has its own shape. */
describe("creature and drop shapes", () => {
  it("gives every creature and boss a distinct silhouette", () => {
    const ids = [...Object.keys(pastContent.enemies), ...Object.keys(pastContent.bosses)];
    const shapes = ids.map((id) => ENEMY_STYLE[id]?.shape);
    expect(shapes).not.toContain(undefined);
    expect(new Set(shapes).size).toBe(ids.length);
  });

  it("gives every drop a distinct silhouette", () => {
    const ids = Object.keys(pastContent.drops) as (keyof typeof DROP_STYLE)[];
    const shapes = ids.map((id) => DROP_STYLE[id]?.shape);
    expect(shapes).not.toContain(undefined);
    expect(new Set(shapes).size).toBe(ids.length);
  });
});

/** Card 1.4: every sprite map is 16x16 and no two creatures share art. */
describe("pixel sprites", () => {
  it("draws every sprite on a 16x16 grid", () => {
    for (const [id, sprite] of Object.entries(SPRITES)) {
      expect(sprite.rows, id).toHaveLength(16);
      for (const row of sprite.rows) expect(row, id).toHaveLength(16);
    }
  });

  it("gives hero, creatures, bosses and landmarks distinct art", () => {
    const ids = [
      "hero", ...Object.keys(pastContent.enemies), ...Object.keys(pastContent.bosses),
      "lighthouse", "ancient_tree", "dais", "sluice", "mill", "stele", "fire",
    ];
    const art = ids.map((id) => SPRITES[id]?.rows.join("/"));
    expect(art).not.toContain(undefined);
    expect(new Set(art).size).toBe(ids.length);
  });

  it("keeps warm pixels to fire, embers and the lantern", () => {
    const warm = ["fire", "fire_low", "cinder_husk", "summit_pyre_warden", "lighthouse", "hero", "charcoal", "bomb"];
    for (const [id, sprite] of Object.entries(SPRITES)) {
      const usesWarm = sprite.rows.some((row) => row.includes("w") || row.includes("W"));
      if (usesWarm) expect(warm, id).toContain(id);
    }
  });
});
