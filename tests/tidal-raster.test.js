import assert from 'node:assert/strict'
import {software} from '../src/frontend/tidal/engine/cpu.js'

// The back cliff reaches below the fog in front of it. Keep every exposed
// pixel, including the lower strip. Compare to an unclipped pair of boxes.
const identity={elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}
const camera={projectionMatrix:{elements:[
 .9,0,0,0, 0,.2,-.06,0, 0,-.09,-.13,0, 0,.2,0,1
]},matrixWorldInverse:identity}
function draw(fogBase,clip){
 let pixels
 const surface={getContext:()=>({
   createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   putImageData:image=>{pixels=new Uint32Array(image.data.buffer)}
 })}
 const renderer=software(surface)
 renderer.setSize(128,180)
 const matrix=new Float32Array(32)
 function column(offset,z,base,top){
   matrix[offset]=matrix[offset+10]=1.002
   matrix[offset+5]=top-base
   matrix[offset+13]=(base+top)/2
   matrix[offset+14]=z
   matrix[offset+15]=1
 }
 column(0,0,fogBase,2)
 column(16,-1,-5,0)
 const terrain={columns:[1,2],ground:[1,2],W:1}
 const mesh={isInstancedMesh:true,count:2,userData:clip?{terrain}:{},
   instanceMatrix:{array:matrix},instanceColor:{array:[.5,.8,1,.7,.3,.1]}}
 renderer.render({updateMatrixWorld(){},traverseVisible:fn=>fn(mesh)},camera)
 return pixels
}
const lower=draw(-5,false),raised=draw(-4,false)
assert.notDeepEqual(raised,lower)
assert.deepEqual(draw(-5,true),lower)
assert.deepEqual(draw(-4,true),raised)
console.log('OK projected cliff and raised fog match the unculled reference')

// Compare a warm scanline cache to fresh frames, including a recolour,
// a camera shift, a change of height, and a resize.
{
 let data
 const canvas={getContext:()=>({
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>{data=new Uint32Array(image.data.buffer).slice()}
 })}
 const warm=software(canvas)
 const matrix=new Float32Array(32)
 const mesh={isInstancedMesh:true,count:2,
  userData:{terrain:{columns:[1],ground:[1,0],W:1,capped:true}},
  instanceMatrix:{array:matrix},instanceColor:{array:[.7,.3,.1,.2,.8,.3]}}
 const scene={updateMatrixWorld(){},traverseVisible:fn=>fn(mesh)}
 let previous
 for(const k of [0,1,2,3,4]){
  const width=k===4?231:191
  if(!k||k===4)warm.setSize(width,160)
  const top=k>=3?.4:0
  matrix[0]=matrix[10]=1.002
  matrix[5]=top+5;matrix[13]=(top-5)/2
  matrix[16]=matrix[26]=1.004
  matrix[21]=.158;matrix[29]=top-.071
  mesh.instanceColor.array[3]=k?.9:.2
  // Use the game's orthographic basis. The signs of the depth axis
  // determine which two walls of the turf are visible.
  const c=Math.cos(.24),s=Math.sin(.24),u=Math.sin(.97),v=Math.cos(.97)
  const lens={projectionMatrix:{elements:[
   .8*c,.8*u*s,.1*v*s,0, 0,.8*v,-.1*u,0, .8*s,-.8*u*c,-.1*v*c,0,
   k>=2?.1:0,.2,0,1
  ]},matrixWorldInverse:identity}
  warm.render(scene,lens)
  const expected=data
  if(previous)assert.notDeepEqual(previous,expected)
  previous=expected
  const fresh=software(canvas)
  fresh.setSize(width,160)
  mesh.userData.terrain.capped=false
  fresh.render(scene,lens)
  assert.deepEqual(data,expected)
  mesh.userData.terrain.capped=true
 }
}
console.log('OK cached terrain matches complete redraw after colour, projection, height and size changes')
