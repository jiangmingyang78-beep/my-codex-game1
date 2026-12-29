import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {preload} from '../src/frontend/tidal/engine/resources.js'
import {valley} from '../src/frontend/tidal/engine/valley.js'
import {initLayers} from '../src/frontend/tidal/engine/offline/numeric.js'
import {view} from '../src/frontend/tidal/engine/view.js'
import {catchUp,settle} from '../src/frontend/tidal/catchup.js'
import {snapshot,restore,consumeJournal,offlineWindow} from '../src/frontend/tidal/engine/save.js'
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
let frames=0,pixels
const surface={getContext:()=>({createImageData:(x,y)=>({data:new Uint8ClampedArray(x*y*4)}),putImageData(image){pixels=image.data.slice();frames++}})}
for (const [seed,width] of [[6047,80],[6047,448],[32191,336],[13257,384]]){
 const a=await old.valley(seed,width),b=await valley(seed,width)
 const pages=b.open(memoryStore())
 await pages.sync(false,true)
 const renderer=await view(b,surface)
 renderer.resize(250,161)
 if(width===80){
   const {flash,bolt}=b.eco
   b.eco.bolt=b.animals[0].i
   const draw=options=>{
     renderer.draw({cx:b.X(b.eco.bolt),cy:b.Y(b.eco.bolt),zoom:16,show:true,...options})
     return pixels
   }
   b.eco.flash=0
   const normal=draw({})
   b.eco.flash=2
   assert.notDeepEqual(draw({}),normal)
   assert.deepEqual(draw({flashes:false}),normal)
   assert.deepEqual(draw({reduced:true,t:100}),draw({reduced:true,t:200,flashes:false}))
   Object.assign(b.eco,{flash,bolt})
 }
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
 if(width===448)assert.equal(b.H,324)
 delete snap.height // Mainline v12 records predate the height field.
 const {steps,residual}=offlineWindow(snap,190123)
 assert.equal(steps,19)
 assert.equal(residual,123)
 assert.equal(offlineWindow({...snap,ui:{...ui,paused:true}},190123).steps,0)
 assert.equal(offlineWindow(snap,1e9).steps,1200)
 const c=await valley(seed,width)
 restore(c,snap)
 for(let i=0;i<steps;i++){a.tick();c.tick()}
 assert.deepStrictEqual(snapshot(a,ui,0),snapshot(c,ui,0))
 if(width===80){
   const legacy=snapshot(c,ui,0)
   delete legacy.ecology.recovery
   delete legacy.ecology.mass.carry
   const native=c.eco.recovery.native.slice()
   const d=await valley(seed,width)
   consumeJournal(d,legacy)
   assert.equal(legacy.ecology,null)
   assert.deepEqual(d.eco.recovery.native,native)
   const saved=snapshot(d,ui,0)
   restore(c,saved)
   let elapsed=0,clock=0
   await catchUp(c,49,i=>elapsed=i,()=>clock++,async()=>{})
   assert.equal(elapsed,49)
   assert.equal(settle(d,49),49)
   assert.deepEqual(snapshot(c,ui,0),snapshot(d,ui,0))
   assert.ok(saved.ecology)
 }
 console.log({seed,width,frames,peak,steps})
}
assert.equal(frames,21)

// Compare to the delivered Alder 448 founders, including their order.
const alder=await valley(6047,448,[],55)
assert.equal(alder.H,448)
const w=alder.eco
const positions=[...w.life.map(a=>[a.k,a.x,a.y]),...w.community.animals.map(a=>[a.k+7,a.x,a.y])]
assert.equal(positions.length,153)
assert.equal(new Set(positions.map(p=>p[0])).size,19)
const sha=data=>createHash('sha256').update(data).digest('hex')
assert.equal(sha(Buffer.from(alder.bed.buffer)),'86445c6ee0962e4a5d18ae80418b20c4bd1d13fc26beea01a1d4554e2aa0b83d')
assert.equal(sha(JSON.stringify(positions)),'51d631f0db78ae5b925bde7e54a3a7b04ceeac25b878697858de78de54be7429')
for(let i=0;i<200;i++)alder.tick()
const copy=await valley(6047,448,[],55)
const record=snapshot(alder,ui,0)
assert.throws(()=>restore(copy,{...record,height:324}))
assert.throws(()=>restore(copy,{...record,height:undefined}))
consumeJournal(copy,record)
for(let i=0;i<30;i++){alder.tick();copy.tick()}
assert.deepEqual(snapshot(alder,ui,0),snapshot(copy,ui,0))
console.log('Alder 448 founders, terrain and replay OK')
