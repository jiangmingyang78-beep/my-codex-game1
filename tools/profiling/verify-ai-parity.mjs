import assert from "node:assert/strict";
import { resolve } from "node:path";
import { snapshotAi } from "./optimization-parity/aiSnapshot.mjs";

const reference = process.argv[2];
if (!reference) throw new Error("Usage: node tools/profiling/verify-ai-parity.mjs <baseline-root>");
const before=await snapshotAi(resolve(reference));
const after=await snapshotAi(resolve("."));
for (const name of Object.keys(before)) {
  const withoutOps=({op,get,has,...rest})=>rest;
  assert.deepEqual(before[name].map(withoutOps), after[name].map(withoutOps),name);
  const sum=(arr,key)=>arr.reduce((a,r)=>a+(r[key]??0),0);
  const opLabels = ["op","get","has"].filter(key=>before[name].some(item=>typeof item[key]==="number"));
  console.log(name,before[name].length,opLabels.map(k=>`${k}: ${sum(before[name],k)} -> ${sum(after[name],k)}`).join("; "));
  if(name==="classicAi") {
    const ordinary = items => items.filter(i=>!i.stakes&&!i.raid);
    const a=ordinary(before[name]), b=ordinary(after[name]);
    assert(a.every((r,i)=>r.op===b[i].op+1));
    console.log("  no stakes/non-raider",a.length,"hypot:",sum(a,"op"),"->",sum(b,"op"));
  } else if(name==="clear") {
    const open = items => items.filter(i=>i.mode==="survival"&&i.open);
    const a=open(before[name]), b=open(after[name]);
    assert(a.every((r,i)=>r.op===24&&b[i].op===8));
    console.log("  open Survival",a.length,"floors:",sum(a,"op"),"->",sum(b,"op"),"; total blocked", a.length ? before[name].filter(r=>!r.open).length : 0);
  }
}
console.log("Snapshot parity across all 14 paths (two isolated Vite module graphs).");
