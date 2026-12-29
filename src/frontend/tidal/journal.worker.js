import {openJournal,checkpoint} from './checkpoints.js'
self.onmessage=async({data:{key,revision,data}})=>{
 let db
 try{
  db=await openJournal()
  const result=await checkpoint(db,key,revision,data)
  self.postMessage({revision:result.revision})
 }catch(error){
  self.postMessage({error:error.message||'Journal failed'})
 }finally{db?.close()}
}