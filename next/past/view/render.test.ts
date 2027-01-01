import { describe, expect, it } from "vitest";
import { pastContent } from "../sim/combat/content";
import { DROP_STYLE, ENEMY_STYLE } from "./render";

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
