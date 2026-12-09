import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { cpus } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { phaseProfiler } from "./lib/bench-profile.mjs";
import { loadNodeBundle } from "./lib/node-bundle.mjs";

const script = fileURLToPath(import.meta.url);
const resultDir = process.env.X3_RESULTS_DIR ?? "x3-results";
const scenarioPath = "scripts/lib/bench-scenario.ts";
const x1 = "6e3bf4a8b1909cb7a23dc29383ebe3a2812d6c57";
const x3 = "4d920cfe6b1a821df2026f2122223aa0fad42062";
const prefix = "src/frontend/src/";
const x1Modules = [
  "core/adventureSurvivalPressure.ts", "core/survivalExposure.ts",
  "features/ink/sim/inkGridBake.ts", "features/ink/sim/inkPolarity.ts",
  "systems/EnemyManager.ts", "systems/combat/ecology.ts", "systems/combat/enemyAi.ts",
  "systems/combat/enemyThreats.ts", "systems/combat/enemyUpdateContext.ts",
  "systems/combat/tacticalMovement.ts", "systems/combat/combatMath.ts",
  "systems/combat/spawnPopulation.ts", "systems/world/collision.ts",
  "systems/world/worldContext.ts",
];
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const runtime = { node: process.version, platform: process.platform, arch: process.arch,
  cpu: cpus()[0].model.trim(), logicalCpus: cpus().length };
const baseline = JSON.parse(readFileSync("scripts/perf-baseline.json", "utf8"));
const limitMs = baseline.p95Ms * 1.15;
assert.ok(Math.abs(limitMs - 0.47288) < 1e-12);

function overlay(variant) {
  if (variant === "candidate") return new Map();
  assert.ok(variant === "x1" || variant === "x3");
  const changed = git("diff", "--diff-filter=M", "--name-only", x3, "HEAD", "--", prefix)
    .trim().split("\n").filter(Boolean);
  const origins = new Map(changed.map(file => [file, x3]));
  if (variant === "x1")
    for (const path of x1Modules) origins.set(prefix + path, x1);
  return new Map([...origins].map(([file, origin]) => {
    let source = git("show", origin + ":" + file);
    if (origin === x1 && file.endsWith("/spawnPopulation.ts")) {
      const original=git("show",x3+":"+file);
      const helper=original.match(/export function aliveEnemyCount[\s\S]*?\n}/);
      assert.ok(helper);
      source+="\n"+helper[0]+"\n";
    }
    return [file,source];
  }));
}

function pluginFor(modules) {
  return { name:"benchmark-source-overlay", transform(_source,id) {
    const path=id.replaceAll("\\","/");
    return modules.get(path.slice(path.indexOf(prefix)));
  } };
}


function exercise(scenario, ticks, samples) {
  for(let i=1;i<=ticks;i++){
    if(samples){
      const start=performance.now();
      scenario.tick(i);
      samples[i-1]=performance.now()-start;
    }else scenario.tick(i);
    scenario.observe(i);
  }
  const evidence=scenario.evidence();
  assert.deepEqual(evidence,baseline.coverage);
  return evidence;
}

function percentile(values,p) {
  const sorted=Float64Array.from(values).sort();
  return sorted[Math.ceil(sorted.length*p)-1];
}

function writeJson(name,content) {
  writeFileSync(join(resultDir,name),JSON.stringify(content,null,2)+"\n");
}

