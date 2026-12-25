import {morphology} from './morph.js'
import {bends} from './bend.js'
import {shelf} from './shelf.js'
import {install} from './pulse.js'
import {lakes} from './lakes.js'
const {min,max,sqrt,sin,abs}=Math
// Every active fine cell borrows only its own share from the reach.
// Its water and entrained sediment belong to the cell until returned.
export function routing(S,{parent,area,order},W,H){
 const n=parent.length,groups=[],id=new Int16Array(n).fill(-1),depth=new Int32Array(n),coast=new Map()
 const weight=new Float32Array(n),{bed,water:h,load,loose,next,sed}=S
 const sea=S.sea.slice();let ocean=0
 for(let i of order){
  if(sea[i]){ocean+=h[i];continue}
  let j=parent[i];depth[i]=depth[j]+1
  const key=(j%W>>4)+32*((j/W|0)>>4)
  if(sea[j]&&area[i]<35&&coast.has(key))id[i]=coast.get(key)
  else if(sea[j]||depth[i]%16===0&&area[i]>=28){
   id[i]=groups.length
   if(sea[j]&&area[i]<35)coast.set(key,id[i])
   groups.push({root:i,out:j,down:id[j],size:0,weight:0,u:0,temp:0,store:0,soil:0,snow:0,v:0,base:0,q:0,cov:0,rain:0,src:0,
    m:[0,0,0],bar:[0,0,0],erosion:[0,0,0],factor:0,phase:(i%W)*.035+(i/W|0)*.023})
  }else id[i]=id[j]
  let b=groups[id[i]]
  b.size++;b.u+=S.humidity[i];b.temp+=S.temp[i];b.store+=S.gw[i];b.soil+=S.soil[i];b.snow+=S.snow[i];b.cov+=S.tree[i]
  weight[i]=.028+min(36,area[i]*.29)**1.23
  b.weight+=weight[i]
 }
 for(let b of groups){
  b.norm=b.weight;b.pass=0;b.inlet=0;b.u/=b.size;b.temp/=b.size;b.cov/=b.size;b.factor=(.54+.70*b.u)*(.88+.21*sin(b.phase))
 }
 const active=new Set(),mask=new Uint8Array(n),baseIndex=new Uint16Array(S.chunks.length),slot=i=>baseIndex[S.chunk[i]]+(i%W&15)+16*((i/W|0)&15)
 let dh=new Float64Array(0),dm=[]
 const B={touched:new Set(),groups,id,ocean,seaFloor:[0,0,0],active,mask,weight,transitions:0,bedDelta:0}
 lakes(S,B);install(S,B,parent);morphology(S,B,parent,area);bends(S,B,parent,area);shelf(S,B)
 function transfer(b,i,enter){
  if(enter){
   let f=min(1,weight[i]/max(1e-20,b.weight))
   h[i]=b.v*f;b.v-=h[i];sed[i]=0
   for(let k=0;k<3;k++){let x=b.m[k]*f;load[k][slot(i)]=x;b.m[k]-=x;sed[i]+=x}
   b.weight=max(0,b.weight-weight[i]);mask[i]=1
  }else{
   b.weight+=weight[i];b.v+=h[i];h[i]=0;mask[i]=0
   for(let k=0;k<3;k++){b.m[k]+=load[k][slot(i)];load[k][slot(i)]=0}
   sed[i]=0
  }
 }
 function sync(){
  const want=new Set()
  for(let a of S.animals){
   let x=a.i%W,y=a.i/W|0
   for(let yy=max(0,(y-12)>>4);yy<=min((H-1)>>4,(y+12)>>4);yy++)
    for(let xx=max(0,(x-12)>>4);xx<=min((W-1)>>4,(x+12)>>4);xx++)want.add(yy*(W/16)+xx)
  }
  const changed=want.size!==active.size||[...active].some(c=>!want.has(c))
  if(!changed)return
  for(let c of active)if(!want.has(c)){
   for(let i of S.chunks[c].cells)if(!sea[i])transfer(groups[id[i]],i,false)
   active.delete(c);B.transitions++
  }
  const fresh=[]
  for(let c of want)if(!active.has(c)){
   active.add(c);B.touched.add(c);B.transitions++
   fresh.push(c)
  }
  B.indexActive(new Set(fresh))
  for(let c of fresh)for(let i of S.chunks[c].cells)if(!sea[i])transfer(groups[id[i]],i,true)
 }
 B.slot=slot
 B.indexActive=(fresh)=>{
  let a=0
  const temp=load.map(()=>new Float64Array(active.size*256))
  for(let c of active){const base=a;for(let i of S.chunks[c].cells){
   if(fresh&&!fresh.has(c))for(let k=0;k<3;k++)temp[k][a]=load[k][slot(i)]
   a++
  }baseIndex[c]=base}
  for(let k=0;k<3;k++)load[k]=temp[k]
  dh=new Float64Array(a);dm=load.map(()=>new Float64Array(a))
 }
 B.sync=sync
 B.depth=i=>sea[i]?max(0,-bed[i]) + min(.32,(B.land.buds.get(i)?.v||0)*.064):(B.land.ox.get(i)?.v||0)+B.pool(i)+B.flood(i)+(mask[i]?h[i]:groups[id[i]].v*min(1,weight[i]/max(1e-20,groups[id[i]].weight)))
 function inject(i,v,m){
  if(sea[i]){B.ocean+=v;if(m)for(let k=0;k<3;k++)B.mouth(i,k,m[k]);return}
  if(mask[i]){h[i]+=v;if(m)for(let k=0;k<3;k++)load[k][slot(i)]+=m[k]}
  else{let b=groups[id[i]];b.v+=v;if(m)for(let k=0;k<3;k++)b.m[k]+=m[k]}
 }
 B.inject=inject
 const moving=[0,0,0],mobility=[.98,.72,.34],drop=[.035,.14,.39]
 function advance(t){
  sync();B.ripple(t);B.estep(t);if(t%64===1)B.rearea()
  let storm=.5+.5*sin(t*.024+S.seed),sun=sin(t*.011+S.seed),ev=min(B.ocean,n*.00034*(1+.41*sun))
  B.sun=sun;B.ocean-=ev;S.air+=ev
  let demand=0
  for(let b of groups){
   let x=.5+.5*sin(t*.047-b.phase+S.seed)
   demand+=b.rain=b.size*b.factor*(.00068+.00162*storm)*(.27+1.64*x*x)*max(.48,1.38-b.soil/b.size*2.2)
  }
  let f=min(1,S.air*.007/max(1e-12,demand));S.air-=demand*f
  for(let b of groups){
   B.migrate(b,t);B.landstep(b,t);B.weather(b,t)
   let p=b.rain*f,T=b.temp*32+6*sun
   if(T<0){b.snow+=p;p=0}
   let melt=min(b.snow,b.size*(.000045+.00016*max(T,0))+b.snow*.0016)
   b.snow-=melt;p+=melt
   let infiltration=p*max(.13,min(.93,.86+.19*b.cov-1.7*b.soil/b.size))
   b.soil+=infiltration
   let et=min(b.soil,b.size*(.00012+.000022*max(T,0))*(.55+b.cov))
   b.soil-=et;S.air+=et
   let per=max(0,b.soil-.114*b.size)*.036
   b.soil-=per;b.store+=per
   b.base=min(b.store,.003*b.store+.035*max(0,b.store-.26*b.size))
   b.store-=b.base
   b.src=p-infiltration+b.base
   b.v+=b.src*b.weight/b.norm
   b.pass+=b.inlet;b.inlet=0
   b.cov+=.001*(max(.05,min(.94,b.u*(b.soil+.25*b.store)/b.size*3.35+min(.22,b.lake/b.size*2)-min(.52,b.lake/b.size*.91)))-b.cov)
  }
  // One downstream edge per step, avoiding instantaneous propagation.
  for(let b of groups){
   let main=b.pass*.18;b.pass-=main

   if(b.weight<1e-7){b.q=0;let o=B.divide(b,B.stage(b,main,t));if(b.old>=0)groups[b.old].inlet+=o;else B.ocean+=o;continue}
   let q=b.q=b.v*(.110+.21*min(1,b.v/b.size*9)),fraction=q/max(b.v,1e-20)
   b.v-=q
   let cut=min(.00118*q*(1-b.cov),max(0,.35*b.size-b.erosion[0]*3))
   for(let k=0;k<3;k++){
    let e=cut*[.32,.48,.20][k],r=b.bar[k]*min(.018,(q+main*.24)/b.size*1.16)*mobility[k]
    b.erosion[k]+=e;S.exc[k]+=e;b.m[k]+=e+r;b.bar[k]-=r
    // High bankfull flow sweeps loose deposits out of the obstructing section.
    let lateral=b.bar[k]*min(.032,(q+main)*.004/(.25+b.size*.001))
    b.bar[k]-=lateral;b.fan[k]+=lateral;b.flat+=lateral
    let lifted=b.fan[k]*min(.005,(q+main)*.0008)*mobility[k]
    b.fan[k]-=lifted;b.flat-=lifted;b.m[k]+=lifted
    let fall=b.m[k]*drop[k];b.bar[k]+=fall;b.m[k]-=fall
    moving[k]=b.m[k]*fraction*mobility[k];b.m[k]-=moving[k]
   }
   const total=q+main,out=B.stage(b,total,t),share=total?out/total:0
   if(share<1)for(let k=0;k<3;k++){b.bar[k]+=moving[k]*(1-share);moving[k]*=share}
   const left=B.divide(b,out,moving)
   if(b.old<0){
    for(let k=0;k<3;k++){let u=b.bar[k]*min(.007,left*.00067);moving[k]+=u;b.bar[k]-=u}
    B.estuary(b.original,left,moving);continue
   }
   q=min(left,q*share)
   if(b.old>=0)groups[b.old].inlet+=left-q;else B.ocean+=left-q
   if(b.old>=0&&mask[b.original]){
     let branch=min(.046,q*.25)
     groups[b.old].inlet+=q-branch
     inject(b.original,branch,moving)
   }else inject(b.original,q,moving)
  }
  for(let c of active)for(let i of S.chunks[c].cells)if(!sea[i]){
   let b=groups[id[i]],j=parent[i]
   S.soil[i]=b.soil/b.size;S.gw[i]=b.store/b.size;S.snow[i]=b.snow/b.size
   S.heat[i]=S.temp[i]*32+6*sun;S.wind[i]=(.7+.3*storm)*(1-.54*S.tree[i])
   let rain=b.src*weight[i]/b.norm
   let through=max(0,h[i]-.105)*.12+max(0,rain-.023)
   b.inlet+=through
   h[i]+=rain-through
   let incoming=0,o=4*i,low=0,target=j
   for(let a=o;a<o+4;a++){
    let l=next[a],d=bed[i]+h[i]-(sea[l]?0:bed[l]+B.depth(l))
    if(d>low){low=d;target=l}
   }
   let q=min(h[i]*.52,low*.21+h[i]*.033),frac=q/max(h[i],1e-18)
   S.flux[i]=.84*S.flux[i]+.16*q
   S.fx[i]=(target%W-i%W)*q;S.fy[i]=((target/W|0)-(i/W|0))*q
   let bend=next[o+(abs(S.fx[i])>abs(S.fy[i])?2:0)]
   let src=mask[bend]&&bed[bend]>bed[i]+.08&&h[bend]<.035&&q>.019?bend:i
   let cut=min(max(0,bed[src]-S.orig[src]+.9),q*min(1,low)*(.006+.018*[.15,1,.49,.09][S.rock[src]])*(1-.7*S.tree[src]))
   if(src!==i)S.bank+=cut
   bed[src]-=cut;B.bedDelta-=cut
   for(let k=0;k<3;k++){
    let e=cut*[.32,.48,.20][k];S.exc[k]+=e;load[k][slot(i)]+=e
    let dep=load[k][slot(i)]*drop[k]/(1+q*15)
    S.localDep[k]+=dep;S.addMass(i,k,dep);bed[i]+=dep;B.bedDelta+=dep;load[k][slot(i)]-=dep
    moving[k]=load[k][slot(i)]*frac*mobility[k];load[k][slot(i)]-=moving[k]
   }
   h[i]-=q
   if(id[target]!==id[i]&&b.old>=0){
    b.inlet+=q
    for(let k=0;k<3;k++)b.bar[k]+=moving[k]
   }else if(mask[target]){dh[slot(target)]+=q;for(let k=0;k<3;k++)dm[k][slot(target)]+=moving[k]}
   else inject(target,q,moving)
  }
  for(let c of active)for(let i of S.chunks[c].cells)if(!sea[i]){
   h[i]+=dh[slot(i)];dh[slot(i)]=0;sed[i]=0
   for(let k=0;k<3;k++){load[k][slot(i)]+=dm[k][slot(i)];dm[k][slot(i)]=0;sed[i]+=load[k][slot(i)]}
   let b=groups[id[i]],d=S.env?S.env.depth(i):h[i]+B.pool(i)+B.flood(i),wet=S.env?S.env.soil(i,d):min(1,B.wet(i)*.7+S.soil[i]*3.2+d*3),stress=min(1,max(0,d-.055)*6)
   S.moist[i]=wet;S.wear[i]=min(1,S.wear[i]+.0006*wet+.015*S.flux[i])
   if(B.wet(i)>.11||B.land.ox.has(i)){S.humus[i]+= .004*(1-S.humus[i]);S.shrub[i]+=.002*((d<.05?S.grass[i]*S.humus[i]:0)-S.shrub[i])}
   S.reed[i]+= .012*(((d>.018||B.wet(i)>.23)&&d<.13?wet:0)-S.reed[i])
   S.grass[i]+= .008*(min(1,wet+.13*S.humus[i])*min(1,S.humidity[i]+min(.32,B.fan(i)*3))*(1-stress)-S.grass[i])
   S.tree[i]+= .005*((S.random[i]>.68&&S.heat[i]>1?b.cov:0)*(1-stress)-S.tree[i])
   const gain=.014*(min(1,d*16)-S.food[i]);S.food[i]+=gain;S.eco?.mat.renew(gain);S.mud[i]*=.98

  }
 }
 B.advance=advance
 return B
}
