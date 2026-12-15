// SWC misses import("...").T in type positions, and the graph merges duplicate imports.
const {parseSync} = require("@swc/core");
const { readFileSync, readdirSync, statSync } = require("node:fs");
const { posix } = require("node:path");
const baseline = require("./survival-known-violations.json");
const root = "src/frontend/src/";
const typeEdges = [
  ["audio.js", "audio/sfx"],
  ["survivalEntryEcology.js", "textures/survivalRockArt"],
  ["survivalEntryWorld.js", "textures/survivalTreeArt"],
  ["survivalEntryWorld.js", "textures/survivalStructureArt"],
  ["survivalRunContext.d.ts", "textures/fishingSplash"],
  ["terrainSprites.js", "textures/survivalTreeArt"],
  ["terrainSprites.js", "textures/survivalStructureArt"],
  ["treeSprites.js", "textures/survivalTreeArt"],
];

function inspect(file, source, remaining) {
  const timeline = file.startsWith(root + "timeline/");
  if (timeline && (!file.endsWith(".ts") || file.endsWith(".d.ts")))
    throw new Error("no-timeline-to-platform: only implementation .ts files allowed: " + file);
  const ast = parseSync(source, { syntax:"typescript", tsx:file.endsWith("x"), dts:file.endsWith(".d.ts") });
  if (timeline && /<reference\s/.test(source))
    throw new Error("no-timeline-to-platform: ambient reference " + file);
  function check(spec, kind) {
    if (typeof spec !== "string") throw new Error("unresolved import: " + file);
    const target = spec.startsWith("@/") ? posix.normalize(root + spec.slice(2))
      : spec.startsWith(".") ? posix.join(posix.dirname(file),spec) : spec;
    if (timeline) {
      if (!(target.startsWith(root+"timeline/") || (target.startsWith(root+"data/") && target.endsWith(".json"))))
        throw new Error("no-timeline-to-platform: " + file + " -> " + target);
    } else if (target.startsWith(root+"game/")) {
      const key = [kind, file, target.replace(/\.ts$/, "")].join(" ");
      if (!remaining.delete(key)) throw new Error("no-survival-to-game: " + key);
    }
  }
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (timeline && node.type === "Identifier" &&
      ["window","document","localStorage","sessionStorage","OffscreenCanvas","HTMLCanvasElement"].includes(node.value))
      throw new Error("no-timeline-to-platform: " + file + " -> " + node.value);
    if (["ImportDeclaration","ExportAllDeclaration","ExportNamedDeclaration"].includes(node.type) && node.source)
      check(node.source.value,"static");
    if (node.type==="TsImportType") check(node.argument.value,"type");
    if (node.type==="TsExternalModuleReference") check(node.expression.value,"static");
    if (node.type==="CallExpression" && (node.callee.type==="Import" || node.callee.value==="require")) {
      const arg = node.arguments[0]?.expression;
      check(arg?.type==="StringLiteral" ? arg.value : undefined,"dynamic");
    }
    for (const child of Object.values(node)) visit(child);
  }
  visit(ast);
  // JSDoc references are erased by the parser.
  for (const [comment] of source.matchAll(/\/\*\*[\s\S]*?\*\//g))
    for (const [,path] of comment.matchAll(/import\s*\(\s*["']([^"']+)["']/g)) check(path,"type");
}

function checkBoundaries(base) {
  const remaining = new Set(baseline.map(v=>"static "+v.from+" "+v.to.replace(/\.ts$/, "")));
  if (remaining.size !== baseline.length || remaining.size > 37)
    throw new Error("invalid survival baseline");
  remaining.add("dynamic "+root+"survival/main.js "+root+"game/dev/liveDataMirror");
  for (const [from,to] of typeEdges)
    remaining.add("type "+root+"survival/"+from+" "+root+"game/"+to);
  for (const folder of ["survival", "timeline"]) {
    const prefix = root+folder+"/";
    for (const entry of readdirSync(base+"/"+prefix, {recursive:true})) {
      if (folder === "survival" && !/\.[cm]?[jt]sx?$/.test(entry)) continue;
      if (folder === "timeline" && !statSync(base+"/"+prefix+entry).isFile()) continue;
      const file = prefix+entry.replaceAll("\\","/");
      inspect(file,readFileSync(base+"/"+file,"utf8"),remaining);
    }
  }
  if (remaining.size) throw new Error("Shrink stale baseline entries: "+[...remaining].join(", "));
}
module.exports = { checkBoundaries, inspect };
