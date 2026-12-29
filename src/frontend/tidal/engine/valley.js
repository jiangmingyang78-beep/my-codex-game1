import {place} from './founders.js'
// One physical water ledger. The ecological fields are habitat indices,
// never additional stores of water or sediment.
import {origin,recover} from './recovery.js'
import {materials} from './materials.js'
import {install} from './biomass.js'
import {environment} from './environment.js'
import {geography} from './maps.js'
import {create} from './world.js'
import {generate,weather,ecology,clamp,catchUp,year} from './src/world.js'
import {scheduler,due,ecoAt,landAt,batches} from './rhythm.js'
import {blocks} from './src/land.js'
import {habitats} from './src/habitats.js'
import {balance} from './balance.js'
import {faunaStep,seedLife,touch} from './src/life.js'
import {prepareModels} from './src/community.js'

const dynamic = ('recovery mass wood leaf litter aquaticFood ledger schedule t life uid community events log rand jet geothermal bolt flash burning flowing '+
 'heat fire fuel ash bloom fruit dust algae nutrient remains print track smell mud '+
 'water soil snow rain temp wx wy lift fx fy grass tree h zone').split(' ')
const wetness=d=>Math.min(2, 3.9*d)
export async function valley(seed,width=448,extras=[],density=0){
 await prepareModels() // Nursing contact geometry is needed even for offline steps.
 if(density!==0&&(width!==448||seed!==6047||density!==55))throw Error("Invalid Alder world")
 const source=geography(seed,width)
 const S=create(seed,110,source,density?448:324), {W,H,N,X,Y,B}=S
 const map={width:W,height:H,seed:S.seed,H:Int16Array.from(S.bed,v=>Math.round(v*5)),
  elevation:S.bed,sea:S.sea,B:S.biome.slice(),T:S.temp,U:S.humidity,
  D:new Float32Array(N),spawn:S.animals.map(a=>a.i),falls:source?.falls??[]}
 const canopy=new Uint8Array(N)
 for(let i=0;i<N;i++){
  const d=B.depth(i)
  map.D[i]=wetness(d)
  if(S.sea[i]||d>.026)map.B[i]=12
  else if(map.B[i]===12)map.B[i]=8
  canopy[i]=+(S.tree[i]>.16&&map.B[i]!==12)
 }
 const w=S.eco=generate(map,canopy)
 const E=S.env=w.env=environment(S,w)
 w.fire=S.fire
 scheduler(S,w)
 const stock=install(S,w)
 w.risk=i=>B.flood(i)
 const baseZone=new Uint8Array(N)
 const players=()=>S.animals.map(({i},k)=>({k,x:X(i),y:Y(i)}))
 // Map Reflux depths to the swimming and wading thresholds used by Hunt.
 const velocity=[0,0]
 // River outputs persist across fauna ticks. Invalidate on ledger writes,
 // changed active chunks, and restores. Plants and tracks remain live.
 const marsh=density?null:new Uint8Array(N)
 const sampled=new Uint32Array(N),depths=new Float64Array(N)
 let epochId=1,riverTime=B.time,transitions=B.transitions
 const inject=B.inject
 // Active-cell transfers write h[i] only (including otter withdrawals).
 // A pooled reach can affect distant cells. Its writes invalidate all samples.
 S.waterRevision=0
 B.inject=(i,v,m)=>{
  if(B.mask[i]&&!S.sea[i])sampled[i]=0
  else if(!S.sea[i]||m)epochId++
  inject(i,v,m)
  S.waterRevision++
 }
 function sample(i){
  const b=B.groups[B.id[i]]
  if(!density||sampled[i]!==epochId){
   sampled[i]=epochId
   const d=depths[i]=E.depth(i)
   w.water[i]=wetness(d)

   w.h[i]=.55*S.bed[i]
   const flow=E.flow(i,d,velocity)
   w.fx[i]=flow[0];w.fy[i]=flow[1]
   w.slopeX[i]=E.gx(i)*.55;w.slopeY[i]=E.gy(i)*.55
   const wet=S.sea[i]?0:B.wet(i)
   if(marsh)marsh[i]=Number(wet>.22)
   else if(b&&w.zone){
    const depth=w.water[i]
    w.zone[i]=wet>.22&&depth<.67?7:depth>.102?(depth<.67?7:255):baseZone[i]===7||baseZone[i]===255?1:baseZone[i]
   }
   w.soil[i]=E.soil(i,d,wet)
   w.snow[i]=E.snow(i)
   if(b)w.rain[i]=Math.min(.16,b.rain/b.size*9)
  }
  if(!b){w.grass[i]=S.grass[i];if(w.zone)w.zone[i]=S.sea[i]?255:S.reed[i]>.2?7:1;return}
  const d=depths[i]
  w.mud[i]=Math.max(w.mud[i],S.mud[i])

  w.grass[i]=B.mask[i]?S.grass[i]:clamp(.52*S.grass[i]+.65*b.cov+.1)*(1-clamp((d-.026)*8))
  w.tree[i]=S.tree[i]>.14&&E.exposure(i,.1,d)>0?(S.biome[i]===5?1:2):0
 }
 for(let i=0;i<N;i++){
  sample(i)
  if(!w.tree[i])w.fuel[i]=w.grass[i]
 }
 habitats(w);baseZone.set(w.zone);epochId++
 w.aquaticFood=S.food
 materials(w,extras)
 const stateKeys=[...dynamic,...extras.map(x=>x.key)]
 seedLife(w)
 if(density){balance(w,density);place(w)}
 w.recovery=origin(w)
 const native=w.recovery.native.slice()
 S.contact=(k,j,i)=>{if(j!==i)touch(w,j,k,Math.atan2(Y(j)-Y(i),X(j)-X(i)))}

 const update=()=>{
  if(riverTime!==B.time||transitions!==B.transitions){
   epochId++;riverTime=B.time;transitions=B.transitions
  }
  const party=players()
  const now=ecoAt(S.t-S.start)
  if(now!==w.t+1)throw Error('nonsequential world tick')
  w.t=now
  // Restored channels draw on their own aquifer; both ends are booked.
  if(w.flowing && w.t%10===0)for(const site of w.sites)if(site.repaired){
   const i=site.run.at(-1),b=B.groups[B.id[i]]
   if(b){const q=Math.min(b.store,.035); b.store-=q; B.inject(i,q)}
  }
  const landscape=due(w.t)
  blocks(w,party,landscape)
  // Settle elapsed slow time before replacing the last observed habitat.
  const epoch=landAt(w.t),summer=Math.max(0,year(w).sun)
  function settlePast(i){
   const missed=epoch-w.schedule.last[i]-1
   if(missed>0)catchUp(w,i,missed,summer)
  }
  const cells=w.indices,activeCount=w.active.length
  if(landscape)for(let a=0;a<w.landCount;a++)settlePast(cells[a])
  for(let a=0;a<activeCount;a++)sample(cells[a])
  weather(w,density?S:undefined)
  // On legacy maps even an ungrouped land cell gets its final zone
  // after weather. Preserve that ordering for deterministic replays.
  if(marsh)for(const i of w.active){
   if(S.sea[i])continue
   const d=w.water[i]
   w.zone[i]=marsh[i]&&d<.67?7:d>.102?(d<.67?7:255):baseZone[i]===7||baseZone[i]===255?1:baseZone[i]
   w.temp[i]=.55*w.temp[i]+.45*(S.temp[i]*32+6*B.sun)
  }
  w.flash=Math.max(0,w.flash-1)
  let charge=0,storm=-1
  const checkStorm=landscape&&!w.flash
  if(checkStorm)for(let a=0;a<activeCount;a++){
   const i=cells[a]
   if(S.sea[i]||w.rain[i]===0)continue
   const potential=w.rain[i]*Math.max(0,w.temp[i]+2)*(.3+Math.max(0,w.lift[i]))*(1+w.salt[i])
   if(potential>charge){charge=potential;storm=i}
  }
  if(landscape)w.active=w.indices.subarray(0,w.landCount)
  if(landscape&&charge>.42&&!w.flash&&w.random()<.044){
   let i=storm
   for(const j of w.around(storm))if(!S.sea[j]&&w.fuel[j]*(1-w.soil[j])>w.fuel[i]*(1-w.soil[i]))i=j
   w.bolt=i;w.flash=2;w.events.lightning++
   if(!w.tiles[i]||i%batches===w.t%batches&&!w.active.includes(i)){
    settlePast(i)
    if(!w.tiles[i]){
     // A late lightning tile gains its new zone on the next weather pass.
     const previousZone=w.zone[i]
     sample(i);w.zone[i]=previousZone;sampled[i]=0
    }
    w.tiles[i]=1;w.indices[w.active.length]=i;w.active=w.indices.subarray(0,w.active.length+1)
   }
  }
  stock.begin()
  if(landscape)ecology(w)
  faunaStep(w,party)
  stock.commit()
  recover(w)
  for(let a=0;a<w.active.length;a++){
   const i=cells[a]
   if(!B.mask[i]||!B.groups[B.id[i]])continue
   S.mud[i]=Math.max(S.mud[i],w.mud[i])

  }
 }
 S.ecoStep=update
 S.ecoState=()=>Object.fromEntries(stateKeys.map(k=>[k,w[k]]))
 S.restoreEco=data=>{
  if(!data||data.t!==ecoAt(S.t-S.start))throw Error('动物时间与河网不一致')
  const q=data.schedule
  if(!(q?.pending instanceof Map)||q.last?.length!==N||q.last.some(t=>t>landAt(data.t)))throw Error('invalid schedule')
  epochId++;S.waterRevision++
  for(const k of stateKeys)w[k]=data[k]
  w.recovery??={...origin(w),native:native.slice()}
  S.food.set(w.aquaticFood);w.aquaticFood=S.food
  S.fire.set(w.fire);w.fire=S.fire
  for(let i=0;i<N;i++){w.slopeX[i]=E.gx(i)*.55;w.slopeY[i]=E.gy(i)*.55}
 }
 return S
}
