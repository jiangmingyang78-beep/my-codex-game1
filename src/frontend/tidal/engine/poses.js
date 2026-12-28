import {Quaternion} from 'three'

// Render additional poses from the GLB clip. The real wildlife mixer owns
// blending, age and posture. Never advance it from a presentation callback.
export function poses(){
 let model,action,tracks=[],lastTime,rate=0
 const next=new Quaternion()
 function track(root,mixer,time,index,rig){
  if(mixer){
   model=null
   const scale=index===2?.009:.019
   return (delta,paint)=>{
    mixer.setTime((time+4*delta)*scale)
    try{paint()}finally{mixer.setTime(time*scale)}
   }
  }
  const current=rig.action??rig.act
  if(!current)return null
  const clip=current.getClip()
  if(root!==model||action!==current){
   model=root;action=current;tracks=[];rate=0
   for(const t of clip.tracks){
    if(!t.name.endsWith('.quaternion'))continue
    const o=root.getObjectByName(t.name.slice(0,-11))
    if(o?.isBone)tracks.push({o,curve:t.createInterpolant(),base:new Quaternion(),inverse:new Quaternion()})
   }
  }else{
   const elapsed=rig.mixer.time-lastTime
   rate=elapsed>0&&elapsed<=.5?elapsed:0
  }
  lastTime=rig.mixer.time
  if(!rate||!tracks.length||!clip.duration)return null
  const start=current.time
  for(const b of tracks){
   b.base.copy(b.o.quaternion)
   b.inverse.fromArray(b.curve.evaluate(start)).invert()
  }
  return (delta,paint)=>{
   const at=(start+delta*rate)%clip.duration
   try{
    for(const b of tracks){
     next.fromArray(b.curve.evaluate(at))
     b.o.quaternion.copy(b.base).multiply(b.inverse).multiply(next)
    }
    paint()
   }finally{for(const b of tracks)b.o.quaternion.copy(b.base)}
  }
 }
 return {track}
}
