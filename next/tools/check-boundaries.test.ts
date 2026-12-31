import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkSource, checkTree, collectFiles } from "./check-boundaries.mjs";

describe("rule 1: sim/shared must not import engines or hex-world", () => {
  it("rejects a static engine import in shared code", () => {
    const violations = checkSource("shared/atlas.ts", 'import * as THREE from "three";');
    expect(violations).toHaveLength(1);
    expect(violations[0]?.line).toBe(1);
  });

  it("rejects export-from and dynamic import of banned packages in sim code", () => {
    expect(checkSource("past/sim/combat.ts", 'export { Scene } from "phaser";')).toHaveLength(1);
    expect(
      checkSource("future/sim/herd.ts", 'const hex = await import("../vendor/hex-world/src/index");'),
    ).toHaveLength(1);
    expect(checkSource("present/sim/farm.ts", 'import React from "react";')).toHaveLength(1);
  });

  it("allows engine imports in view and shared/platform code", () => {
    expect(checkSource("past/view/main.ts", 'import Phaser from "phaser";')).toEqual([]);
    expect(checkSource("present/view/main.ts", 'import * as THREE from "three";')).toEqual([]);
    expect(checkSource("shared/platform/loadAtlas.ts", 'import * as THREE from "three";')).toEqual(
      [],
    );
    expect(checkSource("shared/rng.ts", 'import { hashString } from "./hash";')).toEqual([]);
  });
});

describe("rule 2: eras must not import each other", () => {
  it("rejects a cross-era import", () => {
    const violations = checkSource(
      "past/view/main.ts",
      'import { farm } from "../../present/sim/farm";',
    );
    expect(violations).toHaveLength(1);
  });

  it("allows same-era and shared imports", () => {
    expect(
      checkSource("past/view/main.ts", 'import { combat } from "../sim/combat";'),
    ).toEqual([]);
    expect(
      checkSource("future/view/main.ts", 'import { createRng } from "../../shared/rng";'),
    ).toEqual([]);
  });
});

describe("rule 3: sim/shared must not use ambient randomness or time", () => {
  it("rejects Math.random, Date.now, new Date and performance in sim code", () => {
    const source = [
      "const a = Math.random();",
      "const b = Date.now();",
      "const c = new Date();",
      "const d = performance.now();",
    ].join("\n");
    const violations = checkSource("present/sim/clock.ts", source);
    expect(violations.map((violation) => violation.line)).toEqual([1, 2, 3, 4]);
  });

  it("allows ambient time in view code and in sim tests", () => {
    expect(checkSource("past/view/main.ts", "const t = performance.now();")).toEqual([]);
    expect(checkSource("past/sim/combat.test.ts", "const a = Math.random();")).toEqual([]);
    expect(checkSource("shared/rng.ts", "export const seed = 6047;")).toEqual([]);
  });
});

describe("comments and literals are not code", () => {
  it("ignores banned names in comments and string literals", () => {
    expect(checkSource("shared/atlas.ts", '// never import "three" here')).toEqual([]);
    expect(checkSource("shared/t.ts", "// we never touch performance.now()")).toEqual([]);
    expect(checkSource("shared/t.ts", "const s = 'import \"three\"';")).toEqual([]);
    expect(checkSource("shared/t.ts", "/* import \"react\" */ const x = 1;")).toEqual([]);
    expect(checkSource("shared/t.ts", "const s = `Math.random()`;")).toEqual([]);
  });

  it("still sees code inside template expressions", () => {
    expect(checkSource("shared/t.ts", "const s = `${Math.random()}`;")).toHaveLength(1);
  });

  it("rejects non-literal dynamic import in sim/shared code", () => {
    expect(checkSource("past/sim/x.ts", "await import(p)")).toHaveLength(1);
    expect(checkSource("shared/t.ts", "await import(`three-${name}`)")).toHaveLength(1);
    expect(checkSource("past/view/main.ts", "await import(p)")).toEqual([]);
  });

  it("treats .spec.ts as a test file for the ambient rule", () => {
    expect(checkSource("shared/t.spec.ts", "const a = Math.random();")).toEqual([]);
  });
});

describe("file traversal", () => {
  it("finds violations in subdirectories and skips vendor/node_modules/dist", () => {
    const root = mkdtempSync(join(tmpdir(), "check-boundaries-"));
    try {
      const write = (path: string, text: string) => {
        mkdirSync(join(root, path, ".."), { recursive: true });
        writeFileSync(join(root, path), text);
      };
      write("shared/deep/bad.ts", 'import * as THREE from "three";');
      write("shared/ok.ts", "export const seed = 6047;");
      write("vendor/hex-world/bad.ts", 'import * as THREE from "three";');
      write("node_modules/pkg/bad.ts", 'import * as THREE from "three";');
      write("dist/bad.ts", 'import * as THREE from "three";');

      expect(collectFiles(root).sort()).toEqual(["shared/deep/bad.ts", "shared/ok.ts"]);
      const violations = checkTree(root);
      expect(violations).toHaveLength(1);
      expect(violations[0]?.file).toBe("shared/deep/bad.ts");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