async function capture(variant, inspect) {
  const original=overlay(variant);
  const override=pluginFor(original);
  const hashes=Object.fromEntries([...original].map(([p,s])=>[p,createHash("sha256").update(s).digest("hex")]));
  let bundleSource="";
  const hooks=inspect?[{name:"retain-profile-source",generateBundle(_,bundle) {
    bundleSource=Object.values(bundle).find(part=>part.type==="chunk").code;
  }}]:[];
  const {scenario,tickCount}=await loadNodeBundle(scenarioPath,[override,...hooks]);
  exercise(scenario(),tickCount);
  const run = scenario();
  const samples = new Float64Array(tickCount);
  globalThis.gc();
  const startHeap = process.memoryUsage().heapUsed;
  const evidence = exercise(run,tickCount,samples);
  const p95Ms=percentile(samples,.95);
  const report={variant,runtime,sourceHashes:hashes,thresholdMs:limitMs,
    p95Ms,p99Ms:percentile(samples,.99),maxMs:Math.max(...samples),
    heapDeltaBytes:process.memoryUsage().heapUsed-startHeap,
    coverage:evidence, tickMs:Array.from(samples)};
  if(!inspect)return report;

  const session=new Session();
  session.connect();
  let cpu;
  let heap;
  try{
    await session.post("Profiler.enable");
    await session.post("Profiler.setSamplingInterval",{interval:200});
    await session.post("Profiler.start");
    for(let i=0;i<6;i++)exercise(scenario(),tickCount);
    cpu=(await session.post("Profiler.stop")).profile;
    await session.post("HeapProfiler.startSampling",{samplingInterval:8192,
      includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
    exercise(scenario(),tickCount);
    heap=(await session.post("HeapProfiler.stopSampling")).profile;
  }finally{session.disconnect();}
  assert.ok(bundleSource);
  const retain=(name,raw)=>{
    const text=JSON.stringify(raw,(key,val)=>key==="url"&&typeof val==="string"&&val.startsWith("data:text/javascript")?"bundle:"+variant:val);
    writeFileSync(join(resultDir,variant+"-"+name+".json.gz"),gzipSync(text,{level:9}));
  };
  retain("cpu",cpu);
  retain("allocation",heap);
  writeFileSync(join(resultDir,variant+"-bundle.mjs.gz"),gzipSync(bundleSource,{level:9}));

  const profiler=await phaseProfiler();
  profiler.install();
  try{
    const instrumented=await loadNodeBundle(scenarioPath,[override,profiler.plugin]);
    const phases=profiler.measure(instrumented.scenario,tickCount);
    assert.deepEqual(phases.evidence,baseline.coverage);
    report.phases=phases.phases;
  }finally{delete globalThis[Symbol.for("emberwood.bench.phaseProfiler")];}
  const frameSummary=cpu.nodes.filter(n=>n.hitCount).sort((a,b)=>b.hitCount-a.hitCount)
    .slice(0,36).map(n=>({samples:n.hitCount,name:n.callFrame.functionName,line:n.callFrame.lineNumber+1}));
  const allocations=[];
  function allocationStack(node,parents){
    const functionName=node.callFrame.functionName||"(anonymous)";
    const stack=[...parents,functionName];
    if(node.selfSize)allocations.push({bytes:node.selfSize,line:node.callFrame.lineNumber+1,stack});
    for(const child of node.children??[])allocationStack(child,stack);
  }
  allocationStack(heap.head,[]);
  return {...report, cpuTop:frameSummary, sampleCount:cpu.samples.length,
    sampledBytes:allocations.reduce((n,row)=>n+row.bytes,0),
    allocations:allocations.sort((a,b)=>b.bytes-a.bytes).slice(0,24)};
}

const [, , mode, variant] = process.argv;
if(mode==="sample"||mode==="inspect"){
  console.log(JSON.stringify(await capture(variant,mode==="inspect")));
}else{
  mkdirSync(resultDir,{recursive:true});
  const variants=mode==="compare-candidate"?["x1","x3","candidate"]:["x1","x3"];
  const pairs = Number(process.env.X3_PROFILE_PAIRS ?? 6);
  assert.ok(Number.isInteger(pairs)&&pairs>=1&&pairs<=12);
  const results=[];
  const summaries=[];
  function child(action,name){
    const out=spawnSync(process.execPath,["--expose-gc",script,action,name],{encoding:"utf8",maxBuffer:4*1024*1024});
    assert.equal(out.status,0,out.stderr?.slice(-6000));
    return JSON.parse(out.stdout);
  }
  for(let i=0;i<pairs;i++){
    const shift=variants.length===2?0:i%variants.length;
    const rotated=variants.slice(shift).concat(variants.slice(0,shift));
    const order=i%2?rotated.slice().reverse():rotated;
    for(const name of order){
      const result=child("sample",name);
      results.push({pair:i+1,...result});
      console.log(i+1,name,result.p95Ms.toFixed(6),result.p99Ms.toFixed(6));
    }
  }
  writeFileSync(join(resultDir,"ticks.ndjson.gz"),gzipSync(results.map(x=>JSON.stringify(x)).join("\n")+"\n",{level:9}));
  for(const name of variants) {
    const raw=child("inspect",name);
    writeJson(name+"-profile.json",raw);
    const own=results.filter(x=>x.variant===name);
    const p95=own.map(x=>x.p95Ms).sort((a,b)=>a-b);
    const mid=p95.length>>1;
    summaries.push({variant:name, p95Ms:p95, medianP95Ms:p95.length%2?p95[mid]:(p95[mid-1]+p95[mid])/2,
      ok:p95.filter(x=>x<=limitMs).length,phases:raw.phases,cpuTop:raw.cpuTop.slice(0,15),sampledBytes:raw.sampledBytes});
  }
  writeJson("paired-summary.json",{commit:git("rev-parse","HEAD").trim(),baselineX1:x1,baselineX3:x3,
    runtime,limitMs,pairs,summaries});
  console.log("BEGIN X3 PROFILE SUMMARY");
  console.log(readFileSync(join(resultDir,"paired-summary.json"),"utf8"));
  console.log("END X3 PROFILE SUMMARY");
}
