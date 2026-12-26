import assert from 'node:assert/strict'
import {DAY} from '../src/frontend/tidal/engine/src/cycle.js'
import {origin,recover} from '../src/frontend/tidal/engine/recovery.js'
import {fieldSign} from '../src/frontend/tidal/signs.js'
import {materials} from '../src/frontend/tidal/engine/materials.js'

const X=i=>i,Y=()=>0
const w={X,Y,L:2,seed:1,uid:1,t:0,id:X,around:i=>[1-i],map:{sea:[0,0]},
 life:[{uid:1,k:1,sex:1}],community:{animals:[],history:[]},log:[],env:{depth:i=>w.water[i]/3.9}}
for(const key of 'grass algae tree nutrient dust fruit aquaticFood remains soil water temp ash salt bloom smell mud print rock fire heat snow h lava'.split(' '))w[key]=new Float64Array(2)
materials(w)
w.recovery=origin(w)
w.water.fill(.5)
w.aquaticFood.fill(.17)
recover(w)
w.life=[]
w.t=DAY
recover(w)
assert.equal(w.life.length,0)
w.t+=DAY-DAY/8
recover(w)
assert.equal(w.life.length,0)
w.t+=DAY/8
for(const [key,value] of [['fire',1],['water',0],['aquaticFood',.01],['rock',1]]){
 const previous=w[key][1]
 w[key][1]=value
 recover(w)
 assert.equal(w.life.length,0)
 w[key][1]=previous
}
const copy=structuredClone(w.recovery)
recover(w)
assert.equal(w.life.length,1)
assert.deepEqual(w.recovery.log,[[w.t,1,w.recovery.log[0][2],1]])
const log=w.recovery.log
w.life=[];w.uid=1;w.recovery=copy
recover(w)
assert.deepEqual(w.recovery.log,log)
w.t+=DAY*2
recover(w)
assert.equal(w.life.length,1)
const s={X,Y,eco:w,seen:[1,1]}
assert.equal(fieldSign(s,0),'')
w.recovery.log.push([w.t,1,0,1])
assert.match(fieldSign(s,0),/otter moved in/)
w.log.push([w.t,'birth',0,3,4,0,0])
assert.match(fieldSign(s,0),/born/)
w.log.push([w.t,'catch',1,1,6,0,0])
assert.match(fieldSign(s,0),/caught/)
s.seen[0]=0
assert.equal(fieldSign(s,0),'')
s.seen[0]=1
assert.equal(fieldSign(s,9),'')
w.t++
w.community.history.push([w.t,'hatch',4,5,null,9])
assert.match(fieldSign(s,0),/caught/)
s.seen[1]=0
w.community.history.push([w.t,'hatch',4,5,null,9,1,0])
assert.match(fieldSign(s,0),/caught/)
s.seen[1]=1
assert.match(fieldSign(s,0),/mallard.*hatched/)
w.t+=DAY
w.water[0]=0;w.grass[0]=1;w.fuel[0]=.199
w.mat.step(0,1,1,1,1)
assert.match(fieldSign(s,0),/grass grew back/)
w.fire[0]=1
assert.equal(fieldSign(s,0),'')
console.log('OK local signs and delayed solitary migration')
