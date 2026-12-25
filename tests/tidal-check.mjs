import assert from 'node:assert/strict'
import fs from 'node:fs'
import {preload} from '../src/frontend/tidal/engine/resources.js'
import {valley} from '../src/frontend/tidal/engine/valley.js'
import {initLayers} from '../src/frontend/tidal/engine/offline/numeric.js'
import {view} from '../src/frontend/tidal/engine/view.js'
import {snapshot,restore,offlineWindow} from '../src/frontend/tidal/engine/save.js'
import {memoryStore} from '../src/frontend/tidal/engine/pages.js'

const load = globalThis.fetch
try {
 globalThis.fetch=async path=>new Response(fs.readFileSync(new URL('../src/frontend/public/'+path,import.meta.url)))
 await preload('')
 await initLayers('')
} finally {globalThis.fetch=load}
const reference = process.env.TIDAL_SOURCE
const old = reference ? await import(reference+'/valley.js') : {valley}
const ui={free:true,paused:false,offlineResidual:0}
let frames=0
const surface={getContext:()=>({createImageData:(x,y)=>({data:new Uint8ClampedArray(x*y*4)}),putImageData(){frames++}})}
for (const [seed,width] of [[6047,80],[6047,448],[32191,336],[13257,384]]){
 const a=await old.valley(seed,width),b=await valley(seed,width)
 const pages=b.open(memoryStore())
 await pages.sync(false,true)
 const renderer=await view(b,surface)
 renderer.resize(250,161)
 let peak=0
 for (let j=0;j<90;j++){
   if(j===24)for(const s of [a,b])assert(s.apply(s.animals[0].i,2))
   if(j%23===0)renderer.draw({cx:b.dx+j/2,cy:b.dy,zoom:21+j/2,show:true,mode:2})
   a.tick();b.tick()
   for(const d of [...b.delta(),b.eco.mat.balance()]){
     assert(Math.abs(d)<1e-5)
     peak=Math.max(peak,Math.abs(d))
   }
 }
 assert.deepStrictEqual(snapshot(a,ui,0),snapshot(b,ui,0))
 const snap=snapshot(b,ui,0)
 const {steps,residual}=offlineWindow(snap,190123)
 assert.equal(steps,19)
 assert.equal(residual,123)
 assert.equal(offlineWindow({...snap,ui:{...ui,paused:true}},190123).steps,0)
 assert.equal(offlineWindow(snap,1e9).steps,1200)
 const c=await valley(seed,width)
 restore(c,snap)
 for(let i=0;i<steps;i++){a.tick();c.tick()}
 assert.deepStrictEqual(snapshot(a,ui,0),snapshot(c,ui,0))
 console.log({seed,width,frames,peak,steps})
}
assert.equal(frames,16)
