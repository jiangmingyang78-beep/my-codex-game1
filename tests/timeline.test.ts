import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import { dispatch,newWorld,restoreJournal } from "@/timeline/events";
import { initialEcology,futureEcology } from "@/timeline/projections/futureEcology";
import { knowledgeGraph } from "@/timeline/projections/knowledgeGraph";
import { dailyOmen } from "@/timeline/projections/dailyOmen";
import { visualEchoes,echoView } from "@/timeline/projections/visualEchoes";
import { validateRoute } from "@/timeline/validate";
import { emptyRelics,settleRelic,validateRelics } from "@/timeline/relics";
import { initialMachine,restoreMachine,transition } from "@/timeline/descentMachine";
import type { Command } from "@/timeline/types";

const device={metaUnlocks:["unlock_ember_brazier","sluice"],unlockedHeroes:[]} as const;
const present={era:"present",kind:"survivor"} as const;
const past={era:"past",kind:"hero",heroId:"lin_tinder"} as const;
const future={era:"future",kind:"deer"} as const;
const route={activeForm:present,targetForm:past};
const world=newWorld("w");
const base={worldId:"w",commandId:"plant-1",zone:"valley",presentDay:1} as const;
const plant={...base,kind:"present.replant",amount:4} as const;
const soil=initialEcology("w");
const acquire={kind:"acquire",instanceId:"i",itemId:"bud",slot:0,txId:"tx1"} as const;

test("two actions same day and zone survive retries and timestamp changes",()=>{
  const second={...plant,commandId:"plant-2"};
  assert.throws(()=>dispatch(world,[plant,{...second,parentEventId:"e:1"}]),/invalid parentEventId/);
  const journal=dispatch(world,[plant,second,{...plant,timestamp:200}]);
  assert.deepEqual(journal.events.map(e=>e.seq),[1,2]);
  assert.deepEqual(futureEcology(soil,journal,1).zones.valley,{cover:58,traces:2});
  assert.deepEqual(dispatch(journal,[{...second,timestamp:1}]),journal);
  assert.throws(()=>dispatch(journal,[{...plant,amount:3}]),/commandId conflict/);
  assert.deepEqual(restoreJournal("w",[...journal.events,...journal.events]),journal);
  assert.equal(world.events.length,0);
  assert.throws(()=>restoreJournal("w",{} as never),/invalid journal/);
});

test("bad records, causal gaps, invalid ranges and foreign worlds are rejected",()=>{
  const [event]=dispatch(world,[plant]).events;
  for(const change of [{seq:2},{seq:0},{seq:1.5},{amount:101},{amount:0},{amount:NaN},
    {parentEventId:"e:1"},{worldId:"other"},{zone:"lake"},{timestamp:Infinity},{commandId:""},
    {era:"future"},{presentDay:-1},{presentDay:Number.MAX_SAFE_INTEGER+1},{kind:"future.replant"},
    {kind:"future.observe",landmark:"grove"}])
    assert.throws(()=>restoreJournal("w",[{...event,...change}]));
  for(const bad of [null,[],new Date(),{}]) assert.throws(()=>restoreJournal("w",[bad]));
  assert.throws(()=>restoreJournal("w",[event,{...event,commandId:"b",seq:2}]),/invalid eventId/);
  assert.throws(()=>dispatch(world,[{...plant,presentDay:2},{...plant,commandId:"b"}]),/regression/);
});

test("world-local blueprints, factual history, available choices, sparse echoes",()=>{
  const open={water:true,seeds:false};
  const clear=knowledgeGraph(world,open);
  assert.equal(clear[0].available,true);
  assert.equal(clear[1].available,false);
  assert.ok(clear.every(n=>!("completedBy" in n) && !("blueprint" in n)));
  const seen=dispatch(world,[{...base,kind:"future.observe",landmark:"canal"}]);
  assert.deepEqual(knowledgeGraph(seen,open)[0].history,["e:1"]);
  assert.deepEqual(visualEchoes(seen),{});
  const known=dispatch(seen,[{...base,commandId:"r",kind:"past.repair",landmark:"canal"}]);
  assert.equal(knowledgeGraph(known,open)[0].completedBy,"e:2");
  assert.equal(knowledgeGraph(known,open)[0].blueprint,"sluice");
  assert.deepEqual(visualEchoes(known),{canal:"restored"});
  assert.deepEqual(echoView(visualEchoes(known)),{canal:"restored",grove:"baseline"});
  assert.equal(knowledgeGraph(newWorld("w2"),{...open,...device})[0].blueprint,undefined);
});

