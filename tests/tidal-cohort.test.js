import assert from 'node:assert/strict'
import * as C from '../src/frontend/tidal/engine/src/cycle.js'
import {origin,recover} from '../src/frontend/tidal/engine/recovery.js'
const w={seed:909,t:0}
for(let n=0;n<20;n++){
 if(n===2)continue // controlled eagle
 const times=new Set()
 for(let i=1;i<=24;i++){
   const a=n<7?{uid:i,k:n,sex:0}:{id:i,k:n-7,sex:0}
   C.init(w,a)
   const b=structuredClone(a);C.init(w,b)
   assert.equal(a.lifespan,b.lifespan)
   a.egg=0;a.hatched=0
   let end=Math.round(a.lifespan*C.DAY)
   if(end/C.DAY<a.lifespan)end++
   assert.equal(C.ageState({...w,t:end-1},a),false)
   assert.equal(C.ageState({...w,t:end},a),true)
   times.add(end)
 }
 assert.equal(times.size,24)
}
const lake={seed:1,t:0,L:4,uid:1,community:{animals:[]},life:[{uid:1,k:5,sex:0}],
 around:i=>[(i+1)%4],X:i=>i,Y:()=>0,map:{sea:[]},lava:[],fire:[],heat:[],rock:[],temp:[],water:[.5,.5,.5,.5],algae:[.5,.5,.5,.5]}
lake.recovery=origin(lake);lake.life=[]
for(const t of [420,840]){lake.t=t;recover(lake);assert.equal(lake.life.length,0)}
lake.t=1260;recover(lake)
assert.equal(lake.life.length,2);assert.equal(lake.recovery.arrivals[5],2)
assert.ok(lake.life.every(a=>a.arrived===1260&&!a.mother))
console.log('19 wild profiles x 24 individual deadlines and fish recovery OK')
