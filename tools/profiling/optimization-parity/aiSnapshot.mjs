// Differential fixtures adapted from the supplied 161–200 evidence package.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { createServer } from "../../../src/frontend/node_modules/vite/dist/node/index.js";
export async function snapshotAi(root) {
  const server = await createServer({configFile:false,root,appType:"custom",resolve:{alias:{"@":resolve(root,"src/frontend/src")}},server:{middlewareMode:true,watch:null,ws:false},optimizeDeps:{noDiscovery:true,include:[]},plugins:[{
    name:"isolated-leaf-entry-imports",
    transform(code,id) { if (id.replaceAll("\\","/").endsWith("/systems/movement.ts")) return code+"\nexport { normalizeMove };"; },
    enforce:"pre",
    resolveId(id) { if (id === "./survivalEntryImports.js") return "\0ssr-entry-props"; },
    load(id) { if(id==="\0ssr-entry-props") return `
      import { SIZE, MAX_HP, point, distance } from "@/survival/config.js";
      import { chillSpeed } from "@/systems/buffs.ts";
      import { isPlantSolidAt, tickPlants } from "@/systems/survival/plantSystem.ts";
      import { winterMovementMultiplier, tickWinterNeeds } from "@/systems/survival.ts";
      import { tickHearth } from "@/systems/survival/campProjects.ts";
      import { supportsSnowFootprint } from "@/systems/world/worldTypes.ts";
      import { solidSurvivalTerrain as solidTerrain } from "@/systems/survival/survivalBiomes.ts";
      import { winter, winterPhase } from "@/systems/survival/rhythm.js";
      import { getWeatherModifiers, tickWeather } from "@/systems/survival/weatherSystem.ts";
      import { insideFireCircle } from "@/systems/campCircle.ts";
      import { shouldDespawn, spawnRadii } from "@/systems/combat/spawnRules.ts";
      export const entryImports={SIZE, MAX_HP, point, distance, chillSpeed, isPlantSolidAt, winterMovementMultiplier, supportsSnowFootprint,solidTerrain,
        insideFireCircle, shouldDespawn, spawnRadii, tickWinterNeeds,tickHearth,tickPlants, winter,winterPhase,getWeatherModifiers,tickWeather};
    `; }
  }]});
  try {
    const load = (p) => server.ssrLoadModule("/src/frontend/src/"+p);
    const {createCombatInteract}=await load("survival/combatInteract.js");
    const {createSurvivalCombat}=await load("survival/combat.js");
    const {createRaidDefense}=await load("survival/raidDefense.js");
    const { normalizeMove, moveHero, consumeDashStart, isHeroDashActive } = await load("systems/movement.ts");
    const { createSurvivalEntryMovement } = await load("survival/survivalEntryMovement.js");
    const { createCombatEnemyAi } = await load("survival/combatEnemyAi.js");
    const { createSurvivalSeedEnemy } = await load("shared/monsterCatalog.js");
    const { createCombatThreats } = await load("survival/combatThreats.js");
    const { createCombatStrikes } = await load("survival/combatStrikes.js");
    const { createSurvivalEntryPlayer } = await load("survival/survivalEntryPlayer.js");
    const {currentWeapon,heroAttack}=await load("systems/combat/heroAttack.ts");
    const {createSurvivalEntryTick}=await load("survival/survivalEntryTick.js");
    const {igniteOilFromRiposte,tickOilBarrels,OIL_BLAST}=await load("systems/world/arenaBarrels.ts");
    const { raidSpawnPoints, raidApproach } = await load("systems/survival/raidSpawn.ts");
    const { raidPlan } = await load("systems/survival/nightForecast.ts");
    const {runTerrain}=await load("systems/world/runTerrain.ts");
    const {elementalRules, neighbors}=await load("systems/world/elementGrid.ts");
    const {survivalCellKey}=await load("systems/survival/survivalBiomes.ts");
    const { TILE } = await load("systems/world/worldTypes.ts");
    const { LightGrid } = await load("systems/world/lightGrid.ts");
    const {spawnPlant} = await load("systems/survival/plantRegistry.ts");
    const { createTestRun, getTestSystems, getTestEternalSystems, addTestEnemy } = await server.ssrLoadModule("/tests/fixtures/testFactories.ts");
    const sys = getTestSystems();
    const originalMath = Object.fromEntries(["hypot","floor","cos","sin","min"].map(k=>[k,Math[k]]));
    const counts = {};
    const profile = (keys, callback) => {
      for (const key of keys) Math[key] = (...args) => {
        counts[key]=(counts[key]??0)+1;
        return originalMath[key](...args);
      };
      try { return callback(); }
      finally { for (const key of keys) Math[key] = originalMath[key]; }
    };
    const seed = (seed,x,y) => ((Math.imul(x+0x43005,0x45d9f3b) ^ Math.imul(y+0x50007,0x27d4eb2d) ^ (seed * 0x9e3779b1))>>>0) % 251;
    // #161: compare the ordinary/raider snapshots, route motion, stake deaths and callback order.
    const classicAi = [];
    for (const stakes of [false,true]) for (const raid of [false,true]) for (const hp of [1,3]) for (const sensing of [false,true]) for (const alerted of [false,true]) for (const tile of [0,1.99999,2,2.00001,3.99999,4,5,6,6.00001]) {
      const trace=[];
      const state={player:{x:440,y:24},survival:{age:200,fuel:10},navigation:{senses:()=>{trace.push(["sense"]);return sensing;}}};
      const e=createSurvivalSeedEnemy("frost_rat",24+tile*16,24,1);
      Object.assign(e,{hp,raid,alerted,raidApproachReached:false,encounterEnemyKey:hp===1?"fixture":undefined});
      const ai=createCombatEnemyAi({
        getState:()=>state,camp:{x:1,y:1},campProjectDone:id=>{trace.push(["project",id]);return stakes;},
        chaseStep:{x:0,y:0},clearCombatPath:()=>false,
        survivalEnemyHooks:{moveBy:(actor,x,y)=>{trace.push(["moveBy",x,y]); actor.x+=x;actor.y+=y;}},
        hurtFromEnemy:()=>true, move:(actor,x,y,r)=>{trace.push(["move",x,y,r]);actor.x+=x;actor.y+=y;},
        exposeRaider:()=>trace.push(["expose"]), worldCell:actor=>({x:Math.floor(actor.x/16),y:1}), sameTile:()=>false,
        approaches:()=>({marker:{x:5,y:3},routes:new Map()}),raidRecoveryPaths:()=>new Map([[Math.floor(e.x/16)+",1",{x:1,y:2}]]),
        writeSave:()=>trace.push(["save"]),sparks:(...args)=>trace.push(["sparks",...args]),invalidateHeatSources:()=>trace.push(["heat"]),
      });
      const before=counts.hypot??0;
      profile(["hypot"],()=>ai.enemyUpdate(e,.125));
      const op = (counts.hypot??0)-before;
      classicAi.push({stakes,raid,op,hp:e.hp,x:e.x,y:e.y,alerted:e.alerted,raidApproachReached:e.raidApproachReached,stakeAt:e.stakeAt,fuel:state.survival.fuel,trace});
    }
    // #162: preserve ordered terrain, build and plant lookups for scalar corner tests.
    const clear=[];
    for (const mode of ["adventure","survival","farm"]) for (const lit of [0,3]) for (const rad of [0,1,4,8]) for (let i=0;i<196;i++) {
      const x = (32+(i%7))*16+3*(i%5)-4.001+((i%2)*.002);
      const y = (12+Math.floor(i/28))*16+3*(i%5)-1.001+((i%2)*.002);
      const trace=[];
      const plants = new Map();
      for(let tx=31;tx<=40;tx++) for(let ty=10;ty<=20;ty++) if(seed(i%4,tx,ty)<35) spawnPlant(plants,"frost_pine",tx,ty,{stage:2});
      const plantGet=plants.get.bind(plants);
      plants.get = k => {trace.push(["p",k]);return plantGet(k);};
      const engine=createSurvivalEntryMovement({mode,lit:new Set(Array.from({length:lit},(_,x)=>x)),plantRegistry:plants,
        terrainTile:(tx,ty)=>{trace.push(["t",tx,ty]);return seed(i+1,tx,ty)<80?5:1;},
        buildingBlocks:(tx,ty)=>{trace.push(["b",tx,ty]);return seed(12+i%3,tx,ty)<65;}});
      const before=counts.floor??0;
      const open=profile(["floor"],()=>engine.clearAt(x,y,rad));
      clear.push({mode,open,trace,op:counts.floor-before});
    }
    // #166: signed zero/non-finite analog, plus normal and dash-start headless trajectory.
    const normalized=[];
    for(const x of [-Infinity, -1e20, -2, -1, -.1, -0, 0, Number.MIN_VALUE, 0.2, 1, 2, 1e20,Infinity,NaN])
      for(const y of [-Infinity,-1,-0,0,1,2,Infinity,NaN]){
        const out={x:0,y:0},before=counts.hypot??0;
        assert.equal(profile(["hypot"],()=>normalizeMove(x,y,out)),out);
        normalized.push({out,op:counts.hypot-before});
      }
    const hero=[];
    for(const seed of [1,52,2048]) for(const external of [true,false]){
      const state=createTestRun({systems:sys,seed});
      for(let i=0;i<120;i++) {
        const input={moveX:i%3?0:-1,moveY:i%4?0:1,dashPressed:i%29===0};
        const before=counts.hypot??0;
        profile(["hypot"],()=>moveHero(state,sys,input,.016,external?{x:state.hero.x+0.5,y:state.hero.y+1}:undefined));
        const {x,y,facingX,facingY,hunger}=state.hero;
        hero.push({x,y,facingX,facingY,hunger,dash:consumeDashStart(state),active:isHeroDashActive(state),op:counts.hypot-before});
      }
    }
    // #167: all 4-key masks+aliases through the actual standalone directional update.
    const keyboard=[];
    for(let mask=0;mask<256;mask++) {
      const trace=[];
      const keys=new Set(["a","d","w","s","arrowleft","arrowright","arrowup","arrowdown"].filter((_,idx)=>mask&(1<<idx)));
      const run={mode:"adventure",phase:"play",keys,elapsed:0,attackBuffer:0,footTravel:0,player:{x:14,y:20,dx:4,dy:5,walk:0,hurt:0,cooldown:0},weatherMods:{moveSpeedMult:1},
        getCraftJob:()=>null, getPointerPress:()=>null, zoneAt:()=>"", $:()=>({textContent:""}),loadout:()=>null,move:(actor,x,y,r)=>{trace.push([x,y,r]);actor.x+=x;actor.y+=y;},automaticAttack(){}, holdPointer(){},advanceArrows(){},updateEnemyThreats(){}, enemies:[],drops:[], loot:[], gameObjects:[], navigation:{prepare(){}},tick:0,
      };
      const before=counts.hypot??0;
      profile(["hypot"],()=>createSurvivalEntryPlayer(run).update(.016));
      keyboard.push({player:run.player,trace,op:counts.hypot-before});
    }
    // #168: projectile traces, wall hit order, life expiry, damage and pool recovery.
    const projectiles=[];
    for(let i=0;i<125;i++){
      const trace=[], phase="play", player={x:i%2?20:100,y:6,hp:10,hurt:0};
      const enemyProjectiles=[{x:0,y:4,vx:100+i,vy:i%7,life:.1+i/95,damage:2}, {x:16,y:2,vx:-100,vy:0,life:.5,damage:1,raid:true}];
      let velocityReads=0;
      for (const projectile of enemyProjectiles) {
        for (const k of ["vx","vy"]) {
          let value = projectile[k];
          Object.defineProperty(projectile,k,{enumerable:true,configurable:true,get(){velocityReads++;return value;},set(v){value=v;}});
        }
      }
      const ops=createCombatThreats({ATTACK_PATH_STEP:3, getState:()=>({phase,player}), clearAt:(x,y,r)=>{trace.push(["clear",x,y,r]);return x<14+i%24;},
        enemyProjectiles,enemyAoeZones:[],renderHud:()=>trace.push(["hud"]),setFlash:(...args)=>trace.push(["flash",...args]),loadout:()=>null,
        sparks:(...args)=>trace.push(["fx",...args]), sound:(...args)=>trace.push(["sound",...args]), impact:(...args)=>trace.push(["impact",...args]),move:(...args)=>trace.push(["move",...args.slice(1)])});
      ops.updateEnemyThreats(0.015+i/160);
      const op=velocityReads;
      projectiles.push({trace,player,enemyProjectiles:enemyProjectiles.map(s=>({...s})),op});
    }
    // #169: arrow selection order, invisible keeper, exact boundary, wall, two overlapping targets.
    const arrows=[];
    for(let i=0;i<144;i++){
      const trace=[],facing=i%2?1:-1,player={x:0,y:0},lit=new Set(Array(i%4).fill(0).map((_,x)=>x));
      const enemies=["keeper","rat","rat2","rat.dead"].map((id,index)=>({id,hp:index<3?3:0,max:2,x:facing*(16+i%7+index/4),y:2*i%13}));
      let findCalls=0;
      enemies.find=function(predicate){findCalls++;return Array.prototype.find.call(this,predicate);};
      const gear={arrows:[{x:0,y:0,dx:facing,dy:0,left:20+i%30,damage:2}]};
      const ops=createCombatStrikes({ATTACK_PATH_STEP:3,altars:[],getState:()=>{trace.push(["state"]);return {enemies,player,lit,hitStop:0};},clearAt:(x,y)=>{trace.push(["clear",x,y]);return i%4!==0||Math.abs(x)<7;},move:(e,x,y)=>{e.x+=x;e.y+=y;},sound:(...args)=>trace.push(["sound",...args]),impact:(...args)=>trace.push(["impact",...args]),sparks:(...args)=>trace.push(["fx",...args]),loadout:()=>gear,
        renderAdventureQuests(){},setMessage(){},onDefeated(){},});
      ops.advanceArrows(.2);
      delete enemies.find;
      arrows.push({enemies,gear,trace,op:findCalls});
    }
    // #173: north/east/south/west id spaces, live crowd, x/y ties and protected lanes.
    const raiders=[];
    const center={x:8,y:8}, grid=new LightGrid(16), tuning={minSpawnRadius:15,maxSpawnRadius:22,despawnRadius:30,categoryCap:{hostile:12,elite:4,neutral:12}};
    grid.sync(0,[]);
    for(let n=1;n<=84;n++){
      const random=(x,y)=>seed(n,x,y)<235;
      const direction=raidPlan(n,4).direction;
      const routes=raidApproach({x:0,y:0},direction,15,22,random,(x,y)=>Math.abs(x)<=4&&Math.abs(y)<=4).spawnRoutes;
      const enemies=Array.from({length:26},(_,i)=>({hp:i%5>0?1:0,x:(i<8?50+i:n%9+i%15)*16+.5,y:(i<8?200:i%2?i*9:-i*9)}));
      const candidateCell = routes.keys().next().value;
      if(candidateCell && n%4===0){
        const [x,y]=candidateCell.split(",").map(Number);
        enemies.push({hp:1,x:x*16+24+(n%3===0?-.0001:0),y:y*16+8});
      }
      const before=counts.hypot??0;
      const points=profile(["hypot"],()=>raidSpawnPoints({seed:n,day:4,age:345+n%5,remaining:7,center,view:{x:-184,y:-104,width:384,height:224},tile:16,guarded:n%2===1,routes,grid,tuning,enemies,pool:[{id:"ash_wolf"},{id:"frozen_guard"}]}));
      raiders.push({points,op:counts.hypot-before});
    }
    // Interaction shortlist: full priority and exact equal-distance candidates.
    const interactions=[];
    for(let i=0;i<240;i++){
      const base=Array.from({length:26},(_,j)=>({x:j%7+i%3,y:Math.floor(j/7),type:j%2?"blessing":"camp",id:j}));
      const player={x:i%23*7,y:i%17*14}, state={player};
      if(i%7===0)Object.assign(player,{x:16,y:8});
      const op=createCombatInteract({camp:base[0],gate:base[1],core:base[2],commissionBoard:base[3],altars:[base[4]],landmarks:base.slice(5,12),actionTiles:base.slice(12),getState:()=>state});
      const before=counts.hypot??0;
      const hit=profile(["hypot"],()=>op.target());
      interactions.push({hit,op:counts.hypot-before});
    }
    // LOS query geometry and count positional getter reads.
    const traces=[];
    for(let i=0;i<240;i++){
      const trace=[]; let reads=0;
      const pos=(x,y)=>({get x(){reads++;return x;},get y(){reads++;return y;}});
      const enemyProjectiles=[],enemyAoeZones=[];
      const op=createSurvivalCombat({altars:[],landmarks:[],actionTiles:[],enemies:[],enemyProjectiles,enemyAoeZones,clearAt:(x,y,r)=>{trace.push([x,y,r]);return i%3!==0||x<15||y<0;}});
      const from=pos(i%3*.4,i%9),to=pos(1+i%13*3,2-i%17);
      const rs=[0,1,3,3.00001,58,120,NaN,undefined];
      const hit=op.clearCombatPath(from,to,rs[i%rs.length]);
      traces.push({hit,trace,op:reads});
    }
    // Only neighbor order and early break can change brazier exposure.
    const defenses=[];
    let scanClosures = 0;
    const originalSome = neighbors.some;
    neighbors.some=function(predicate) {
      scanClosures++;
      return originalSome.call(this,predicate);
    };
    for(let i=0;i<160;i++){
      const trace=[],x=i%12-4,y=Math.floor(i/12);
      const builds={};
      if(i%5!==0){const [dx,dy]=neighbors[i%neighbors.length];builds[survivalCellKey(x+dx,y+dy)]=i%2?"brazier":"emberBrazier";}
      const t={frostZone:i%4===0,burning:i%7===0,scorched:i%3===0};
      const enemy={x:x*16+8,y:y*16+8,_def:{elementResistance:{}},raidDefenseCell:i%4===1?x+","+y:undefined};
      const state={survival:{age:10,builds:new Proxy(builds,{get: (o,k)=>{trace.push(["build",k]);return o[k];}})},
        elementGrid:{at:(a,b)=>{trace.push(["element",a,b]);return t;}},
        elementTerrain:{fireproof:(a,b)=>{trace.push(["fireproof",a,b]);return i%13===0;}},
        navigation:{ignite:(a,b,e)=>{trace.push(["ignite",a,b]);e.push("fire");t.scorched=true;}}};
      const op=createRaidDefense({getState:()=>state,worldCell:()=>({x,y}),presentElements:(...args)=>trace.push(["present",...args])});
      const prev = scanClosures;
      op.exposeRaider(enemy);
      defenses.push({enemy,trace,op:scanClosures-prev});
    }
    delete neighbors.some;
    // Shared hero fixtures: equipment ownership reads and ordered swing events.
    const heroStrikes=[];
    for(let i=0;i<60;i++){
      let reads=0;
      const r=createTestRun({systems:sys,seed:52+i,enemiesById:{}});
      const items=sys.data.itemList.map(item=>item.id);
      for(let j=0;j<items.length;j++) if((j+i)%11===0)r.inventory[items[j]]=j%3+1;
      r.inventory=new Proxy(r.inventory,{get:(o,k)=>{reads++;return o[k];}});
      const weapon=currentWeapon(r,sys);
      const weaponReads=reads;
      const enemyKind="frost_rat";
      for(let j=0;j<6;j++)addTestEnemy(r,sys,enemyKind,{x:r.hero.x+j*6,y:r.hero.y-j*3});
      const events=[];
      const result=heroAttack(r,sys,events);
      heroStrikes.push({weapon,events,result,hero:r.hero,enemies:r.enemiesById,op:weaponReads});
    }
    // Actual standalone survival tick through heat order and cold damage.
    const climate=[];
    for(let i=0;i<120;i++){
      const weather=(await load("systems/survival/weatherSystem.ts")).createWeatherState();
      const state={phase:"play",DAY_SECONDS:192,
        survival:{age:161,warmUntil:0,stock:{},campProjects:{},fuel:20,hunger:40,cozyMode:false,beaconGuard:0},
        dailyClock:{day:1,cold:1,duskStart:108,nightStart:120},player:{x:64,y:72,hp:30}, weatherState:weather,elementGrid:{at:()=>undefined},mainCampCircle:()=>({x:0,y:0,radius:2}),maxHealth:()=>30,updateSurvivalFarms(){},tuning:{fuelConsumptionMultiplier:1,coldHungerPerSecond:.7},rates:{movingHungerPerSec:.9,idleHungerPerSec:.5},
        observeEncounters(){},survivalElementStep(){},plantRegistry:new Map(),canMatureSurvivalPlant(){return true;},getWildlife(){return[];},setWildlife(){},updateWildlife(){},updateCampShelter(){},updateCampCritters(){},updateTime(){},tickRaid(){},invalidateHeatSources(){},survivalHeatSources(){return heat;},paintNightForecast(){},announceWinter(){},say(){},writeSave(){}, survivalHud(){},
      };
      const heat=Array.from({length:35},(_,j)=>({x:(20+j)*27,y:j*57,radius:16+(j%11)}));
      if(i%3===0)heat.splice(i%17,0,{x:64+(i%2?.0001:0),y:96,radius:24});
      if(i%7===0)heat.unshift({x:64+9,y:72+12,radius:15});
      const before=counts.hypot??0;
      profile(["hypot"],()=>createSurvivalEntryTick(state).updateSurvival(.125));
      climate.push({survival:state.survival,weather:state.weatherState,player:state.player,op:counts.hypot-before});
    }
    // Barrel blasts use real run fixtures and maintain chain/detonation/event order.
    const blasts=[];
    for(let i=0;i<120;i++){
      const x=80,y=80;
      const barrels=Array.from({length:16},(_,j)=>({id:"barrel"+j,kind:"oil_barrel",x:x+j*16,y:y+(j%4?0:16)}));
      const probeSys={...sys,world:{...sys.world,objectList:barrels}};
      const state=createTestRun({systems:probeSys,seed:52+i,enemiesById:{},hero:{x:x+i%7,y:y+i%11}});
      if(i%2)state.changesByObjectId.barrel0={opened:true};
      const events=[];
      if(i%3===0)state.elements.scorch(6,5,3,{fireproof:()=>false},events);
      const before=counts.hypot??0;
      profile(["hypot"],()=>{
        if(i%3===0)tickOilBarrels(state,probeSys,events);
        else igniteOilFromRiposte(state,probeSys,[0,16,24,Math.sqrt(2)*16,32,48,Infinity,NaN][i%8],events);
      });
      blasts.push({patch:state.changesByObjectId,events,op:counts.hypot-before});
    }
    // Generated and authored terrain query parity, exact core-distance and wall borders.
    const terrainChecks=[];
    for(let i=0;i<36;i++){
      const world={...sys.world};
      const t=world.tileSize;
      world.tiles=world.tiles.slice();
      world.campfire={...world.campfire,x:10.5*t+i%3,y:10.5*t-(i%5)};
      for(let x=1;x<35;x++) for(let y=1;y<30;y++)if(seed(i,x,y)<70)world.tiles[y*world.widthTiles+x]=TILE.wall;
      const probeSys={...sys,world};
      const r=createTestRun({systems:probeSys});
      const terrain=runTerrain(r,probeSys);
      const before=counts.hypot??0;
      const result=profile(["hypot"],()=> Array.from({length:1200},(_,j)=>terrain.fireproof(j%40-2,Math.floor(j/40)-2)));
      terrainChecks.push({result,op:counts.hypot-before});
    }
    return {classicAi,clear,normalized,hero,keyboard,projectiles,arrows,raiders,interactions,traces,defenses,heroStrikes,climate,blasts,terrainChecks};
  } finally { await server.close(); }
}
