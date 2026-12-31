import { describe, expect, it } from "vitest";
import { Biome } from "../../shared/contracts";
import { landTile } from "./tileChoice";

describe("landTile", () => {
  it("snow and alpine keep their tile regardless of tree density", () => {
    expect(landTile(Biome.Snow, 255)).toBe(3);
    expect(landTile(Biome.Alpine, 255)).toBe(3);
    expect(landTile(Biome.Snow, 0)).toBe(3);
  });

  it("forest by density above 170, or by conifer/broadleaf biome", () => {
    expect(landTile(Biome.Meadow, 171)).toBe(4);
    expect(landTile(Biome.Meadow, 170)).toBe(0);
    expect(landTile(Biome.Conifer, 0)).toBe(4);
    expect(landTile(Biome.Broadleaf, 0)).toBe(4);
    expect(landTile(Biome.Meadow, 0)).toBe(0);
  });
});
