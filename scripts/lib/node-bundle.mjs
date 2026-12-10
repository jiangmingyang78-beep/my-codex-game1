import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const fromVite = createRequire(realpathSync(
  new URL("../../src/frontend/node_modules/vite/package.json", import.meta.url),
));
const load = (id) => import(pathToFileURL(fromVite.resolve(id)));

export async function loadNodeBundle(input, plugins = []) {
  const { rolldown } = await load("rolldown");
  const bundle = await rolldown({
    cwd: root,
    input,
    platform: "node",
    resolve: { alias: { "@": root + "src/frontend/src" } },
    transform: { define: { "import.meta.env": JSON.stringify({ DEV: false, SSR: true }) } },
    plugins,
  });
  try {
    const { output: [chunk] } = await bundle.generate({ format: "esm", codeSplitting: false });
    return await import("data:text/javascript;base64," + Buffer.from(chunk.code).toString("base64"));
  } finally {
    await bundle.close();
  }
}

export async function sourceParser() {
  const { parseAst } = await load("rolldown/parseAst");
  return (file, source) => parseAst(source, {
    lang: file.endsWith(".tsx") ? "tsx" : file.endsWith(".ts") ? "ts"
      : file.endsWith(".jsx") ? "jsx" : "js",
  }, file);
}
