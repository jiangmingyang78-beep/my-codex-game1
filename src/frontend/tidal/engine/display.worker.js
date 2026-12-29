import {pipeline} from './sceneRaster.js'
let gl,canvas,gpu,frame=0,deadline=0,start=0,stats=false,until=0,seq=0
let fresh=false,next=null,finished=false
const pending=[]
function done(){
 while(pending.length){
  const [sync,id]=pending[0]
  const status=gl.clientWaitSync(sync,0,0)
  if(status===gl.TIMEOUT_EXPIRED)break
  if(status===gl.WAIT_FAILED)throw Error('GPU fence failed')
  gl.deleteSync(sync);pending.shift()
  postMessage({complete:id,at:performance.timeOrigin+performance.now()})
 }
}
function paint(alpha){
 if(stats)done()
 gpu.draw(alpha)
 if(stats){
  const id=++seq
  pending.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),id])
 }
 // Explicitly submit new geometry and terminal frames. Intermediate
 // interpolation draws share the submitted resources and use normal presentation.
 if(fresh||alpha===1)gl.flush()
 fresh=false
 if(stats)postMessage({frame:seq,alpha,at:performance.timeOrigin+performance.now()})
}
// Keep the current GPU buffer drawable until the next sample is due.
// The main thread owns simulation time. Never redraw a completed pose to pad FPS.
function recycle({array,indices,positions}){postMessage({array,indices,positions},[array.buffer,indices.buffer,positions.buffer])}
function activate(){
 const {w,h,stamp,buffer}=next
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 gpu.use(buffer)
 fresh=true
 next=null
 start=stamp-performance.timeOrigin+32
 deadline=start+100;finished=false
}
function tick(now){
 frame=0
 if(now<until){frame=requestAnimationFrame(tick);return}
 if(next&&now>=next.stamp-performance.timeOrigin+32)activate()
 if(finished||now<start){frame=requestAnimationFrame(tick);return}
 const f=Math.max(0,Math.min(1,(now-start)/(deadline-start)))
 paint(f);finished=f===1
 // Align to whole refreshes at 50–120 Hz or a divisor above 120 Hz.
 until=now+8.15
 if(f<1||next)frame=requestAnimationFrame(tick)
}
onmessage=({data})=>{
 if(data.canvas){
  canvas=data.canvas;stats=data.stats
  gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false})
  if(!gl)throw Error('No worker WebGL2')
  canvas.addEventListener('webglcontextlost',()=>postMessage({lost:true}))
  gpu=pipeline(gl)
  postMessage({backend:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)})
  return
 }
 if(data.stop){
  if(frame)cancelAnimationFrame(frame)
  if(next)activate()
  if(frame)paint(1)
  frame=0;return
 }
 // Stage into the other VAO as soon as geometry arrives. The current
 // interval remains drawable until the next timestamp is due.
 const buffer=gpu.stage(data.array,data.count,data)
 if(stats)postMessage({bytes:buffer.bytes,fullBytes:(data.count+data.nf/4)*80,compactBytes:data.count*80+data.nf*4+32768*Math.ceil(data.nv/8192)})
 recycle(data)
 next={w:data.w,h:data.h,stamp:data.stamp,buffer}
 if(!data.animate){
  if(frame)cancelAnimationFrame(frame)
  activate()
  frame=0;deadline=0;paint(1);postMessage({ready:true});return
 }
 if(data.cut){
  // Present only the destination camera, immediately. Ease the surviving
  // models through the remainder of this tick, including the staging lead.
  if(frame)cancelAnimationFrame(frame)
  activate()
  deadline=data.stamp-performance.timeOrigin+data.cut
  start=performance.now()
  until=start+8.15
  finished=deadline<=start
  paint(finished?1:0)
  frame=finished?0:requestAnimationFrame(tick)
  return
 }
 if(!frame){
  // No running interval to finish after idle or a discontinuity.
  activate()
  // After a cut there is no earlier pose left to present.
  // Start on the first refresh and return to normal staging next tick.
  if(data.small){start-=32}
  frame=requestAnimationFrame(tick)
 }
}
