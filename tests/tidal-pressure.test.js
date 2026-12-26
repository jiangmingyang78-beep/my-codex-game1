import assert from 'node:assert/strict'
import {opportunity,room,exposed} from '../src/frontend/tidal/engine/src/pressure.js'
import * as C from '../src/frontend/tidal/engine/src/cycle.js'
import {materials} from '../src/frontend/tidal/engine/materials.js'
import {catchUp} from '../src/frontend/tidal/engine/src/world.js'
const w={seed:42,t:1,L:2,id:()=>0,around:()=>[1]}
for(const key of 'grass algae tree nutrient dust fruit aquaticFood remains soil water temp ash salt bloom smell mud print rock'.split(' '))w[key]=new Float64Array(2)
w.grass.fill(.8)
w.soil.fill(.36)
w.temp.fill(16)
materials(w)
const counts=[8,2,0,2,0,16,0]
const doe={k:0,uid:1,sex:0,energy:.9,ready:0}
C.init(w,doe,true)
assert.equal(C.canMate(w,doe,opportunity(0,8,'春')),true)
assert.equal(C.canMate(w,{...doe,independent:false},true),false)
assert.equal(C.canMate(w,{...doe,physical:.99},true),false)
assert.equal(C.canMate(w,{...doe,gestationEnd:100},true),false)
assert.equal(C.related(doe,{uid:4,mother:1}),true)
assert.equal(C.related({uid:5,father:2},{uid:4,father:2}),true)
assert.equal(C.related({uid:5,father:3},{uid:4,father:2}),false)
assert.ok(room(w,doe,counts,10)>0)
const old=w.fuel[1]
w.fuel[1]=0
assert.equal(room(w,doe,counts,10),0)
w.fuel[1]=old
const wolf={k:3}
assert.ok(room(w,wolf,counts,5)>0)
counts[0]=1
assert.equal(room(w,wolf,counts,5),0)
assert.equal(exposed(w,{k:0,physical:.12},.3,9),false)
assert.equal(exposed(w,{k:0,physical:1},.3,9),true)
w.mat.deposit(0,'remains',1,'death')
w.water[1]=.6
w.mat.deposit(1,'remains',1,'death')
for(let i=0;i<120;i++){
 if(i===60)w.temp.fill(-6)
 for(let cell=0;cell<2;cell++)catchUp(w,cell,16,.5)
 assert.ok(Math.abs(w.mat.balance())<1e-9)
}
assert.ok(w.mass.uptake>0&&w.mass.decay>0&&w.algae[1]>0)
assert.equal(w.remains[0]+w.remains[1],0)
console.log('OK: mating, kin, food, refuge, decomposition, aquatic uptake, cold stock')
