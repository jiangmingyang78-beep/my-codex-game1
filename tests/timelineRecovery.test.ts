import assert from "node:assert/strict";
import {test} from "node:test";
import fc from "fast-check";
import {
  initialMachine,restoreMachine,transition,
  type Machine,type Signal,type Descent
} from "@/timeline/descentMachine";
import {
  commitDescent,dispatch,expandSlots,newWorld,progressOf,restoreJournal,
  type Journal
} from "@/timeline/events";
import {emptyRelics,validateRelics} from "@/timeline/relics";
import {knowledgeGraph} from "@/timeline/projections/knowledgeGraph";
import {visualEchoes} from "@/timeline/projections/visualEchoes";
import {futureEcology,initialEcology} from "@/timeline/projections/futureEcology";

const device=Object.freeze({unlockedHeroes:[],metaUnlocks:Object.freeze(["sluice"])});
const present={era:"present",kind:"survivor"} as const;
const future={era:"future",kind:"deer"} as const;
const route={activeForm:present,targetForm:future};
const back={activeForm:future,targetForm:present};
const acquire={kind:"acquire",itemId:"bud",instanceId:"i",txId:"tx",slot:0} as const;
const request={txId:"tx",route,relic:acquire};
const start=initialMachine(newWorld("w"));
const json=(x:unknown)=>JSON.parse(JSON.stringify(x));
function step(state:Machine,type:Exclude<Signal["type"],"prepare">,txId="tx"){
  return transition(state,{type,txId},device).state;
}
function prepare(state:Machine,req:Descent=request){
  return transition(state,{type:"prepare",request:req},device).state;
}
function commit(state:Machine,req:Descent=request){
  return step(step(prepare(state,req),"stage",req.txId),"commit",req.txId);
}
function complete(state:Machine,req:Descent=request){
  return step(commit(state,req),"activate",req.txId);
}

test("only the world event stream is needed to rebuild every slot, receipt and form",()=>{
  let state=initialMachine(expandSlots(expandSlots(newWorld("w"),"second",2),"third",3));
  const requests:Descent[]=[
    {...request,relic:{...acquire,slot:2}},
    {txId:"t2",route:back,relic:{kind:"transform",txId:"t2",instanceId:"i",itemId:"sprout"}},
    {txId:"t3",route,relic:{kind:"consume",txId:"t3",instanceId:"i"}},
    {txId:"t4",route:back},
  ];
  for(const req of requests){
    state=complete(state,req);
    const events=json(state.journal.events);
    const restored=restoreJournal("w",[...events,...events],device);
    const rebuilt=initialMachine(restored);
    assert.deepEqual(rebuilt,state);
    assert.equal(progressOf(restored).relics.capacity,3);
    assert.equal(transition(rebuilt,{type:"replay",txId:req.txId},device).state,rebuilt);
    validateRelics(rebuilt.relics);
  }
  assert.deepEqual(state.relics.slots,{});
  assert.deepEqual(state.relics.receipts.map(r=>r.itemId),["bud","sprout","sprout"]);
  assert.throws(()=>prepare(state,{...request,txId:"again",relic:{...acquire,txId:"again"}}),/duplicate/);
  assert.notDeepEqual(complete(start).journal.events,complete(start,{txId:"tx",route}).journal.events);
});

