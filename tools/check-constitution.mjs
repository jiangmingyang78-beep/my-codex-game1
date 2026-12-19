import { isUtf8 } from "node:buffer";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

function read(path) {
  const bytes = readFileSync(new URL("../" + path, import.meta.url));
  if (!isUtf8(bytes)) throw new Error(`Invalid UTF-8 in ${path}`);
  return bytes.toString("utf8").replaceAll("\r\n", "\n");
}

function field(text, pattern, label) {
  const matches = [...text.matchAll(pattern)];
  if (matches.length !== 1) {
    throw new Error(`Expected one ${label}, found ${matches.length}`);
  }
  return matches[0][1];
}

function check() {
  const agents = read("AGENTS.md");
  const charter = read("docs/THEME_CONSTITUTION.md");
  const expectedVersion = field(agents, /^- Constitution version: `([^`]+)`$/gm, "AGENTS.md version");
  const expectedHash = field(agents, /^- Constitution SHA-256 \(UTF-8, LF\): `([^`]+)`$/gm, "AGENTS.md SHA-256");
  // Match the version in the opening blockquote, never the revision table.
  const version = field(charter, /^> \u7248\u672c\uff1a([^\uff5c\s]+)\uff5c/gm, "constitution header version");
  const hash = createHash("sha256").update(charter, "utf8").digest("hex");

  const differences = [];
  for (const [name, expected, actual] of [
    ["version", expectedVersion, version],
    ["SHA-256", expectedHash, hash],
  ]) {
    if (expected !== actual) {
      differences.push(`${name}: AGENTS.md=${expected}, docs/THEME_CONSTITUTION.md=${actual}`);
    }
  }
  if (differences.length) throw new Error(differences.join("\n"));
  console.log(`[constitution] OK ${version} SHA-256 ${hash}`);
}

try {
  check();
} catch (error) {
  console.error(`[constitution] ${error.message}`);
  process.exit(1);
}
