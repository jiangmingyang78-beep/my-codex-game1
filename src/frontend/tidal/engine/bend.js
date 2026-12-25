// Downstream-oriented sub-cell axes. Motion alternates bank erosion and point-bar deposition.
export function bends(S,B,parent,area){
 const {X,Y,W,bed,next}=S,{groups:g,id}=B,{min,max,hypot,round,abs}=Math
 const upstream=new Int32Array(id.length).fill(-1)
 for(let i=0;i<id.length;i++){
  let j=parent[i]
  if(id[i]>=0&&id[i]===id[j]&&(upstream[j]<0||area[i]>area[upstream[j]]))upstream[j]=i
 }
 for(let b of g){
  if(area[b.root]<55)continue
  let cells=[]
  for(let i=b.root;i>=0&&cells.length<38&&area[i]>7;i=upstream[i])cells.push(i)
  if(cells.length<7)continue
  cells.reverse()
  b.axis=Float32Array.from(cells.flatMap(i=>[X(i),Y(i)]))
  b.track=Int32Array.from(cells);b.drift=0;b.moves=0
 }
 Object.assign(B.land,{slides:0,migrated:0,lateNecks:0,flowUpdates:0})
 function change(b,i,v){
  let old=B.weight[i];B.weight[i]+=v
  let d=B.weight[i]-old;b.norm+=d;if(!B.mask[i])b.weight=max(0,b.weight+d)
  B.touched.add(S.chunk[i])
 }
 // The moving axis can acquire new cutoffs after initialization.
 function neck(b){
  const a=b.axis,c=b.track
  for(let j=0;j<c.length-5;j++)for(let k=j+5;k<c.length;k++){
   if(hypot(a[2*j]-a[2*k],a[2*j+1]-a[2*k+1])>min(4,(k-j)*.56))continue
   const i=c[j],end=c[k],arc=[...new Set(c.slice(j+1,k))]
   if(arc.includes(i)||arc.includes(end)||arc.length<4||bed[end]>bed[i]+.07)continue
   let l=i,line=[i]
   for(let d of [1,W]){
    const f=d===1?X:Y
    while(f(l)!==f(end)){l+=d*Math.sign(f(end)-f(l));line.push(l)}
   }
   if(line.length<3||line.length>k-j||line.slice(1,-1).some(u=>id[u]!==b.rank||arc.includes(u)||bed[u]>bed[i]+.22))continue
   b.neck={line,arc,work:0,cut:0,late:true};B.land.lateNecks++;return
  }
 }
 B.migrate=(b,t)=>{
  const a=b.axis,c=b.track
  if(!a||b.neck?.cut||(b.rank+t)%5)return
  let q=min(2.2,Math.sqrt(max(0,b.q+.17*b.pass)))
  if(q<.05)return
  let upstreamCurve=0
  for(let j=2;j<c.length-2;j++){
   let p=j*2,x=a[p],y=a[p+1],dx=a[p+4]-a[p-4],dy=a[p+5]-a[p-3],L=hypot(dx,dy)
   if(L<1.1)continue
   let nx=-dy/L,ny=dx/L
   let k=(nx*(a[p-4]+a[p+4]-2*x)+ny*(a[p-3]+a[p+5]-2*y))/L
   upstreamCurve=.62*upstreamCurve+.38*k
   const i=c[j],rate=.054*q*(1-.53*S.tree[i])*(.38+S.thick[i])
   let v=rate*max(-1,min(1,-1.68*upstreamCurve+.32*k+.26*(S.random[i]-.5)))
   let ox=x+Math.sign(v)*nx*.95,oy=y+Math.sign(v)*ny*.95
   const bank=round(ox)+W*round(oy),bar=round(2*x-ox)+W*round(2*y-oy)
   if(id[bank]!==b.rank||id[bar]!==b.rank||bank===bar||abs(X(bank)-X(i))>2||abs(X(bar)-X(i))>2)continue
   const relief=max(0,bed[bank]-bed[i])
   if(relief>.6)continue
   v/=1+relief*9
   const dv=min(max(0,.42+bed[bank]-S.orig[bank]),abs(v)*.155)
   if(!dv)continue
   bed[bank]-=dv;B.bedDelta-=dv;B.touched.add(S.chunk[bank])
   for(let h=0;h<3;h++){
    const u=dv*[.32,.48,.20][h],f=u*[.14,.68,.84][h]
    S.exc[h]+=u;b.m[h]+=u-f;B.place(bar,h,f)
   }
   let xx=x+v*nx,yy=y+v*ny,l=round(xx)+W*round(yy)
   if(id[l]!==b.rank||abs(X(l)-X(i))>1||max(hypot(xx-a[p-2],yy-a[p-1]),hypot(xx-a[p+2],yy-a[p+3]))>1.68)continue
   if(l!==i){
    if(bed[l]-bed[i]>.105||c.includes(l))continue
    let m=.66*B.weight[i]
    change(b,i,-m);change(b,l,m);c[j]=l;b.moves++;B.land.slides++
   }
   a[p]=xx;a[p+1]=yy;b.drift+=abs(v);B.land.migrated+=abs(v)
  }
  if(!b.neck&&(t+b.rank)%25===0)neck(b)
 }
 // Effective contributing areas follow the dominant graph; numerical storage keeps its stable id.
 B.rearea=()=>{
  const pending=new Uint16Array(g.length)
  for(let b of g){b.areaNow=b.size;let d=b.primary??b.old;if(d>=0)pending[d]++}
  let q=g.filter(b=>!pending[b.rank])
  for(let b of q){
   let i=b.primary??b.old;if(i<0)continue
   g[i].areaNow+=b.areaNow;if(--pending[i]===0)q.push(g[i])
  }
  if(q.length!==g.length)throw Error('routing cycle')
  B.land.flowUpdates++
 }
}