test("day boundaries restore cover independently of persistent marks",()=>{
  const journal=dispatch(world,[{...plant,kind:"present.fell",amount:40},{...plant,presentDay:4,commandId:"b"}]);
  const early=futureEcology(soil,journal,3);
  assert.equal(early.appliedEventSeq,1);
  assert.deepEqual(early.zones.valley,{cover:12,traces:1});
  assert.deepEqual(futureEcology(early,journal,3),early);
  assert.deepEqual(futureEcology(early,journal,101).zones.valley,{cover:100,traces:2});
  assert.throws(()=>futureEcology(early,journal,2));
  assert.throws(()=>futureEcology({...soil,appliedEventSeq:3},journal,4));
  assert.throws(()=>futureEcology(initialEcology("another"),journal,4));
});

test("all four omen domains project supplied readings without mutation",()=>{
  const signs=Object.freeze({LeyLine:true,CloudQi:false,Celestial:false,Starlight:true});
  const view=dailyOmen(2,signs);
  assert.deepEqual([view.LeyLine.sign,view.CloudQi.sign,view.Celestial.sign,view.Starlight.sign],
    ["bead","pennant","shadow","reflection"]);
  assert.deepEqual(dailyOmen(2,signs),view);
  assert.throws(()=>dailyOmen(0,signs));
});

test("present hub validates both forms, unlocks and the deer-only future",()=>{
  const locked={...past,heroId:"gale_smith"};
  for(const [activeForm,targetForm] of [[past,future],[present,present],[present,locked],
    [locked,present],[present,{...future,kind:"wolf"}],[present,{...future,heroId:"lin_tinder"}]])
    assert.throws(()=>validateRoute({activeForm,targetForm},device));
  assert.throws(()=>validateRoute({...route,toEra:"future"},device));
  validateRoute({activeForm:present,targetForm:locked},{...device,unlockedHeroes:["gale_smith"]});
  validateRoute({activeForm:future,targetForm:present},device);
});

test("instance lifecycle and receipt replay survive consumption",()=>{
  const start=emptyRelics();
  assert.throws(()=>settleRelic(start,{...acquire,slot:1}));
  const first=settleRelic(start,acquire).ledger;
  assert.throws(()=>settleRelic(first,{...acquire,instanceId:"different"}),/txId conflict/);
  assert.throws(()=>settleRelic(first,{...acquire,txId:"b"}),/duplicate/);
  const changed=settleRelic(first,{kind:"transform",txId:"tx2",instanceId:"i",itemId:"sprout"}).ledger;
  const final=settleRelic(changed,{kind:"consume",txId:"tx3",instanceId:"i"}).ledger;
  assert.equal(final.receipts[2].itemId,"sprout");
  assert.equal(settleRelic(final,acquire).ledger,final);
  assert.deepEqual(final.slots,{});
  assert.throws(()=>settleRelic(final,{...acquire,txId:"again"}));
  validateRelics(structuredClone(final));
  assert.throws(()=>validateRelics({...final,slots:first.slots}));
  const full=([0,1,2] as const).reduce((ledger,slot)=>settleRelic(ledger,
    {...acquire,slot,instanceId:"i"+slot,txId:"t"+slot}).ledger,emptyRelics(3));
  validateRelics(full);
  const excess={...full.slots,3:first.slots[0]};
  assert.throws(()=>validateRelics({...full,slots:excess}));
});

