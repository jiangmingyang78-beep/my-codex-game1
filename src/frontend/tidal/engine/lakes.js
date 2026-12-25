// Flood from a channel head, keeping the minimum connected crest to every divide.
// Only lower drainage ranks may receive a new edge, so the graph stays acyclic.
const {min,max}=Math
export function lakes(S,B){
 const {id,groups,mask}=B,{next,bed,sea}=S,n=id.length
 const prev=new Int32Array(n).fill(-1)
 const floor=new Float32Array(n).fill(Infinity),profiles=[]
 for(let r=0;r<groups.length;r++){
  let b=groups[r],i=b.root,z=bed[i]
  Object.assign(b,{rank:r,old:b.down,original:b.out,lake:0,stage:z,dam:0,start:0,change:0,remote:false,spill:0,seep:0,alt:-1,sill:Infinity,capacity:0,crest:z,area:0,peak:0,work:0,scour:0,failures:0,dried:0,turns:0,farTurns:0,farBreak:0,evap:0,
   flood:0,flat:0,fan:[0,0,0],flatDen:0,lastBreak:0,lastFlood:0,recovery:0,recovered:0,stress:0,damage:0,exchange:0,drain:0,head:0,gates:[],split:0,farSplit:0,opened:0,maxWays:1,duration:0,age:0,cutStart:0,progress:0,release:0})
  if(b.down<0||b.size<12){profiles.push(null);continue}
  let passes=new Map(),q=[i],levels=[],sum=0,prefix=[],low=Infinity
  floor[i]=z
  while(q.length){
   let m=0
   for(let a=1;a<q.length;a++)if(floor[q[a]]<floor[q[m]])m=a
   let j=q[m];q[m]=q[q.length-1];q.pop()
   levels.push(floor[j]);sum+=floor[j];prefix.push(sum)
   for(let k=j*4;k<j*4+4;k++){
    let l=next[k],pass=max(floor[j],bed[l])
    if(id[l]===r){
     if(pass<=z+1.35&&floor[l]===Infinity){floor[l]=pass;prev[l]=j;q.push(l)}
    }else if(id[l]<r&&id[l]!==b.down&&!sea[l]&&pass-z>.025&&pass-z<1.25&&bed[groups[id[l]].root]<z+.01){
     if(!(passes.get(id[l])?.pass<=pass))passes.set(id[l],{pass,out:l,lip:j,to:id[l],vol:0,work:0,share:0,open:0})
     if(pass>=low)continue
     low=pass;b.alt=l;b.lip=j;b.sill=pass
    }
   }
  }
  b.gates=[...passes.values()].sort((a,b)=>a.pass-b.pass).slice(0,3)
  for(let e of b.gates){
   let path=[e.out];for(let v=e.lip;v>=0;v=prev[v])path.push(v)
   e.path=path.reverse()
  }
  profiles.push({levels:Float32Array.from(levels),prefix:Float64Array.from(prefix)})
 }
 B.pool=i=>floor[i]===Infinity||!groups[id[i]].lake?0:max(0,groups[id[i]].stage-floor[i])
 // Floodplain weights use the precomputed drainage area and height above the outlet.
 const flat=new Uint8Array(n)
 for(let i=0;i<n;i++)if(!sea[i]){
  const g=groups[id[i]]
  flat[i]=Math.round(255*min(1,B.weight[i]/4)/(1+10*max(0,bed[i]-bed[g.root])))
  if(i===g.root)flat[i]=255
  g.flatDen+=flat[i]
 }
 B.flood=i=>flat[i]?groups[id[i]].flood*flat[i]/groups[id[i]].flatDen:0
 B.fan=i=>flat[i]?groups[id[i]].flat*flat[i]/groups[id[i]].flatDen:0
 B.weather=(b,t)=>{
  // Paired flux on an aquifer link. This uses the geological adjacency even after avulsion.
  if(b.alt>=0){
   const d=groups[id[b.alt]],delta=b.store/b.size-d.store/d.size+.002*(S.orig[b.root]-S.orig[d.root])
   const v=min(b.store,max(-d.store,delta*min(b.size,d.size)*.0035*(b.primary===d.rank?1.45:1)))
   b.store-=v;d.store+=v;b.exchange+=v;d.exchange-=v
  }
  if(b.lastFlood){
   const depth=b.flood*255/b.flatDen
   if(depth>.026){
    let loss=b.cov*min(.035,depth*.045)
    b.cov-=loss;b.damage+=loss
   }else if(b.damage>0){
    let grow=min(b.damage,.00012+.003*min(.8,b.soil/b.size)*min(1,b.flat*4))
    b.cov+=grow;b.damage-=grow;b.recovery+=grow
    if(!b.recovered&&b.recovery>.015)b.recovered=t
   }
  }
 }
 B.stage=(b,flow,t)=>{
  const p=profiles[b.rank]
  if(!p)return flow
  const z=S.orig[b.root],scale=.32+.05*Math.sqrt(b.size)
  let height=(b.bar[1]*.58+b.bar[2]*.91+b.bar[0]*.14)/scale
  b.scour*=.996
  let dam=min(1.15,max(0,height-.055-b.scour)),prior=b.lake
  if(!dam&&!prior&&!b.duration&&b.down===b.old){b.stage=z;b.dam=0;b.work*=.96;return flow}
  if(!b.start&&dam>0)b.start=t
  const far=!mask[b.root]&&!mask[b.original]&&(b.alt<0||(!mask[b.alt]&&!mask[b.lip]))
  // Only high unit discharge over a saturated obstruction cuts through the bar.
  const head=flow/(.07+.0019*b.size)
  b.work=.988*b.work+max(0,head-.62)*min(1,prior/(.035*b.size))*(.003+dam*.012)
  const breach=!b.duration&&prior>.12&&dam>.035&&b.work>.42+.22*b.cov+.125*S.rock[b.root]
  b.release=0
  if(breach){
   S.wake?.(b.root,'breach');S.wake?.(b.original,'breach');S.wake?.(groups[b.old].root,'breach')
   b.work=0;b.lastBreak=t;b.failures++;if(far)b.farBreak++
   b.duration=min(26,max(7,Math.ceil(6+Math.sqrt(prior)/(.26+dam))))
   b.cutStart=dam;b.age=0;b.drain=0;b.remote=far&&!mask[groups[b.old].root]
  }
  const cutting=b.duration>0
  if(cutting){
   let x=++b.age/b.duration;b.progress=x*x*(3-2*x)
   const d=groups[b.old]
   for(let k=0;k<3;k++){
    let u=b.bar[k]*min(.92,[.50,.43,.36][k]*(.2+b.progress))
    let dep=u*[.31,.62,.83][k]
    b.bar[k]-=u;d.fan[k]+=dep;d.flat+=dep;d.m[k]+=u-dep
   }
   dam=b.cutStart*(1-b.progress)
   if(x>=1){b.duration=0;b.scour=min(.62,.1+b.cutStart*.65);b.work=0}
  }
  b.dam=dam
  const crest=b.crest=min(z+dam,b.sill)
  let {levels:L,prefix:P}=p,k=b.area
  while(k<L.length&&L[k]<crest)k++
  while(k&&L[k-1]>=crest)k--
  b.area=k;b.capacity=k?crest*k-P[k-1]:0
  let wet=min(k,prior/max(.012,b.stage-z)*1.8)
  let evap=min(prior,wet*max(.00013,.00047+.000046*b.temp*32+.00022*B.sun))
  b.evap+=evap;S.air+=evap
  let seep=min((prior-evap)*(.003+.004*S.thick[b.root]),max(0,b.size*.38-b.store)*.02)
  b.store+=seep;b.seep+=seep
  let v=prior-evap-seep+flow
  b.lake=min(v,b.capacity)
  let out=v-b.lake
  if(prior>0&&!b.lake)b.dried++
  if(cutting){
   const d=groups[b.old],pulse=min(out,.88*max(0,prior-b.lake-evap-seep)+flow*.45*b.progress)
   if(pulse>0){
    const m=d.m.map((v,k)=>min(v*.4,pulse*[.032,.048,.02][k]))
    for(let k=0;k<3;k++)d.m[k]-=m[k]
    B.pour(b.original,pulse,m)
   };out-=pulse;d.lastFlood=t;d.recovery=0;d.recovered=0
   b.drain+=pulse;b.release=pulse
   B.breakEvent?.(b,d,t)
  }
  b.peak=max(b.peak,b.lake)
  if(!b.lake)b.stage=z
  else if(b.lake>=b.capacity-1e-12)b.stage=crest
  else{
   let a=1,h=k
   while(a<h){let j=(a+h)>>1;if(L[j]*j-P[j-1]<=b.lake)a=j+1;else h=j}
   b.stage=(b.lake+P[a-1])/a
  }
  let to=b.down
  if(crest>=b.sill&&out>1e-9&&b.lake>0)to=id[b.alt]
  if(crest<b.sill-.008||!dam)to=b.old
  if(to!==b.down){
   b.down=to;b.out=to===b.old?b.original:b.alt;b.change=t;b.turns++
   if(far)b.farTurns++
  }
  if(b.down!==b.old)b.spill+=out
  return out
 }
}
