// Fixed storage domain B.id<0; S.sea and S.biome track actual habitat.
export function shelf(S,B){
 const {X,Y,next,bed,orig,sea}=S,{id}=B,{max,min,abs}=Math
 const L=B.land
 Object.assign(L,{shore:new Map(),buds:new Map(),emerge:0,drown:0,forks:0,deepFork:0})
 function feed(i,v,m,origin,generation){
  let z=B.land.buds.get(i)
  if(!z){z={v:0,m:[0,0,0],origin,generation};B.land.buds.set(i,z)}
  z.v+=v
  for(let k=0;k<3;k++)z.m[k]+=m[k]
 }
 B.estuary=(i,v,m)=>{
  if(v<.012||orig[i]<-.72){B.ocean+=v;for(let k=0;k<3;k++)B.seaFloor[k]+=m[k];return}
  feed(i,v,m,i,0)
 }
 B.mouth=(i,k,u)=>{B.seaFloor[k]+=u}
 B.estep=t=>{
  let a=B.land,old=a.buds;a.buds=new Map()
  for(let [i,z] of old){
   const x=X(z.origin),y=Y(z.origin),r=abs(X(i)-x)+abs(Y(i)-y),v=z.v
   let f=a.shore.get(i)
   if(!f){f={flow:0,age:0,level:0,t:0};a.shore.set(i,f)}
   f.t=t;f.flow=v;f.level=z.generation
   for(let k=0;k<3;k++){
    let dep=min(max(0,.105-bed[i]),z.m[k]*[.24,.55,.83][k]/(1+.22*v))
    let lift=min(S.mass(i,k),max(0,v-.62)*[.00017,.000095,.000035][k])
    B.place(i,k,dep-lift);z.m[k]+=lift-dep
   }
   a.fans.set(i,bed[i]-orig[i])
   if(bed[i]>.003&&sea[i]){sea[i]=0;S.biome[i]=9;S.water[i]=0;f.age=0;a.emerge++}
   if(!sea[i]&&bed[i]<-.002){sea[i]=1;S.biome[i]=12;S.grass[i]=S.reed[i]=S.shrub[i]=0;a.drown++}
   let j1=-1,j2=-1,w1=0,w2=0
   if(r<6&&v>.006&&bed[i]>-.55){
    for(let k=4*i;k<4*i+4;k++){
     let j=next[k]
     if(id[j]>=0||abs(X(j)-x)+abs(Y(j)-y)!==r+1)continue
     let w=1/(.07+max(0,bed[j]-.42*bed[i])+.74*abs(min(0,bed[j]))+.055*S.random[j])
     if(w>w1){w2=w1;j2=j1;w1=w;j1=j}
     else if(w>w2){w2=w;j2=j}
    }
   }
   let split=j2>=0&&v>.035&&w2>.28*w1&&bed[i]>-.19&&z.generation<3
   f.left=j1;f.right=split?j2:-1
   if(j1<0){B.ocean+=v;for(let k=0;k<3;k++)B.seaFloor[k]+=z.m[k];continue}
   if(split){
    f.share=w2/(w1+w2);a.forks++;a.deepFork=max(a.deepFork,z.generation+1)
    let m=z.m.map(c=>c*f.share)
    feed(j2,v*f.share,m,z.origin,z.generation+1)
    for(let k=0;k<3;k++)z.m[k]-=m[k]
   }
   feed(j1,split?v*(1-f.share):v,z.m,z.origin,z.generation+(split?1:0))
  }
  if(t%12===0)for(let [i,f] of a.shore)if(!sea[i]){
   let d=B.depth(i);f.age=d>.045?max(0,f.age-16):f.age+12
   S.biome[i]=f.age>95?8:9;S.moist[i]=min(1,.32+d*8)
   S.reed[i]=min(.8,f.age*.002);S.grass[i]=min(.72,max(0,f.age-75)*.0016)
   S.shrub[i]=min(.45,max(0,f.age-300)*.00074);S.eco?.mat.renew(S.grass[i]*.6-S.food[i]);S.food[i]=S.grass[i]*.6
  }
 }
}
