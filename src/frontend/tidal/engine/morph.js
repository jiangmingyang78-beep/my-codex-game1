// Catchment ids are permanent storage addresses. The directed routing edges can change.
const {min,max,abs,sqrt}=Math
export function morphology(S,B,parent,area){
 const {groups:g,id}=B,{bed,sea,next,X,Y}=S
 B.land={rebuilds:0,added:0,captures:0,remote:0,cutoffs:0,ox:new Map(),fans:new Map(),moved:[0,0,0],events:[]}
 function record(kind,b,i){const a=B.land.events;if(a.length<160)a.push([B.time,kind,b.rank,i])}
 const reaches=(s,t)=>{
  const q=[s],seen=new Set()
  while(q.length){
   let r=q.pop();if(r===t)return true
   if(seen.has(r)||r<0)continue
   seen.add(r);q.push(g[r].old)
   for(let e of g[r].gates)q.push(e.to)
  }
  return false
 }
 // Local minimax search over the current, eroded terrain. Never reverse an edge into a cycle.
 function rebuild(b){
  B.land.rebuilds++
  const r=b.rank,i=b.root,z=bed[i],seen=new Set([i]),q=[{i,path:[i],z}],best=new Map()
  for(let n=0;q.length&&n<64;n++){
   let m=0;for(let a=1;a<q.length;a++)if(q[a].z<q[m].z)m=a
   const v=q[m];q.splice(m,1)
   for(let k=4*v.i;k<4*v.i+4;k++){
    let j=next[k],to=id[j],pass=max(v.z,bed[j])
    if(seen.has(j)||pass>z+.38||to<0)continue
    seen.add(j)
    if(to===r){if(v.path.length<10)q.push({i:j,path:[...v.path,j],z:pass});continue}
    if(to===b.old||bed[g[to].root]>=z-.008||best.has(to)||b.gates.some(e=>e.to===to))continue
    best.set(to,{pass,out:j,lip:v.i,to,vol:0,work:0,share:0,open:0,path:[...v.path,j],newEdge:true})
   }
  }
  for(let e of b.gates)e.pass=max(...e.path.map(j=>bed[j]))
  for(let e of [...best.values()].sort((a,c)=>a.pass-c.pass)){
   if(b.gates.length>=5||e.pass>b.stage+.19||reaches(e.to,r))continue
   b.gates.push(e);B.land.added++
  }
  b.gates=b.gates.filter(e=>e.open||e.pass<z+.54||e.share>0)
  let first=b.gates.reduce((a,e)=>!a||a.pass>e.pass?e:a,null)
  b.sill=first?max(S.orig[i]+.005,first.pass):Infinity;b.alt=first?.out??-1;b.lip=first?.lip??-1
  for(let e of b.gates){
   if(e.capture&&e.pass>bed[i]+.06){e.capture=false;b.primary=null}
   if(!e.capture&&b.primary==null&&e.open&&e.vol>.3&&e.pass<=bed[i]+.025&&e.path.some(j=>S.orig[j]>bed[i]+.025)&&bed[e.out]<bed[i]){
    e.capture=true;b.primary=e.to;B.land.captures++;if(!B.mask[i])B.land.remote++
    record('capture',b,e.lip)
   }
  }
 }
 // Narrow necks: find separated points along a real winding reach with a short land bridge.
 for(let i=0;i<id.length;i++)if(area[i]>=16&&id[i]>=0){
  let b=g[id[i]]
  if(b.neck)continue
  let path=[i],j=i
  for(let n=1;n<=22;n++){
   j=parent[j];if(j<0||sea[j]||id[j]!==b.rank)break
   path.push(j)
   let dx=X(j)-X(i),dy=Y(j)-Y(i),d=abs(dx)+abs(dy)
   if(n<6||d>n*.51||d<2||bed[j]>bed[i]+.02)continue
   for(let axis of [0,1]){
    let line=[i],l=i
    for(let a of [axis,1-axis])for(let h=0;h<abs(a?dy:dx);h++)line.push(l+=a?Math.sign(dy)*S.W:Math.sign(dx))
    if(line.slice(1,-1).some(v=>path.includes(v)||id[v]!==b.rank)||max(...line.map(v=>bed[v]))>bed[i]+.23)continue
    let arc=path.slice(1,-1)
    if(!arc.some(v=>min(...line.map(w=>abs(X(w)-X(v))+abs(Y(w)-Y(v))))>=2))continue
    b.neck={line,arc,work:0,cut:0};break
   }
   if(b.neck)break
  }
 }
 B.place=(i,k,u)=>{
  if(!u)return
  S.localDep[k]+=u;S.addMass(i,k,u);bed[i]+=u;B.bedDelta+=u;B.touched.add(S.chunk[i])
 }
 B.landstep=(b,t)=>{
  if(b.old>=0&&b.size>=12&&(t+b.rank)%64===0)rebuild(b)
  if(b.old>=0&&b.flat>.005&&b.q>.001){
   let i=b.original
   for(let a=0;a<3;a++){
    let j=parent[i];if(j<0||id[j]<0)break
    let l=next[4*i+((j===i+1||j===i-1)?2:0)+(S.random[i]>.5?1:0)]
    if(l!==i&&id[l]>=0&&l!==j&&bed[l]<bed[i]+.085&&bed[l]>bed[i]-.25&&bed[l]<S.orig[l]+.18){
     for(let k=0;k<3;k++){
      let u=min(.00024,b.fan[k]*[.00012,.00084,.00165][k]/(1+b.q))
      b.fan[k]-=u;b.flat-=u;B.place(l,k,u)
     }
     break
    }
    i=j
   }
  }
  let n=b.neck;if(!n)return
  const head=n.line[0],tail=n.line.at(-1)
  if(!n.cut){
   const q=max(0,b.q+.2*b.pass-.035),crest=max(...n.line.map(i=>bed[i]))
   if(q<=0||crest>bed[head]+sqrt(q)*.27)return
   n.work+=min(1.4,q)
   for(let i of n.line.slice(1,-1)){
    let v=min(max(0,bed[i]-min(bed[head],bed[tail])+.022),q*.0023)
    bed[i]-=v;B.bedDelta-=v;B.touched.add(S.chunk[i])
    for(let k=0;k<3;k++){let m=v*[.32,.48,.2][k];S.exc[k]+=m;b.m[k]+=m}
   }
   if(n.work<95+n.arc.length*17+180*S.thick[head]||crest>bed[head]+.003||b.v+b.pass<.025*n.arc.length)return
   n.cut=t;B.land.cutoffs++;record('cutoff',b,head)
   let pool=min(.115*n.arc.length,(b.v+b.pass)*.42),take=min(pool,b.pass)
   b.pass-=take;b.v-=pool-take
   for(let i of n.arc){B.land.ox.set(i,{v:pool/n.arc.length,t});B.touched.add(S.chunk[i])}
   for(let i of n.arc){
    let before=B.weight[i];B.weight[i]*=.06;let change=before-B.weight[i]
    if(!B.mask[i])b.weight=max(0,b.weight-change)
    b.norm-=change
   }
   let bonus=.94*n.arc.reduce((v,i)=>v+B.weight[i]/.06,0)/(n.line.length-2)
   for(let i of n.line.slice(1,-1)){
    const old=B.weight[i];B.weight[i]+=bonus;let inc=B.weight[i]-old;b.norm+=inc;if(!B.mask[i])b.weight+=inc
    B.paths.set(i,{incision:.024,t,flow:q})
   }
  }
  for(let i of n.arc){
   let a=B.land.ox.get(i);if(!a)continue
   let loss=min(a.v,.00013+.0012*a.v);a.v-=loss;b.store+=loss*.54;S.air+=loss*.46
   let top=min(b.pass*.003,max(0,.105-a.v),B.flood(i)*.02)
   b.pass-=top;a.v+=top
   if(a.v<=0)B.land.ox.delete(i)
  }
 }
}
