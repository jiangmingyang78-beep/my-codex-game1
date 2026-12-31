import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        index: page("./index.html"),
        past: page("./past.html"),
        present: page("./present.html"),
        future: page("./future.html"),
      },
    },
  },
});
