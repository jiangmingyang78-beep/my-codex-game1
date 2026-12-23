import { readFileSync } from "node:fs";

// Expose only the two indexed sprites. Keep the server filesystem confined to dev-lab.
export function meadowArt() {
  const id = "virtual:meadow-art";
  return {
    name: "meadow-art",
    resolveId(source) {
      if (source === id) return "\0" + id;
    },
    load(source) {
      if (source !== "\0" + id) return;
      const art = ["SnowcuffHare", "RimecrestSkunk"].map((name) => {
        const path = new URL("../src/frontend/src/data/forest" + name + ".json", import.meta.url);
        const { poses, palette } = JSON.parse(readFileSync(path, "utf8"));
        return { poses, palette };
      });
      return "export default " + JSON.stringify(art);
    },
  };
}
