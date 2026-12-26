// Dynamic shallow flood cells. River/lake storage remains in the basin ledger.
// No viewport or scene state is consulted.
const {min,max,abs,sqrt}=Math
export function install(S,B,parent){
 const {groups:g,id,mask}=B,{bed,next}=S
 B.wave=new Map();B.scars=new Map();B.paths=new Map();B.time=0
 B.flood=i=>B.wave.get(i)?.v||0
 B.wet=i=>{let m=B.scars.get(i);return m?m.w*max(0,1-(B.time-m.t)/210):0}
 B.pour=(i,q,grain=null)=>{
  if(q<=0)return
  let v=B.wave.get(i)
  if(!v)B.wave.set(i,v={v:0,m:[0,0,0],dx:0,dy:0})
  if(v.v<.01&&v.v+q>=.01)S.wake?.(i,'flood')
  v.v+=q;if(grain)for(let k=0;k<3;k++)v.m[k]+=grain[k]
  g[id[i]].flood+=q
 }
 B.ripple=t=>{
  B.time=t
  let old=B.wave;B.wave=new Map()
  if(t%40===0)for(let [i,a] of B.scars)if(t-a.t>210)B.scars.delete(i)
  for(let [i,w] of old){
   if(w.v>=.01)S.wake?.(i,'flood')
   let b=g[id[i]],v=w.v;b.flood-=v
   let loss=min(v,max(0,.39*b.size-b.store)*.006,v*.018)
   b.store+=loss;v-=loss
   let exit=v<.001?v:v*.041
   b.inlet+=exit;v-=exit
   if(v<1e-12){b.inlet+=v;for(let k=0;k<3;k++)b.m[k]+=w.m[k];continue}
   let zs=bed[i]+v,c=0,slope=0,edges=[]
   for(let k=4*i;k<i*4+4;k++){
    let j=next[k];if(i===j)continue
    let h=zs-bed[j]-(old.get(j)?.v||0)
    if(h<=.0001)continue
    let f=sqrt(h)*(j===parent[i]?1.5:1)
    c+=f;slope=max(slope,h);edges.push([j,f])
   }
   let sent=c?min(.72*v,slope*.36):0
   const adv=[0,0,0],stay=[0,0,0]
   for(let k=0;k<3;k++){
    const mobile=[1,.76,.41][k],wash=w.m[k]*exit/w.v
    b.m[k]+=wash
    const lift=min(S.mass(i,k),max(0,sent-.017)*mobile*.0015)
    let mass=w.m[k]-wash+lift
    let dep=mass*[.043,.19,.54][k]/(1+sent*12)
    B.place(i,k,dep-lift);mass-=dep
    adv[k]=mass*(sent/v)*mobile;stay[k]=mass-adv[k]
    B.land.moved[k]+=adv[k]
   }
   let turb=min(1,(w.m[0]+w.m[1]+w.m[2])*12/w.v)
   B.pour(i,v-sent,stay)
   let a=B.wave.get(i)
   for(let [j,f] of edges){
    let amount=sent*f/c
    let grain=adv.map(x=>x*f/c)
    if(id[j]<0){B.ocean+=amount;for(let k=0;k<3;k++)B.mouth(j,k,grain[k])}
    else B.pour(j,amount,grain)
    a.dx+=(S.X(j)-S.X(i))*amount;a.dy+=(S.Y(j)-S.Y(i))*amount
   }
   if(w.v>.012){
    let wet=min(1,B.wet(i)+min(.16,w.v*.72))
    B.scars.set(i,{t,w:wet,s:min(1,(B.scars.get(i)?.s||0)*.99+turb*wet*.17)})
   }
  }
 }
 // Map a connected low corridor; actual flow determines how far its bed cuts.
 B.carve=(b,e,q)=>{
  if(q<=0)return
  let path=e.path,K=path.length
  const shear=q/(.09+sqrt(b.size)*.013)
  e.work+=max(0,shear-.035)
  if(e.work<.5)return
  let len=min(K,1+Math.floor(sqrt(e.work)*2))
  for(let k=0;k<len;k++){
   let i=path[k],v=min(max(0,bed[i]-S.orig[i]+.41),.0011*min(6,shear)*(.5+1.1*S.thick[i]))
   if(v<=0)continue
   bed[i]-=v;B.bedDelta-=v;B.touched.add(S.chunk[i])
   for(let j=0;j<3;j++){let m=v*[.32,.48,.20][j];b.m[j]+=m;S.exc[j]+=m}
   let p=B.paths.get(i)??{incision:0,t:0,flow:0}
   p.incision+=v;p.t=B.time;p.flow=q;B.paths.set(i,p)
  }
  if(len===K&&!e.open&&path.every(i=>(B.paths.get(i)?.incision||0)>.018)){e.open=B.time;b.opened++}
 }
 // Multiple wetted passes compete for an actual fraction of discharge.
 B.divide=(b,out,sed)=>{
  if(!b.gates.length)return out;if(out<=0){for(let e of b.gates)e.share=0;return out}
  let w=1
  for(let e of b.gates){
   let lip=e.pass
   let head=b.stage+min(.27,sqrt(out)*.082)-lip
   e.share=e.capture?12:head>0?min(4,head*11):0;w+=e.share
  }
  if(w===1)return out
  let s=sed?.slice(),sent=0,total=1
  for(let e of b.gates)if(e.share){
   let r=e.share/w,q=out*r,d=g[e.to]
   total++;sent+=q;d.inlet+=q
   if(s)for(let k=0;k<3;k++){let x=s[k]*r;sed[k]-=x;d.m[k]+=x}
   e.vol+=q;B.carve(b,e,q)
  }
  b.split++;b.maxWays=max(total,b.maxWays)
  if(!mask[b.root]&&!mask[b.original]&&b.gates.every(e=>!mask[e.out]))b.farSplit++
  return max(0,out-sent)
 }
}
