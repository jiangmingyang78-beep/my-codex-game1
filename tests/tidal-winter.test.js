import assert from 'node:assert/strict'
import {stationary} from '../src/frontend/tidal/engine/src/stationary.js'
import {materials} from '../src/frontend/tidal/engine/materials.js'
import {install} from '../src/frontend/tidal/engine/biomass.js'
import {catchUp} from '../src/frontend/tidal/engine/src/world.js'
import {found,population} from '../src/frontend/tidal/engine/src/population.js'
import {opportunity} from '../src/frontend/tidal/engine/src/pressure.js'
import {DAY,related} from '../src/frontend/tidal/engine/src/cycle.js'
function create(){
 const w={L:1,seed:77,t:1,id:()=>0,around:()=>[],events:{},life:[{k:1,x:0,y:0,z:0,dive:true,thirst:0,hunger:.9,rest:0}]}
 for(const k of 'grass algae tree nutrient dust fruit aquaticFood remains soil water temp ash salt bloom smell mud print rock fire heat snow h'.split(' '))w[k]=new Float64Array(1)
 w.water[0]=.5;w.temp[0]=3;w.algae[0]=.83
 materials(w);install(w,w);found(w)
 w.life[0].energy=.43
 return w
}
const w=create()
const initial=w.life[0].energy
population(w)
assert.ok(w.life[0].energy<initial)
for(let j=0;j<300;j++)catchUp(w,0,16,0)
assert.ok(w.aquaticFood[0]>.08)
const old=w.aquaticFood[0]
population(w)
assert.ok(w.life[0].energy>initial)
assert.ok(Math.abs(w.aquaticFood[0]-old+.08)<1e-9)
assert.ok(Math.abs(w.mat.balance())<1e-9)
assert.equal(w.uid,1)
const d=create();d.aquaticFood[0]=.15;d.life[0].dive=false
population(d);assert.equal(d.aquaticFood[0],.15)
assert.equal(opportunity(5,7,'冬'),true)
assert.equal(opportunity(5,8,'冬'),false)
assert.ok(related({uid:1,mother:7},{uid:2,mother:7}))
const a=create()
assert.equal(stationary(a,140),4)
assert.equal(a.t,4)
a.t=5;a.fire[0]=1
assert.equal(stationary(a,140),1)
const b=create()
b.t=DAY-3
assert.equal(stationary(b,DAY-1),1)
console.log('OK winter transfer, feeding, kin, clock boundary and hazard fallback')
