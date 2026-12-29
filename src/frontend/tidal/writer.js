import {capture,snapshot} from './engine/save.js'
import {checkpoint} from './checkpoints.js'

// The caller serializes saves. Destroy the isolated writer after its
// transaction finishes so no staging pool lives between checkpoints.
export function writer(){
 let disabled=false
 return (db,key,revision,s,ui)=>{
  if(disabled)return checkpoint(db,key,revision,snapshot(s,ui))
  let worker
  try{
   worker=new Worker(new URL('./journal.worker.js',import.meta.url),{type:'module'})
  }catch(error){
   disabled=true
   console.warn('Synchronous journal fallback',error)
   return checkpoint(db,key,revision,snapshot(s,ui))
  }
  const buffers=[]
  function own(a,packed){
   const result=packed?a:a.slice()
   buffers.push(result.buffer)
   return result
  }
  return new Promise((resolve,reject)=>{
   const fail=()=>{disabled=true;reject(Error('Journal worker failed'))}
   worker.onerror=worker.onmessageerror=fail
   worker.onmessage=({data})=>{
    if(data.error)reject(Error(data.error))
    else resolve({revision:data.revision})
   }
   const data=capture(s,ui,Date.now(),own)
   worker.postMessage({key,revision,data,buffers},[...buffers,data.index.buffer])
  }).finally(()=>worker.terminate())
 }
}