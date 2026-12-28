import assert from 'node:assert/strict'
import {groundLayer} from '../src/frontend/tidal/engine/groundLayer.js'
import {weld} from '../src/frontend/tidal/engine/weld.js'
import {poses} from '../src/frontend/tidal/engine/poses.js'

// On a hit, both planes must be restored before the dynamic pass.
const layer=groundLayer(),matrix=new Float32Array(32),cs=new Float32Array(6)
matrix[0]=1.002
const boxes={count:2,instanceMatrix:{array:matrix},instanceColor:{array:cs},
 userData:{terrain:{ground:[1,0]}}}
const projection=[1,0,0],rgb=new Uint32Array(2),z=new Float32Array(2)
let misses=0
function paint(o,pass){
 if(pass===1){
  misses++;rgb[0]=21;z[0]=.5
 }else{
  assert.equal(rgb[0],21);assert.equal(z[0],.5)
  rgb[0]=88;z[0]=.25
 }
}
const step=()=>layer.prepare(boxes,projection,rgb,z,paint)
step();step();assert.equal(misses,1)
cs[5]=1;step();assert.equal(misses,2)
matrix[29]=4;step();assert.equal(misses,3)
matrix[5]=2;step();assert.equal(misses,4)
projection[1]=.1;step();assert.equal(misses,5)
boxes.userData.terrain.ground[0]=2;step();assert.equal(misses,6)
step();assert.equal(misses,6)

// A shared position is safe only for a rigid joint with identical binding.
const geom={},attr={count:5,getX:()=>2,getY:()=>3,getZ:()=>4}
const skin={version:0,getX:k=>k===2?1:0}
const weights={getX:k=>k>=3?.6:1}
const a=weld(geom,attr,skin,weights)
assert.deepEqual([...a.faces],[0,0,6,9,12])
skin.version++
assert.notEqual(weld(geom,attr,skin,weights),a)

let t=0
const sample=poses().track({}, {setTime(value){t=value}},8,0)
assert.throws(()=>sample(.25,()=>{assert.equal(t,9*.019);throw Error('interrupt')}),/interrupt/)
assert.equal(t,8*.019)
console.log('OK terrain invalidation, colour/depth restoration, rigid weld and interruptible poses')
