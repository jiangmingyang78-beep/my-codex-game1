import { resolve } from "node:path";
import { build } from "../../src/frontend/node_modules/vite/dist/node/index.js";
import type { compareTerrain } from "../opaqueTerrainParity.js";
import { expect, test } from "./browser-fixture";

test("lit terrain preserves every diffuse and normal byte without opaque readbacks", async ({ page }) => {
  // Bundle the real renderer in isolation without exposing a debug API in the game.
  const result = await build({
    configFile: false,
    logLevel: "error",
    root: resolve("src/frontend"),
    resolve: { alias: { "@": resolve("src/frontend/src") } },
    build: {
      write: false,
      lib: {
        entry: resolve("tests/opaqueTerrainParity.js"),
        name: "TerrainParity",
        formats: ["iife"],
      },
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  if (!("output" in output)) throw Error("Missing terrain test bundle");
  const entry = output.output.find((part) => part.type === "chunk" && part.isEntry);
  if (!entry || entry.type !== "chunk") throw Error("Missing terrain test entry");
  await page.addScriptTag({ content: entry.code });
  const counts = await page.evaluate(() => {
    const api = (window as Window & {
      TerrainParity: { compareTerrain: typeof compareTerrain };
    }).TerrainParity;
    return api.compareTerrain();
  });
  expect(counts.paired).toBeGreaterThanOrEqual(832);
  expect(counts.fallback).toBe(44);
  console.log("Terrain byte parity", counts);
});
