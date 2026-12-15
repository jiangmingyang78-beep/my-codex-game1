import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { inspect } = require("../scripts/check-timeline-boundaries.cjs");
const frontend = fileURLToPath(new URL("../src/frontend/", import.meta.url));
const config = resolve(frontend,"tsconfig.simulation.json");
const contract = 'import type {Form,CausalEvent,Command,SlotInput,RelicSlots,CrossEraRelic,VisualEchoDelta} from "@/timeline/types";\n';
const probes = {
  empty: 'const v:VisualEchoDelta={};',
  canal: 'const v:VisualEchoDelta={canal:"restored"};',
  pastDeer: 'const f:Form={era:"past",kind:"deer"};',
  futureHero: 'const f:Form={era:"future",kind:"hero",heroId:"lin_tinder"};',
  four: 'declare const a:CrossEraRelic; const s:SlotInput={0:[a,a,a,a]};',
  wrongEra: 'const e:Command={worldId:"w",presentDay:1,commandId:"a",zone:"ridge",kind:"future.observe",landmark:"canal",amount:1};',
  valid: 'const c:Command={worldId:"w",commandId:"a",presentDay:1,zone:"ridge",kind:"present.replant",amount:1};',
  extraSlot: 'declare const a:CrossEraRelic; const raw={0:a,1:a,2:a,3:a}; const s:RelicSlots=raw;',
  badEra: 'declare const e:CausalEvent;const x={...e,era:"future"} as const;const f:CausalEvent=x;',
  negative: 'declare const e:CausalEvent;const f:CausalEvent={...e,presentDay:-1};',
  nan: 'declare const e:Extract<CausalEvent,{kind:"present.replant"}>;const f:typeof e={...e,amount:NaN};',
  plainJournal: 'import type {Journal} from "@/timeline/events"; const world:Journal={worldId:"fresh",events:[]};',
  windowGlobal: "window.name;",
  documentGlobal: "document.title;",
};

test("strict simulation rejects malformed inputs and unverified domain objects in TS and TSX", () => {
  const options=JSON.parse(readFileSync(config,"utf8"));
  assert.ok(options.include.includes("src/timeline/**/*.ts"));
  assert.ok(options.include.includes("src/timeline/**/*.tsx"));
  const tmp=mkdtempSync(resolve(frontend,".timeline-probes-"));
  try {
    const files=[];
    for(const [name,body] of Object.entries(probes)) {
      for(const ext of ["ts","tsx"]){
        const file=name+"."+ext;
        files.push(file);
        writeFileSync(resolve(tmp,file),contract+body+"\n");
      }
    }
    writeFileSync(resolve(tmp,"tsconfig.json"),JSON.stringify({
      extends:config,files,compilerOptions:{tsBuildInfoFile:resolve(tmp,"probe.tsbuildinfo")},
    }));
    const run=spawnSync(process.execPath,[resolve(frontend,"node_modules/typescript/bin/tsc"),
      "-p",tmp,"--pretty","false"],{cwd:frontend,encoding:"utf8"});
    assert.ifError(run.error);
    const out=run.stdout+run.stderr;
    assert.ok(run.status && run.status>0,out);
    const errors=out.split(/\r?\n/).filter(l=>l.includes("error TS"));
    for(const file of files){
      const messages=errors.filter(l=>l.includes(file+"(2,"));
      if(/^(empty|canal|valid)\./.test(file)) assert.equal(messages.length,0,out);
      else if(file.includes("Global")) assert.ok(messages.some(l=>l.includes("Cannot find name '"+file.split("Global")[0]+"'")),out);
      else assert.ok(messages.some(l=>/TS(2322|2353|2739|2741)/.test(l)),out);
    }
    assert.ok(errors.every(l=>files.some(f=>l.includes(f+"(2,"))),out);
  } finally {
    rmSync(tmp,{recursive:true,force:true});
  }
});

test("timeline gate rejects engine, Canvas, DOM type imports and dynamic React imports",()=>{
  const file="src/frontend/src/timeline/probe.ts";
  for(const code of ['import Phaser from "phaser"', 'import "canvas"', 'type X=import("jsdom").DOMWindow',
    'void import("react")','import "@/game/ui/store"', '/// <reference lib="dom" />'])
    assert.throws(()=>inspect(file,code,new Set()),/no-timeline-to-platform/);
  for(const ext of ["js","jsx","tsx","mjs","cjs","mts","cts","d.ts","TS","vue"])
    assert.throws(()=>inspect(file.slice(0,-2)+ext,"export const bad=window.name",new Set()),/only implementation/);
  for(const code of ["window.name", "document.title","globalThis.localStorage"])
    assert.throws(()=>inspect(file,code,new Set()),/no-timeline-to-platform/);
  assert.doesNotThrow(()=>inspect(file,'import "./types"',new Set()));
});

test("legacy imports match exact frozen pairs, without a wildcard or duplicate allowance",()=>{
  const file="src/frontend/src/survival/main.js";
  const allowed=new Set(["static "+file+" src/frontend/src/game/textures/survivalRockArt"]);
  const code='import "../game/textures/survivalRockArt"';
  inspect(file,code,allowed);
  for(const source of [code,'import "@/game/ui/store"','import("../game/world/other")','/** @type {import("../game/ui/test").T} */'])
    assert.throws(()=>inspect(file,source,allowed),/no-survival-to-game/);
});
