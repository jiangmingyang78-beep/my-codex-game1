import { describe, expect, it } from "vitest";
import { pastContent } from "../sim/combat/content";
import { DROP_STYLE, ENEMY_STYLE, VIEW_COLOURS } from "./render";
import { SPRITES, TILE_COLOURS } from "./sprites";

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

  // Warm = red/orange/yellow hue with real saturation, judged on the
  // actual palette colours a sprite paints (not the map characters),
  // plus the tile and non-sprite view palettes. Near-white text and
  // cold greys stay under the saturation bar.
  it("keeps warm colours to fire, embers and the lantern", () => {
    const isWarm = (colour: string | number): boolean => {
      const hex = typeof colour === "number" ? colour : parseInt(colour.slice(1), 16);
      const r = ((hex >> 16) & 0xff) / 255;
      const g = ((hex >> 8) & 0xff) / 255;
      const b = (hex & 0xff) / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max === min) return false;
      const lightness = (max + min) / 2;
      const saturation = (max - min) / (1 - Math.abs(2 * lightness - 1));
      let hue = 0;
      if (max === r) hue = ((g - b) / (max - min)) % 6;
      else if (max === g) hue = (b - r) / (max - min) + 2;
      else hue = (r - g) / (max - min) + 4;
      hue = ((hue * 60) + 360) % 360;
      return saturation > 0.12 && (hue <= 70 || hue >= 330);
    };
    const warmSprites = [
      "fire", "fire_low", "cinder_husk", "summit_pyre_warden",
      "lighthouse", "hero", "charcoal", "bomb",
    ];
    for (const [id, sprite] of Object.entries(SPRITES)) {
      const painted = new Set<string>();
      for (const row of sprite.rows)
        for (const char of row) if (sprite.palette[char]) painted.add(sprite.palette[char]);
      for (const colour of painted)
        if (isWarm(colour)) expect(warmSprites, `${id} paints ${colour}`).toContain(id);
    }
    for (const [name, colour] of Object.entries(TILE_COLOURS))
      expect(isWarm(colour), `tile ${name} ${colour}`).toBe(false);
    for (const [name, colour] of Object.entries(VIEW_COLOURS))
      if (isWarm(colour)) expect(["fireShot", "fireRing"], `view ${name}`).toContain(name);
    for (const [id, style] of Object.entries({ ...ENEMY_STYLE, ...DROP_STYLE }))
      if (isWarm(style.color)) expect(["cinder_husk"], `style ${id}`).toContain(id);
  });
});
