// Only post-generation clocks. World steps and fauna ticks remain 10 Hz and 10/3 Hz.
export const riverStride=10, stepsPerDay=10080, seasonDays=28
export function date(step){
 const day=Math.floor(step/stepsPerDay), m=(360+Math.floor(step/70)*10)%1440
 return Math.floor(day/(seasonDays*4))+1+'年 '+ '春夏秋冬'[Math.floor(day/seasonDays)%4]+(day%seasonDays+1)+'日 '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}

// Fixed logical time. The rendering loop and the offline policy only owe steps.
const landStride=3, hz=10
export const ecoStride=3, batches=96, offlineMs=10000, offlineLimit=1200
export const ecoAt=age=>Math.floor(age/ecoStride)
export const landAt=t=>Math.ceil(t/landStride)
export const due=t=>t>0&&(t-1)%landStride===0
export const wakeFlags={breach:1,flood:2,ignite:4,rain:8,bolt:16,remains:32}
export function scheduler(S,w){
 const q=w.schedule={last:new Uint32Array(w.L),pending:new Map(),stats:{raised:0,merged:0,served:0,hotOverlap:0,peak:0,catchup:0,maxGap:0,byKind:{}}}
 S.wake=w.wake=(i,kind)=>{
  if(!(i>=0&&i<w.L)||!Number.isInteger(i))return
  const {pending,stats}=w.schedule,old=pending.get(i)||0
  stats.raised++;if(old)stats.merged++
  if(!(old&wakeFlags[kind]))stats.byKind[kind]=(stats.byKind[kind]||0)+1
  pending.set(i,old|wakeFlags[kind]);stats.peak=Math.max(stats.peak,pending.size)
 }
 return q
}

// Integer microseconds keep fractional frames stable across browser refresh rates.
// A per-frame work limit delays excess steps without cancelling them.
export const stepUs=1e6/hz
export function accrue(debtUs,us,rate,run,limit=6){
 let owed=debtUs+us*rate
 for(let n=0;n<limit&&owed>=stepUs;n++){run();owed-=stepUs}
 return owed
}