test("interrupt every durable boundary, replay only the committed receipt",()=>{
  const txId="tx1";
  const request={txId,route,relic:acquire};
  const prepare={type:"prepare",request} as const;
  let state=initialMachine();
  assert.throws(()=>transition(state,{type:"commit",txId},device));
  assert.throws(()=>transition(state,{type:"prepare",request:{...request,relic:{...acquire,txId:"other"}}},device));
  state=transition(state,prepare,device).state;
  for(const type of ["stage","commit","activate"] as const){
    const interrupted=transition(state,{type:"interrupt",txId},device).state;
    const recovered=transition(restoreMachine("default",JSON.parse(JSON.stringify(interrupted)),device),{type:"recover",txId},device).state;
    assert.deepEqual(recovered,state);
    if(type!=="activate") assert.throws(()=>transition(state,{type:"replay",txId},device));
    state=transition(recovered,{type,txId},device).state;
  }
  assert.equal(state.phase,"ACTIVE");
  assert.throws(()=>transition(state,{type:"activate",txId},device));
  const back={txId:"return",route:{activeForm:past,targetForm:present}};
  let returning=transition(state,{type:"prepare",request:back},device).state;
  for(const type of ["stage","commit","activate"] as const)
    returning=transition(returning,{type,txId:back.txId},device).state;
  assert.equal(transition(returning,{type:"replay",txId},device).state,returning);
  assert.equal(returning.receipts.length,2);
  assert.deepEqual(returning.activeForm,present);
  assert.deepEqual(state.activeForm,past);
  assert.equal(state.relics.receipts.length,1);
  assert.equal(transition(state,prepare,device).state,state);
  assert.equal(transition(state,{type:"replay",txId},device).receipt,state.receipts[0]);
  assert.throws(()=>transition(state,{type:"prepare",request:{...request,route:{...route,targetForm:future}}},device));
});

function commands(values:number[]):Command[]{
  return values.map((n,i)=>({...base,commandId:"cmd"+i,presentDay:1+Math.floor(i/8),
    zone:i%3?"ridge":"valley",kind:n<0?"present.fell":"present.replant",amount:Math.abs(n)||1}));
}
test("checkpoint law holds across arbitrary same-day splits and duplicate deliveries",()=>{
  fc.assert(fc.property(fc.array(fc.integer({min:-20,max:20}),{minLength:1,maxLength:160}),fc.nat(),(a,k)=>{
    const batch=commands(a);
    const complete=dispatch(world,batch.concat(batch));
    const {events}=complete;
    const cut=k%a.length;
    const checkpoint=futureEcology(soil,dispatch(world,batch.slice(0,cut)),events[cut].presentDay);
    const last=events.at(-1);
    assert.ok(last);
    const day=last.presentDay;
    assert.deepEqual(futureEcology(checkpoint,complete,day),futureEcology(soil,complete,day));
  }),{seed:20261215,numRuns:100});
});

test("fixed long save full vs serialized checkpoint and tail",t=>{
  const fixed=commands(Array.from({length:8192},(_,i)=>(i*17)%41-20));
  fixed[0]={...base,kind:"past.repair",landmark:"canal"};
  fixed[7168]={...base,presentDay:897,commandId:"watch",kind:"future.observe",landmark:"canal"};
  // Keep the original cross-family reference as a rejected tail at the checkpoint.
  const invalid={...fixed[7168],parentEventId:"e:1"};
  assert.throws(()=>dispatch(world,[...fixed.slice(0,7168),invalid]),/invalid parentEventId/);
  const complete=dispatch(world,fixed);
  const {events}=complete;
  const prefix=JSON.parse(JSON.stringify(dispatch(world,fixed.slice(0,7168))));
  const resumed=dispatch(restoreJournal("w",prefix.events),[fixed[0],...fixed.slice(7168)]);
  assert.deepEqual(resumed.events,events);
  const conditions={water:true,seeds:true};
  assert.deepEqual(knowledgeGraph(resumed,conditions),knowledgeGraph(complete,conditions));
  assert.deepEqual(visualEchoes(resumed),visualEchoes(complete));
  const checkpoint=JSON.parse(JSON.stringify(futureEcology(soil,complete,896)));
  const tail=events.slice(checkpoint.appliedEventSeq);
  assert.equal(tail.length,1024);
  const full=()=>futureEcology(soil,complete,1024);
  const resume=()=>futureEcology(checkpoint,resumed,1024);
  assert.deepEqual(full(),resume());
  for(const [label,run] of [["full",full],["tail",resume]] as const){
    for(let i=0;i<8;i++) run();
    const ms=Array.from({length:40},()=>{
      const begin=performance.now();
      run();
      return performance.now()-begin;
    }).sort((a,b)=>a-b);
    t.diagnostic("timeline "+label+" 8192 events / day 1024 / cut 7168 / warm 8 / n=40 P50="+ms[19].toFixed(3)+"ms P95="+ms[37].toFixed(3)+"ms");
  }
});
