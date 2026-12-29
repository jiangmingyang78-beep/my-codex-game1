// Worker is an opt-in laboratory surface. CPU is still the normal entry.
export function screen(cv,stats,small=false){
 if(!cv.transferControlToOffscreen||!globalThis.Worker||!globalThis.OffscreenCanvas)return null
 const test=new OffscreenCanvas(1,1).getContext('webgl2')
 if(!test)return null
 const driver=test.getParameter(test.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??test.RENDERER)
 test.getExtension('WEBGL_lose_context')?.loseContext()
 if(/SwiftShader|llvmpipe/i.test(driver))return null
 const worker=new Worker(new URL('./display.worker.js',import.meta.url),{type:'module'})
 const canvas=cv.transferControlToOffscreen()
 const pool=[]
 let ready,signal,failed=false
 const first=new Promise(resolve=>{ready=resolve})
 const failure=new Promise(resolve=>{signal=resolve})
 const timeout=setTimeout(fail,15000)
 function fail(){
  if(failed)return
  failed=true
  clearTimeout(timeout)
  worker.terminate()
  ready(false)
  signal()
 }
 worker.onerror=fail
 worker.onmessageerror=fail
 worker.onmessage=({data})=>{
  if(data.lost){fail();return}
  if(data.array)pool.push(data)
  if(data.ready){clearTimeout(timeout);ready(true)}
  if(stats&&!data.array)cv.dispatchEvent(new CustomEvent('sceneprobe',{detail:data}))
 }
 worker.postMessage({canvas,stats},[canvas])
 return {first,failure,stop(){if(!failed)worker.postMessage({stop:true})},send(array,count,w,h,animate,stamp,model){
  if(failed)return
  worker.postMessage({array,count,w,h,animate,stamp,small,...model},[array.buffer,model.indices.buffer,model.positions.buffer])
  return pool.pop()
 }}
}
