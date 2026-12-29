import {resumeNext,nextPose} from './engine/continuity.js'
import {fieldSign} from "./signs.js"
import {catchUp,settle} from "./catchup.js"
import {initLayers} from "./engine/offline/numeric.js"
import {valley} from "./engine/valley.js"
import {view,travelFraction} from "./engine/view.js"
import {memoryStore} from "./engine/pages.js"
import {writer} from "./writer.js"
import {snapshot,consumeJournal, offlineWindow} from "./engine/save.js"
import {accrue, stepUs, stepsPerDay, seasonDays} from "./engine/rhythm.js"
import {names} from "./engine/src/life.js"
import {species} from "./engine/src/lineage.js"
import {openJournal, checkpoint} from "./checkpoints.js"
import {plan} from "./route.js"
import {panel} from "./shell.js"
import "./tidal.css"

const player = ["deer","otter","eagle"]
const directions = {arrowup:[0,1],arrowdown:[0,-1],arrowleft:[-1,0],arrowright:[1,0],
  w:[0,1],s:[0,-1],a:[-1,0],d:[1,0]}
const clamp=(x,m,n)=>Math.max(m,Math.min(n,x))

export async function explore(root,flashes=true){
 document.body.classList.add("tidal")
 root.innerHTML=panel
 root.querySelector("main").inert = true
 const el=id=>document.getElementById(id), canvas=root.querySelector("canvas")
 const note=text=>el("note").textContent=text
 const seedText=new URLSearchParams(location.search).get("seed")??"6047"
 if(!/^\d{1,10}$/.test(seedText)||Number(seedText)>4294967295)throw Error("seed")
 const seed=Number(seedText)
 const width=Number(new URLSearchParams(location.search).get("size")??448)
 if(![80,336,384,448].includes(width)||width===80&&seed!==6047)throw Error("width")
 const alder=width===448&&seed===6047&&new URLSearchParams(location.search).get("density")==="55"
 const smooth=width===80||alder
 const key=seed+"-"+width+(alder?"-square448-alder-v1-55":"")
 el("seed").value=seedText

 // Older expeditions stay byte-for-byte intact. Never parse them as a valley.
 try {
   const raw=localStorage.getItem("emberwood:forest-edge:v1")
   if(raw!==null){
     el("backup").hidden=false
     el("backup").onclick=()=>{
       const link=document.createElement("a")
       link.download="forest-edge-v1.json"
       link.href=URL.createObjectURL(new Blob([raw],{type:"application/json"}))
       link.click()
       setTimeout(()=>URL.revokeObjectURL(link.href),30000)
     }
   }
 } catch { note("Earlier saves cannot be read on this device.") }
 let db, saved
 async function readJournal(){
   try{ db=await openJournal(); saved=await checkpoint(db,key) }
   catch{ db=null }
 }
 // Map data and storage are independent. Restore only once both are ready.
 await Promise.all([
   readJournal(),
   width===336||width===384?initLayers(import.meta.env.BASE_URL):undefined
 ])
 const s=await valley(seed,width,[],alder?55:0)
 s.eco.flowing=true
 const motion=matchMedia("(prefers-reduced-motion: reduce)")
 const {W,H,X,Y,animals,eco}=s
 let revision=0,residual=0,selected=0,paused=false,debt=0
 let cx=s.dx,cy=s.dy,zoom=innerWidth<600?23:36,mode=0
 if(saved!==undefined){
   const data=saved?.data
   if(!Number.isSafeInteger(saved?.revision)||saved.revision<1||!player[data?.ui?.sel]||
     !Number.isSafeInteger(data.t)||data.t<s.start||!Number.isSafeInteger(data.when)||
     !Number.isSafeInteger(data.ui.offlineResidual)||data.ui.offlineResidual<0||data.ui.offlineResidual>=10000||
     data.ui.free!==true||data.animals?.length!==3)throw Error("save")
   consumeJournal(s,saved.data)
   revision=saved.revision
   const ui=saved.data.ui
   selected=ui.sel; paused=ui.paused; debt=ui.debtUs
   if(typeof paused!=="boolean"||!Number.isSafeInteger(debt)||debt<0||
     !Number.isInteger(selected)||animals.some(a=>!Number.isInteger(a.i)||a.i<0||a.i>=s.N))throw Error("save")
   const pending=offlineWindow(saved.data)
   residual=pending.residual
   await catchUp(s,pending.steps,(i,n)=>note("Catching up · "+i+" / "+n))
   cx=X(animals[selected].i);cy=Y(animals[selected].i)
 }
 const renderer=await view(s,canvas)
 const pages=s.open(memoryStore())
 await pages.sync(false,true)
 const journal=el("journal")
 const heldKeys=new Set()
 let tool="",held="",follow=true,watch=null,cursor=0,dirty=true
 let locked=false,sequence=0,written=-1,queue=Promise.resolve(),previous=0,nextMove=0
 const press=(name,active)=>{
   const node=el(name),value=String(active)
   if(node.getAttribute("aria-pressed")!==value)node.setAttribute("aria-pressed",value)
 }
 const label=(id,value)=>{
   const node=el(id)
   if(node.textContent!==value)node.textContent=value
 }
 const status=text=>{note(text);el("result").textContent=text}
 const publish=alder?writer():(db,key,revision,s,ui)=>checkpoint(db,key,revision,snapshot(s,ui))
 function persist(){
   const write=async()=>{
     if(locked||!db){status(locked?"Another tab saved this valley. Reload before continuing.":"Storage unavailable. Progress is temporary.");return false}
     if(written===sequence)return true
     const version=sequence
     try{
       const next=await publish(db,key,revision,s,{sel:selected,free:true,paused,debtUs:debt,offlineResidual:residual,cx,cy})
       revision=next.revision;written=version
       return true
     }catch(e){
       if(e?.message==="stale"){locked=true;paused=true;refresh()}
       status(locked?"Another tab saved this valley. Reload before continuing.":"Save failed. Check device storage and retry.")
       return false
     }
   }
   queue=queue.then(write)
   return queue
 }
 function refresh(){
   dirty=true
   player.forEach((name,i)=>press(name,i===selected))
   label("pause",paused?"Resume":"Pause")
   label("auto",animals[selected].auto?"Take control":"Roam")
   for(const action of ["rain","fire","inspect"])press(action,action===tool)
   press("lens",mode===2);press("watch",!!watch)
   const day=Math.floor((s.t-s.start)/stepsPerDay)
   el("clock").textContent=["Spring","Summer","Autumn","Winter"][Math.floor(day/seasonDays)%4]+" · Day "+(day+1)+" · "+(s.t-s.start)
   const a=animals[selected]
   label("track",watch?"Tracking "+watch.name+" · "+Math.round(watch.animal.x)+", "+Math.round(watch.animal.y):
     player[selected].toUpperCase()+" · "+X(a.i)+", "+Y(a.i)+" · Energy "+Math.round(a.energy*100)+"%")
   const sign=fieldSign(s,watch?eco.id(watch.animal.x,watch.animal.y):a.i)
   label("sign",sign&&!tool?"Nearby · "+sign:"")
 }
 const click=(id,fn)=>el(id).onclick=()=>{if(!locked)fn()}
 function select(i){
   const a=animals[i]
   heldKeys.clear()
   if(i===selected&&i===1)a.diving=!a.diving
   if(i===selected&&i===2)a.alt=a.alt===5.8?1.6:5.8
   viewChanged=true;selected=i;follow=true;watch=null;held="";tool=""
   cx=X(a.i);cy=Y(a.i);sequence++;refresh()
   note([ "Walk through woods and shallow water.",a.diving?"Diving":"Swimming",a.alt>3?"Soaring":"Low flight"][i])
   presentCut()
 }
 player.forEach((name,i)=>click(name,()=>select(i)))
 click("pause",()=>{paused=!paused;heldKeys.clear();held="";sequence++;refresh()})
 click("auto",()=>{const a=animals[selected];a.auto=!a.auto;a.path=[];held="";sequence++;refresh()})
 click("lens",()=>{mode=mode?0:2;refresh();note(mode?"Water & sediment · Inspect a tile for depth.":"Valley view")})
 for(const action of ["rain","fire","inspect"])click(action,()=>{
   tool=action===tool?"":action;watch=null;refresh();note(tool?"Choose explored ground · "+tool:"Tap to travel")
 })
 click("watch",()=>{
   const life=[...eco.life,...eco.community.animals]
   if(!life.length)return note("No animals in view.")
   const a=life[cursor++ % life.length]
   watch={animal:a,name:(eco.life.includes(a)?names:species)[a.k]??"wildlife"}
   viewChanged=true;follow=false;held="";tool="";refresh();note("Tap an animal control to return.")
   presentCut()
 })
 click("options",()=>{
   held="";heldKeys.clear()
   el("ledger").textContent="Seed "+seed+" · "+(eco.life.length+eco.community.animals.length)+" wild animals · "+(s.t-s.start)+ " steps"
   el("result").textContent=db?"Save revision "+revision:"Storage unavailable"
   renderer.stop?.()
   journal.showModal()
 })
 el("close").onclick=()=>journal.close()
 el("save").onclick=async()=>{status("Saving…");if(await persist())status("Saved · revision "+revision)}
 click("open",async()=>{
   const input=el("seed")
   if(!input.reportValidity())return
   const url=new URL(location.href);url.searchParams.set("seed",String(input.valueAsNumber))
   if(width===80)url.searchParams.delete("size")
   if(input.valueAsNumber!==6047)url.searchParams.delete("density")
   if(await persist()||confirm("Leave without saving?"))location.assign(url)
 })
 el("home").onclick=async event=>{
   event.preventDefault()
   if(locked||await persist()||confirm("Leave without saving?"))location.assign(el("home").href)
 }
 function walk(now){
   const a=animals[selected]
   if(held){
     const [dx,dy]=directions[held],x=X(a.i)+dx,y=Y(a.i)+dy
     if(x<0||x>=W||y<0||y>=H)return
     a.path=[];a.auto=false
     if(!s.move(selected,x+y*W))note("Deep water or steep rock. Try another route.")
   }else if(a.path.length){
     if(!s.move(selected,a.path.shift()))a.path=[]
   }else return
   moveSample=!!held
   sequence++;nextMove=now+210;refresh()
 }
 document.addEventListener("keydown",e=>{
   if(!running||locked||journal.open||e.altKey||e.ctrlKey||e.metaKey)return
   const key=e.key.toLowerCase()
   if(Object.hasOwn(directions,key)){
     e.preventDefault()
     if(!paused&&!e.repeat){watch=null;heldKeys.add(key);held=key;follow=true;walk(performance.now())}
   }else if(/^[123]$/.test(key)&&!e.repeat)select(Number(key)-1)
   else if(key==="escape"){tool="";held="";watch=null;follow=true;refresh()}
 })
 document.addEventListener("keyup",e=>{const key=e.key.toLowerCase();heldKeys.delete(key);if(held===key)held=[...heldKeys].at(-1)??""})
 window.addEventListener("blur",()=>{heldKeys.clear();held=""})
 const scale=k=>{zoom=clamp(zoom*k,10,68);dirty=true}
 click("zoomIn",()=>scale(.8));click("zoomOut",()=>scale(1.25))
 canvas.onwheel=e=>{e.preventDefault();scale(e.deltaY>0?1.1:.9)}
 let drag
 canvas.onpointerdown=e=>{
   if(!e.isPrimary||locked)return
   canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,cx,cy}
 }
 canvas.onpointermove=e=>{
   if(!drag||!e.isPrimary)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)<5&&!drag.moved)return
   drag.moved=true;watch=null;follow=false
   cx=clamp(drag.cx-dx*zoom/innerWidth,0,W-1);cy=clamp(drag.cy+dy*zoom/innerWidth,0,H-1);dirty=true
 }
 canvas.onpointercancel=()=>{drag=null}
 canvas.onpointerup=e=>{
   if(!drag||!e.isPrimary)return
   const moved=drag.moved;drag=null
   if(moved||locked)return
   const i=renderer.pick(e.clientX/innerWidth,e.clientY/innerHeight)
   if(i<0)return
   if(tool==="inspect"){
     const relic=eco.sites.find(site=>site.run.includes(i))
     const sign=s.seen[i]?fieldSign(s,i):""
     const trace=relic?(relic.repaired?" · Repaired channel":" · Worn masonry"):""
     note(s.seen[i]?"Depth "+s.B.depth(i).toFixed(3)+" · Grass "+s.grass[i].toFixed(2)+" · Nutrients "+eco.nutrient[i].toFixed(3)+trace+(sign?" · Nearby: "+sign:""):"Unexplored")
     return
   }
   if(paused)return note("Resume to act.")
   if(tool){
     if(tool==="rain"&&s.air<=0)return note("Wait for moisture to return before making rain.")
     const applied=s.apply(i,tool==="fire"?1:2)
     note(applied?(tool==="fire"?"Fire started.":"Rain released."):"Choose suitable explored ground.")
   }else{
     watch=null;follow=true
     const a=animals[selected];a.auto=false;a.path=plan(s,selected,i)
     note(a.path.length?"Trail · "+a.path.length+" steps":"No further path.")
   }
   sequence++;refresh()
 }
 motion.addEventListener("change",()=>{dirty=true})
 const resize=()=>{renderer.resize(innerWidth,innerHeight);dirty=true}
 window.addEventListener("resize",resize);resize()
 let running=!renderer.first
 const save=()=>{if(running&&sequence!==written&&!locked&&db)void persist()}
 document.addEventListener("visibilitychange",()=>{held="";previous=0;if(document.hidden){renderer.stop?.();save()}})
 window.addEventListener("pagehide",save)
 const timer=setInterval(save,20000)
 const interval=stepUs/1000
 let lastDraw=0,moveSample=false,priorMove=false,viewChanged=false,firstInterval=false
 // Finish HUD layout before preparing the next geometry batch. Only one
 // simulation callback is outstanding, so simulation steps cannot overlap.
 const channel=renderer.first?new MessageChannel():null
 let pendingPose=null
 let queued
 renderer.failure?.then(()=>{
   running=false
   locked=true
   clearInterval(timer)
   channel.port1.close()
   channel.port2.close()
   const retry=document.createElement("a")
   const url=new URL(location.href)
   url.searchParams.delete("lab")
   url.searchParams.delete("probe")
   retry.href=url.href
   retry.textContent="Reopen with standard graphics"
   root.replaceChildren("Graphics stopped. Unsaved changes may be lost. ",retry)
 })
 if(channel)channel.port1.onmessage=()=>{
   if(!running)return
   const sample=queued
   queued=null
   if(sample){
     if(!dirty&&!paused&&!locked&&!journal.open&&!document.hidden)renderer.draw(sample)
     else dirty=true
   }
   requestAnimationFrame(frame)
 }
 function frame(now){
   if(locked&&!running)return
   let tickSample=false,sharePose=false
   const us=previous?Math.round((now-previous)*1000):0;previous=now
   if(!document.hidden&&!paused&&!journal.open&&!locked){
     if(now>=nextMove){
       // Keep input and HUD immediate. Between ticks, only a repeated
       // held key can share the next pose. Never discard another redraw.
       const share=held&&!dirty&&alder&&channel&&follow&&!watch&&!motion.matches&&now-lastDraw<interval
       walk(now)
       sharePose=!!(share&&moveSample)
     }
     let steps=0
     debt=accrue(debt,us,1,()=>{steps++},3)
     if(steps){sharePose=false;tickSample=!dirty;sequence+=settle(s,steps);refresh()}
   }
   if(dirty){
     pendingPose=null
     if(submit(now,tickSample,sharePose,debt))return
   }else if(smooth&&!paused&&!locked&&!document.hidden&&!journal.open&&!motion.matches&&now-lastDraw<interval){
     if(pendingPose&&now-lastDraw>=12){
       // A disjoint cut has already shown the destination. Sample its
       // animation once at the actual sub-tick time, without ticking again.
       const pose=pendingPose
       pendingPose=null
       if(debt<stepUs*.95)renderer.draw({...pose,preview:true,t:4*(s.t+debt/stepUs),
         cut:132-debt/1000,stampTime:performance.timeOrigin+now})
     }else renderer.present((now-lastDraw)/interval)
   }
   if(running)requestAnimationFrame(frame)
 }
 // The current committed world is ready. Do not wait for the next simulation
 // callback, advance the clock in an input handler, or start a second RAF loop.
 function presentCut(){
   if(!alder||!channel||!running||paused||locked||document.hidden||journal.open||motion.matches)return
   const now=performance.now()
   // The outstanding message still owns the next RAF, but its camera is stale.
   queued=null
   const elapsed=previous?Math.max(0,Math.round((now-previous)*1000)):0
   submit(now,false,false,debt+elapsed)
 }
 function submit(now,tickSample,sharePose,renderDebt){
     // Repeated movement and the simulation tick can arrive less than
     // 60 ms apart. Keep interpolation on either side of a movement
     // sample without changing input cadence or the simulation clock.
     const gap=now-lastDraw
     const moving=smooth&&!!channel&&follow&&!watch&&(moveSample||priorMove&&tickSample)
     priorMove=moveSample
     moveSample=false
     const resume=firstInterval&&tickSample&&!viewChanged
     const cut=!!channel&&alder&&viewChanged
     // A delayed sample snaps to the current pose. Its following tick may
     // land inside 60 ms and still carries genuine animation history.
     firstInterval=alder&&resumeNext(cut,channel,tickSample,gap,lastDraw)
     viewChanged=false
     const animate=lastDraw>0&&(gap>=60||moving||resume||cut)&&gap<=145&&!paused&&!locked&&!motion.matches&&!journal.open&&!document.hidden
     dirty=false
     if(watch&&!eco.life.includes(watch.animal)&&!eco.community.animals.includes(watch.animal))watch=null
     if(watch){cx=watch.animal.x;cy=watch.animal.y}
     // Follow the rendered pose. The simulation and page tracking use a.i.
     if(follow){
       const a=animals[selected]
       const phase=Math.min(1,renderDebt/stepUs)
       const f=!smooth||motion.matches?1:travelFraction(a,s.t+phase)
       cx=X(a.prev)*(1-f)+X(a.i)*f
       cy=Y(a.prev)*(1-f)+Y(a.i)*f
     }
     pages.sync().catch(()=>note("Terrain cache unavailable"))
     s.phase=Math.min(1,renderDebt/stepUs)
     // Preserve the camera used by saves and page tracking on every
     // input. Only coalesce the intermediate worker geometry batch.
     if(sharePose)return false
     lastDraw=now
     const sample={cut:cut&&animate?132-s.phase*100:0,animate,stampTime:performance.timeOrigin+now,smooth,reduced:motion.matches,flashes,cx,cy,zoom,aspect:innerWidth/innerHeight,t:4*(s.t+s.phase),sel:selected,mode,show:!!watch,focus:watch?.animal??null}
     if(channel&&animate&&!cut&&gap>=60){queued=sample;channel.port2.postMessage(0);return true}
     const missing=renderer.draw(sample)
     pendingPose=nextPose(missing,sample)
     return false
 }
 refresh();frame(performance.now())
 if(renderer.first){
   if(!await renderer.first||locked)return
   running=true
   previous=0
   requestAnimationFrame(frame)
 }
 canvas.dataset.ready="true"
 root.querySelector("main").inert=false
 note(db?(revision?"Valley restored.":"Tap to travel · Drag to look around"):"Storage unavailable. Progress is temporary.")
}
