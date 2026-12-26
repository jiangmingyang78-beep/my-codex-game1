import {offlineLimit,offlineMs} from './rhythm.js'
// Checkpoints contain numerical state only. Deterministic terrain and geometry are rebuilt.
const fields='sea biome bed heat rain rock grass tree shrub reed food mud fire dead humus seedbank moist wind water soil gw snow sed flux fx fy wear seen'.split(' ')
export function snapshot(s,ui,now=Date.now()){
 if(!s.eco.stock.idle())throw Error('结算未完成')
 const {groups,ocean,seaFloor,bedDelta,weight,active,mask,transitions}=s.B
 const index=Uint32Array.from(s.chunks.filter(c=>s.B.touched.has(c.id)||c.cells.some(i=>s.seen[i]||s.fire[i])).flatMap(c=>c.cells))
 const pack=a=>Float64Array.from(index,i=>a[i])
 return structuredClone({index,touched:s.B.touched,version:12,width:s.W,ecology:s.ecoState(),ui,seed:s.seed,t:s.t,air:s.air,when:now,animals:s.animals,arrays:Object.fromEntries(fields.map(k=>[k,pack(s[k])])),load:s.load,loose:s.loose,exc:s.exc,localDep:s.localDep,bank:s.bank,
 network:{land:s.B.land,wave:s.B.wave,scars:s.B.scars,paths:s.B.paths,time:s.B.time,sun:s.B.sun,groups,ocean,seaFloor,bedDelta,weight:pack(weight),active,mask:pack(mask),transitions}})
}
export function restore(s,d){return loadSnapshot(s,d,false)}
// An IndexedDB read returns a private clone. Consume only this one-shot record.
// Replay callers must use restore() so their comparison snapshots remain immutable.
export function consumeJournal(s,d){return loadSnapshot(s,d,true)}
function loadSnapshot(s,d,owned){
 if((d.width??448)!==s.W||d.version!==12||d.seed!==s.seed||s.B.groups.length!==d.network.groups.length)throw Error('存档版本不匹配')
 const index=d.index
 if(!(index instanceof Uint32Array)||index.length>s.N)throw Error('Invalid cell index')
 for(let k=0;k<index.length;k++)if(index[k]>=s.N)throw Error('Invalid save cell')
 function unpack(a,v){
  if(v.length!==index.length)throw Error('Incomplete field')
  for(let j=0;j<index.length;j++)a[index[j]]=v[j]
 }
 s.B.touched=new Set(d.touched)
 for(let k of fields)unpack(s[k],d.arrays[k])
 s.loose.length=0;s.loose.length=d.loose.length;d.loose.forEach((v,i)=>{s.loose[i]=v.slice()})
 s.animals.splice(0,3,...structuredClone(d.animals));s.exc=d.exc.slice();s.localDep=d.localDep.slice();s.bank=d.bank;s.t=d.t;s.air=d.air
 const b=s.B,n=d.network
 for(const k of ["land","wave","scars","paths","time"])b[k]=structuredClone(n[k])
 b.sun=n.sun??Math.sin(s.t*.011+s.seed)
 unpack(b.weight,n.weight);unpack(b.mask,n.mask);b.active.clear();for(let c of n.active)b.active.add(c)
 b.indexActive();s.load.forEach((a,i)=>a.set(d.load[i]))
 b.groups.splice(0,b.groups.length,...structuredClone(n.groups))
 b.ocean=n.ocean;b.seaFloor=n.seaFloor.slice();b.bedDelta=n.bedDelta;b.transitions=n.transitions
 const eco=owned?d.ecology:structuredClone(d.ecology)
 if(owned)d.ecology=null
 s.restoreEco(eco)
 if(!(Math.abs(s.eco.mat.balance())<1e-5))throw Error('生物量守恒校验失败')
 if(s.delta().some(v=>!Number.isFinite(v)||Math.abs(v)>1e-5))throw Error('守恒校验失败')
}
export function offlineWindow(d,now=Date.now()){
 const residual=d.ui.offlineResidual??0
 if(!d.ui.free||d.ui.paused)return {steps:0,residual}
 const ms=Math.max(0,now-d.when)+residual
 return {steps:Math.min(offlineLimit,Math.floor(ms/offlineMs)),residual:ms%offlineMs}
}