test("torn COMMIT, forged settlement or missing evidence cannot reach ACTIVE",()=>{
  const state=commit(start);
  const interrupted=step(state,"interrupt");
  const torn={...interrupted,relics:emptyRelics()};
  validateRelics(torn.relics);
  assert.throws(()=>step(torn,"recover"),/inconsistent/);
  assert.throws(()=>step({...state,relics:emptyRelics()},"activate"),/inconsistent/);
  const corruptions:((x:ReturnType<typeof json>)=>void)[]=[
    x=>{x.relics=emptyRelics()},
    x=>{x.receipts=[]},
    x=>{x.receipts[0].relic.itemId="fake"},
    x=>{x.pending.relic.itemId="fake"},
    x=>{x.journal.events=[]},
    x=>{x.journal.events[0].kind="future.descent"},
    x=>{x.journal.events[0].request.relic.txId="other"},
    x=>{x.activeForm=present},
    x=>{x.relics.slots[3]=x.relics.slots[0]},
    x=>{x.resume="STAGE"},
  ];
  for(const change of corruptions){
    const raw=json(interrupted);
    change(raw);
    assert.throws(()=>restoreMachine("w",raw,device));
  }
  assert.throws(()=>restoreMachine("different",json(interrupted),device));
  const restored=restoreMachine("w",json(interrupted),device);
  assert.deepEqual(step(step(restored,"recover"),"activate"),complete(start));
  assert.throws(()=>step(restored,"abort"));
  assert.throws(()=>step(state,"abort"));
});

test("reject unavailable slots before prepare; abort safely before commit",()=>{
  assert.throws(()=>prepare(start,{...request,relic:{...acquire,slot:1}}),/unavailable/);
  for(const pending of [prepare(start),step(prepare(start),"stage")]){
    for(const state of [pending,step(pending,"interrupt")]){
      const resumed=restoreMachine("w",json(state),device);
      const idle=step(resumed,"abort");
      assert.deepEqual(idle,start);
      assert.deepEqual(complete(idle),complete(start));
    }
  }
  const active=complete(start);
  const pending=prepare(active,{txId:"back",route:back});
  assert.deepEqual(step(pending,"abort","back"),active);
});

test("transaction inputs and issued history cannot mutate the committed evidence",()=>{
  const req=json(request);
  const pending=prepare(start,req);
  req.relic.itemId="mutated";
  const committed=step(step(pending,"stage"),"commit");
  assert.equal(committed.relics.slots[0]?.itemId,"bud");
  assert.ok(Object.isFrozen(committed.journal.events));
  assert.ok(Object.isFrozen(committed.receipts[0].request.relic));
  assert.throws(()=>prepare(committed,req),/txId conflict/);
});

const command={worldId:"w",commandId:"x",kind:"past.repair",landmark:"canal",zone:"valley",presentDay:1} as const;
test("reject mismatched IDs on restore and keep the next canonical ID available",()=>{
  const world=dispatch(newWorld("w"),[command]);
  const [first]=world.events;
  for(const eventId of ["e:2","e:01","x","e:0"])
    assert.throws(()=>restoreJournal("w",[{...first,eventId}]),/eventId/);
  assert.throws(()=>restoreJournal("w",[first,{...first,eventId:"e:2",seq:2}]),/identity/);
  fc.assert(fc.property(fc.integer({min:1,max:128}),n=>{
    const actions=Array.from({length:n},(_,i)=>({...command,commandId:"c"+i}));
    const original=dispatch(newWorld("w"),actions);
    const restored=restoreJournal("w",json(original.events));
    assert.throws(()=>dispatch(restored,[{...command,parentEventId:"e:"+n}]),/invalid parentEventId/);
    const continued=dispatch(restored,[command]);
    assert.equal(continued.events.at(-1)?.eventId,"e:"+(n+1));
  }),{seed:20261216,numRuns:50});
});

test("no projection accepts mixed-world logs, raw copies or injected metadata",()=>{
  const world=dispatch(newWorld("w"),[command]);
  const options={water:true,seeds:false,...device};
  for(const raw of [{worldId:"w2",events:world.events},{...world},json(world)]){
    const fake=raw as Journal;
    assert.throws(()=>knowledgeGraph(fake,options),/unverified/);
    assert.throws(()=>visualEchoes(fake),/unverified/);
    assert.throws(()=>futureEcology(initialEcology("w2"),fake,1),/unverified/);
    assert.throws(()=>initialMachine(fake),/unverified/);
  }
  assert.throws(()=>restoreJournal("w2",world.events),/wrong world/);
  assert.equal(knowledgeGraph(newWorld("w2"),options)[0].blueprint,undefined);
  assert.equal(knowledgeGraph(world,options)[0].blueprint,"sluice");
  assert.deepEqual(device.metaUnlocks,["sluice"]);
});

