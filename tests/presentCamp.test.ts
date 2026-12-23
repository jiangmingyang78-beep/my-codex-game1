import assert from "node:assert/strict";
import test from "node:test";
import { campProgress, campReceipt, createCampActions } from "@/adapters/campActions";
import { manifest } from "@/adapters/storage/manifest";
import { descentFor } from "@/adapters/worldActions";
import { commitDescent, dispatch, newWorld } from "@/timeline/events";
import type { Command, Route } from "@/timeline/types";

const camp = { era: "present", kind: "survivor" } as const;
const hero = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const deer = { era: "future", kind: "deer" } as const;
const worldId = "camp";

function fixture() {
  const stock:Record<string,number> = { wood: 3, stone: 1 };
  let journal = newWorld(worldId);
  const current = () => manifest(worldId,1,"survival",{adventure:null,survival:null,forest:null},journal,[]);
  const run = {
    canReachCell: () => true, phase: "play",
    stockCanPay: (cost: Record<string,number>) => Object.entries(cost).every(([id,n]) => stock[id] >= n),
    stockPay: (cost: Record<string,number>) => {
      for (const [id,n] of Object.entries(cost)) stock[id] -= n;
    },
    serializeSave: () => JSON.stringify(stock),
  };
  const live = {
    worldId, frozen: false, presentDay: 1, fail: assert.fail, reject: false,
    get current() { return current(); },
    async save(raw:string, commands:readonly Command[]=[]) {
      assert.deepEqual(JSON.parse(raw), stock);
      await Promise.resolve();
      if (live.reject) return false;
      journal = dispatch(journal,commands);
      return true;
    },
  };
  function transfer(route:Route,txId:string) {
    journal = commitDescent(journal,descentFor(current(),route,txId),{metaUnlocks:[],unlockedHeroes:[]});
  }
  function discover() {
    transfer({ activeForm:camp, targetForm:hero },"out");
    journal = dispatch(journal,[{kind:"past.knowledge_discovered",zone:"valley",presentDay:1,worldId,
      knowledgeId:"sluice",visualEcho:{canal:"damaged"},commandId:"find"}]);
    transfer({ activeForm:hero, targetForm:camp },"home");
  }
  return { run, stock, live, transfer, discover, ...createCampActions(run,live) };
}

test("Camp repairs guard interaction range, knowledge, cost and replay",async()=>{
  const f=fixture();
  f.run.canReachCell = () => false;
  assert.equal(await f.repair("dais"),"approach");
  f.run.canReachCell = () => true;
  assert.equal(await f.repair("dais"),"dais");
  assert.equal(await f.repair("dais"),"done");
  assert.equal(await f.repair("canal"),"missingPlan");
  f.discover();
  f.stock.stone=0;
  assert.equal(await f.repair("canal"),"shortfall");
  assert.equal(f.stock.wood,2);
  f.stock.stone=1;
  const pending=f.repair("canal");
  assert.equal(await f.repair("canal"),"approach");
  assert.equal(await pending,"canal");
  assert.equal(await createCampActions(f.run,f.live).repair("canal"),"done");
  assert.deepEqual(f.stock,{wood:1,stone:0});
  assert.deepEqual(campProgress(f.live.current),{dais:true,canal:true,plans:true});
  assert.deepEqual(f.live.current.events.filter(e=>e.kind==="present.landmark_built_or_repaired")
    .map(e=>e.commandId),["east:canal"]);
});

test("Rejected publication restores payment and permits retry",async()=>{
  const f=fixture();
  f.live.reject=true;
  assert.equal(await f.repair("dais"),"failed");
  assert.equal(f.live.current.cursor,0);
  assert.equal(f.stock.wood,3);
  f.live.reject=false;
  assert.equal(await f.repair("dais"),"dais");
  assert.equal(f.stock.wood,2);
});

test("Returned cards read the confirmed trip only and never award another token",async()=>{
  const f=fixture();
  await f.repair("dais");
  assert.equal(campReceipt(f.live.current),undefined);
  f.discover();
  const first=campReceipt(f.live.current);
  assert.equal(first?.knowledge,"sluice");
  assert.equal(first?.echo,"damaged");
  assert.equal(first?.relic?.itemId,"sluice_fragment");
  await f.repair("canal");
  assert.deepEqual(campReceipt(f.live.current),first);
  f.transfer({activeForm:camp,targetForm:deer},"deer");
  assert.equal(campReceipt(f.live.current),undefined);
  f.transfer({activeForm:deer,targetForm:camp},"back");
  const receipt=campReceipt(f.live.current);
  assert.equal(receipt?.txId,"back");
  assert.equal(receipt?.knowledge,undefined);
  assert.equal(receipt?.relic?.itemId,"river_glass");
  assert.deepEqual(campReceipt(f.live.current),receipt);
  assert.equal(f.live.current.relics.receipts.length,2);
  assert.equal(f.live.current.relics.capacity,1);
  f.transfer({activeForm:camp,targetForm:deer},"again");
  f.transfer({activeForm:deer,targetForm:camp},"againHome");
  assert.equal(campReceipt(f.live.current)?.relic,undefined);
  assert.equal(f.live.current.relics.receipts.length,2);
});

test("Felling emits a valley event, independent of canal repairs",async()=>{
  const f=fixture();
  f.fell(-3,14);
  await Promise.resolve();
  const [event]=f.live.current.events;
  assert.equal(event.kind,"present.fell");
  assert.equal(event.zone,"valley");
  assert.equal(event.amount,1);
  assert.equal(campProgress(f.live.current).canal,false);
});

test("Canal availability follows live conditions without spending or publishing", async () => {
  const f = fixture();
  assert.equal(f.canRepairCanal(), false);
  await f.repair("dais");
  f.discover();
  const before = JSON.stringify(f.live.current.events);
  assert.equal(f.canRepairCanal(), true);
  f.run.phase = "paused";
  assert.equal(f.canRepairCanal(), false);
  f.run.phase = "play";
  f.run.canReachCell = () => false;
  assert.equal(f.canRepairCanal(), false);
  f.run.canReachCell = () => true;
  f.live.frozen = true;
  assert.equal(f.canRepairCanal(), false);
  f.live.frozen = false;
  f.stock.stone = 0;
  assert.equal(f.canRepairCanal(), false);
  f.stock.stone = 1;
  assert.equal(f.canRepairCanal(), true);
  assert.deepEqual(f.stock, {wood: 2, stone: 1});
  assert.equal(JSON.stringify(f.live.current.events), before);
  const pending = f.repair("canal");
  assert.equal(f.canRepairCanal(), false);
  await pending;
  assert.equal(f.canRepairCanal(), false);
});
