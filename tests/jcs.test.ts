import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { canonicalize } from "@/adapters/storage/jcs";
import { sha256 } from "@/adapters/storage/sha256";

// https://www.rfc-editor.org/rfc/rfc8785#appendix-B
const vectors = [
  ["0000000000000000", "0"],
  ["8000000000000000", "0"],
  ["0000000000000001", "5e-324"],
  ["8000000000000001", "-5e-324"],
  ["7fefffffffffffff", "1.7976931348623157e+308"],
  ["ffefffffffffffff", "-1.7976931348623157e+308"],
  ["4340000000000000", "9007199254740992"],
  ["c340000000000000", "-9007199254740992"],
  ["4430000000000000", "295147905179352830000"],
  ["44b52d02c7e14af5", "9.999999999999997e+22"],
  ["44b52d02c7e14af6", "1e+23"],
  ["44b52d02c7e14af7", "1.0000000000000001e+23"],
  ["444b1ae4d6e2ef4e", "999999999999999700000"],
  ["444b1ae4d6e2ef4f", "999999999999999900000"],
  ["444b1ae4d6e2ef50", "1e+21"],
  ["3eb0c6f7a0b5ed8c", "9.999999999999997e-7"],
  ["3eb0c6f7a0b5ed8d", "0.000001"],
  ["41b3de4355555553", "333333333.3333332"],
  ["41b3de4355555554", "333333333.33333325"],
  ["41b3de4355555555", "333333333.3333333"],
  ["41b3de4355555556", "333333333.3333334"],
  ["41b3de4355555557", "333333333.33333343"],
  ["becbf647612f3696", "-0.0000033333333333333333"],
  ["43143ff3c1cb0959", "1424953923781206.2"],
];

test("RFC 8785 Appendix B binary64 serialization", () => {
  assert.equal(vectors.length, 24);
  for (const [bits, expected] of vectors)
    assert.equal(canonicalize(Buffer.from(bits, "hex").readDoubleBE()), expected);
});

test("JCS sorts raw UTF-16 recursively, preserves arrays and emits UTF-8 without normalization", () => {
  const keys = ["€", "\r", "דּ", "1", "😀", "\u0080", "ö"];
  const record = Object.fromEntries(keys.map(key => [key, 1]));
  assert.equal(canonicalize([record, { z: null, a: [-0, true, false] }]),
    '[{"\\r":1,"1":1,"\u0080":1,"ö":1,"€":1,"😀":1,"דּ":1},{"a":[0,true,false],"z":null}]');
  assert.equal(canonicalize({ 2: 0, 10: 1 }), '{"10":1,"2":0}');
  assert.equal(canonicalize("\u000f\n\t\r\b\f/\"\\"),
    '"\\u000f\\n\\t\\r\\b\\f/\\"\\\\"');
  assert.notEqual(canonicalize("é"), canonicalize("e\u0301"));
  assert.equal(canonicalize([record, record]), "[" + canonicalize(record) + "," + canonicalize(record) + "]");
});

test("JCS rejects non-JSON inputs, cycles and isolated surrogate halves", () => {
  const loop: unknown[] = [];
  loop.push(loop);
  for (const v of [NaN, Infinity, -Infinity, loop, 1n, undefined, Symbol(), [, 2],
    "\ud800", { "\udfff": 1 }, new Map(), { f() {} }, { get x() { return 3; } }])
    assert.throws(() => canonicalize({ nested: v }));
});

test("SHA-256 agrees with Node at padding boundaries and across UTF-8 blocks", () => {
  for (const s of ["", "abc", "水🌲".repeat(121), ...[55, 56, 63, 64, 65, 119, 120, 127, 128, 1024]
    .map(n => "a".repeat(n))])
    assert.equal(sha256(s), createHash("sha256").update(s, "utf8").digest("hex"));
});
