// The numerical grid owns all matter. Detail records have no write access to those inventories.
// Never deserialize a stale numerical field over a living river.
export function memoryStore(){
 let m=new Map()
 return {name:'内存',read:async ids=>ids.map(i=>m.get(i)?.slice()),write:async entries=>{for(let [i,v] of entries)m.set(i,v.slice())}}
}
export function attach(S,store){
 let {chunks,animals}=S
 const P=S.pages={live:new Map(),cached:new Set(),reads:0,unloads:0,builds:0,back:store.name,restored:0,stale:0,rebuilt:0}
 const index=i=>(i%S.W&15)+16*((i/S.W|0)&15)
 // Sparse trail imprints remain when the block has no render entities.
 P.track=(i,n)=>{
  const p=P.live.get(S.chunk[i]);if(!p)return
  let a=index(i)*3;p.marks[a]=S.t;p.marks[a+1]=n+1;p.marks[a+2]++
 }
 function distance(c,x,y){return Math.hypot(Math.max(0,c.x-x,x-c.x-15),Math.max(0,c.y-y,y-c.y-15))}

 // No model, foliage or particle instances in the warm ring.
 P.warm=new Map()
 function hydrate(id,p,quota){
  let c=chunks[id]
  for(let i of c.cells){
   let k=index(i)
   if(!S.seen[i]||p.nodes[k])continue
   if(!quota)break
   const v=S.random[i],r=j=>{let x=Math.sin(2.412*(i+j)+S.seed)*47189;return x-Math.floor(x)}
   p.nodes[k]={i,v,phase:r(39)*6.28,crown:.8+.96*r(352),facets:new Float32Array([r(12),r(31),r(17),r(58)]),
    sprigs:Array.from({length:3},(_,j)=>[r(i*5+j)*.81-.4,r(i*7-j)*.7-.35])}
   --quota;P.rebuilt++
  }
  return quota
 }
 P.node=i=>P.live.get(S.chunk[i])?.nodes[index(i)]
 P.imprint=i=>P.live.get(S.chunk[i])?.marks[3*index(i)]||0
 function wanted(){
  let live=[],warm=new Set()
  // The three projections are invariant across chunks. Reject distant
  // rectangles on each axis before computing the exact Euclidean distance.
  const targets=animals.map((a,n)=>{
   const x=a.i%S.W,y=a.i/S.W|0
   const v=a.path[Math.min(a.path.length-1,n===2?11:6)]
   const steps=a.i===a.prev?0:n===2?12:6
   const px=v===undefined?x+steps*Math.cos(a.angle):v%S.W
   const py=v===undefined?y+steps*Math.sin(a.angle):v/S.W|0
   return {x,y,px,py}
  })
  for(const c of chunks){
   let closest=Infinity,forecast=Infinity
   for(const {x,y,px,py} of targets){
    if(x>c.x-21&&x<c.x+36&&y>c.y-21&&y<c.y+36)closest=Math.min(closest,distance(c,x,y))
    if(px>c.x-15&&px<c.x+30&&py>c.y-15&&py<c.y+30)forecast=Math.min(forecast,distance(c,px,py))
   }
   if(closest<(P.live.has(c.id)?19:14)&&c.cells.some(i=>S.seen[i]))live.push([c.id,closest])
   else if(closest<21||forecast<15)warm.add(c.id)
  }
  return {live:live.sort((a,b)=>a[1]-b[1]||a[0]-b[0]).map(a=>a[0]),warm}
 }
 let busy=null
 async function run(empty=false,drain=false){
  let {live,warm}=empty?{live:[],warm:new Set()}:wanted()
  let drop=[],requested=[],quota=drain?Infinity:4
  for(let [id,p] of P.live)if(!live.includes(id)&&drop.length<quota)drop.push([id,p.marks])
  if(drop.length){
   await store.write(drop)
   for(let [id,marks] of drop){P.live.delete(id);P.cached.add(id);P.unloads++;if(warm.has(id))P.warm.set(id,marks)}
  }
  for(let id of P.warm.keys())if(!warm.has(id)&&!live.includes(id))P.warm.delete(id)
  for(let id of [...live,...warm])if(!P.live.has(id)&&!P.warm.has(id)&&requested.length<quota)requested.push(id)
  let keys=requested.filter(id=>P.cached.has(id)),data=keys.length?await store.read(keys):[]
  for(let id of requested){
   let k=keys.indexOf(id),marks=k<0?new Uint32Array(768):data[k]
   if(!(marks instanceof Uint32Array)||marks.length!==768)throw Error('地块记录损坏 '+id)
   if(k>=0){P.reads++;P.restored+=marks.filter((v,j)=>j%3===2&&v>0).length}
   P.warm.set(id,marks)
  }
  let budget=drain?Infinity:192
  for(let id of live){
   if(!P.live.has(id)&&P.warm.has(id)&&budget){
    P.live.set(id,{nodes:new Array(256),marks:P.warm.get(id)});P.warm.delete(id);P.builds++
   }
   if(P.live.has(id)&&budget)budget=hydrate(id,P.live.get(id),budget)
  }
  for(let c of chunks)c.near=P.live.has(c.id)
 }
 P.sync=(empty=false,drain=false)=>{
  if(busy)return busy
  busy=run(empty,drain).finally(()=>{busy=null})
  return busy
 }
 return P
}