test("direct descent retries keep the original sequence even after day advancement",()=>{
  const once=commitDescent(newWorld("w"),request,device);
  const later=dispatch(once,[{...command,kind:"future.observe",presentDay:3}]);
  assert.equal(commitDescent(later,json(request),device),later);
  assert.equal(progressOf(later).relics.receipts.length,1);
  assert.throws(()=>commitDescent(later,{...request,relic:{...acquire,itemId:"other"}},device),/commandId conflict/);
  assert.throws(()=>commitDescent(later,{...request,txId:"x"},device),/commandId conflict/);
});

test("a rejected batch cannot consume an event ID or alter settled travel and relic evidence",()=>{
  const world=commitDescent(newWorld("w"),request,device);
  const saved=json(world.events);
  const relic={action:acquire,slot:0,itemId:"bud"};
  const expected={
    activeForm:future,
    receipts:[{request,relic}],
    relics:{
      capacity:1,slots:{0:{instanceId:"i",itemId:"bud",stage:"acquired"}},
      receipts:[relic],
    },
  };
  const observation={...command,kind:"future.observe",presentDay:2,parentEventId:"e:1"} as const;
  const next={...observation,commandId:"next"};
  const verify=()=>{
    assert.deepEqual(world.events,saved);
    assert.deepEqual(progressOf(world),expected);
    assert.deepEqual(knowledgeGraph(world,{water:true,seeds:false})[0].history,[]);
    assert.deepEqual(visualEchoes(world),{});
    assert.equal(commitDescent(world,json(request),device),world);
    const retry=dispatch(world,[observation,observation]);
    assert.deepEqual(retry.events,[...saved,{...observation,eventId:"e:2",seq:2}]);
    assert.deepEqual(progressOf(retry),expected);
    assert.equal(dispatch(retry,[observation]),retry);
  };
  verify();
  for(const [invalid,reason] of [
    [{...next,worldId:"other"},/wrong world/],
    [{...next,commandId:"tx"},/commandId conflict/],
    [{...observation,landmark:"grove"},/commandId conflict/],
    [{...next,parentEventId:"e:2"},/invalid parentEventId/],
    [{...next,parentEventId:"e:3"},/missing parentEventId/],
    [{...next,presentDay:1},/day regression/],
    [{worldId:"w",commandId:"next",kind:"present.fell",zone:"valley",amount:0,presentDay:2},/integer out of range/],
  ] as const){
    assert.throws(()=>dispatch(world,[observation,invalid]),reason);
    verify();
  }

  // Recovery can also stage a new settlement before encountering a broken tail.
  const home={
    worldId:"w",commandId:"home",kind:"future.descent",seq:2,eventId:"e:2",presentDay:2,
    request:{txId:"home",route:back,relic:{kind:"consume",txId:"home",instanceId:"i"}},
  };
  const batch=[...saved,home,{...observation,seq:4,eventId:"e:4"}];
  const before=json(batch);
  assert.throws(()=>restoreJournal("w",batch,device),/invalid sequence/);
  assert.deepEqual(batch,before);
  verify();
  // A valid consume followed by a reference to the closed trip must also roll back.
  const closed=[...saved,home,{...observation,seq:3,eventId:"e:3"}];
  const snapshot=json(closed);
  assert.throws(()=>restoreJournal("w",closed,device),/invalid parentEventId/);
  assert.deepEqual(closed,snapshot);
  verify();
  const recovered=restoreJournal("w",[...saved,home,home],device);
  assert.deepEqual(recovered.events,[...saved,home]);
  assert.deepEqual(progressOf(recovered).receipts,[
    {request,relic},{request:home.request,relic:{action:home.request.relic,slot:0,itemId:"bud"}},
  ]);
  assert.deepEqual(progressOf(recovered).relics.slots,{});
  verify();
});
