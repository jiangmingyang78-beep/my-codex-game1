import {retreat} from './escape.js'
import {riverStride,ecoStride} from './rhythm.js'
import {routing} from './river.js'
import {spillways} from './drainage.js'
import {attach} from './pages.js'
import {heights} from './resources.js'
export const W=448,H=324,N=W*H,X=i=>i%W,Y=i=>i/W|0
const {max,min,sin,cos,hypot,abs,floor,round}=Math,unit=x=>max(0,min(1,x)),mix=(a,b,t)=>a+(b-a)*t
const names=['草甸','阔叶林','稀树草原','沙丘','红岩荒漠','针叶林','雪原','高山裸岩','湿地','沙滩','棕榈林','绿洲','水域']
const strata=['花岗岩','砂岩','页岩','玄武岩']
export function create(seed,warm=110,source=null,height=324){
const W=source?.width??448,H=source?.height??height,N=W*H,X=i=>i%W,Y=i=>i/W|0
seed=seed>>>0
const S={W,H,N,X,Y,seed,t:0,air:N*.23,nearChanges:0,farUpdates:0,crossWater:0,crossSed:0,hiddenWear:0,farGrowth:0,animals:[],dx:0,dy:0}
const arr=()=>new Float64Array(N)
for(let k of 'bed orig biome heat temp rain humidity rock initial thick sea grass tree shrub reed food mud fire dead humus seedbank moist wind water soil gw snow sed flux fx fy wear seen random'.split(' '))S[k]=['sea','rock','initial','biome'].includes(k)?new Uint8Array(N):k==='seen'?new Uint32Array(N):['bed','orig','water','food'].includes(k)?arr():new Float32Array(N)
const {bed:z,orig,biome,heat,temp,rain,humidity:U,rock,initial,thick,sea,grass,tree,shrub,reed,food,mud,fire,dead,humus,seedbank,moist,wind,water:h,soil,gw,snow,sed,flux,fx,fy,wear,seen,random,animals}=S
const next=S.next=new Int32Array(4*N)
const chunks=S.chunks=[],chunk=S.chunk=new Uint16Array(N)
function hash(x,y,k=0){
 let a=Math.imul(x,1597334677)^Math.imul(y,3812015801)^Math.imul(k,19349663)^seed
 a=Math.imul(a^(a>>>16),0x7feb352d);a=Math.imul(a^(a>>>15),0x846ca68b)
 return ((a^(a>>>16))>>>0)/4294967296
}
function noise(x,y,s,k){
 x/=s;y/=s;let i=floor(x),j=floor(y),a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b)
 return mix(mix(hash(i,j,k),hash(i+1,j,k),a),mix(hash(i,j+1,k),hash(i+1,j+1,k),a),b)
}
const data=heights(seed),angle=hash(6,3)*Math.PI
for(let y=0;y<H;y+=16)for(let x=0;x<W;x+=16){
 let c={x,y,id:chunks.length,last:0,near:true,cells:[]};chunks.push(c)
 for(let b=y;b<min(H,y+16);b++)for(let a=x;a<min(W,x+16);a++){chunk[a+b*W]=c.id;c.cells.push(a+b*W)}
}
for(let i=0;i<N;i++){
 let x=X(i),y=Y(i),k=4*i,q
 next[k]=x?i-1:i;next[k+1]=x<W-1?i+1:i;next[k+2]=y?i-W:i;next[k+3]=y<H-1?i+W:i
 random[i]=hash(x,y,322)
 if(source){
  sea[i]=source.sea[i];biome[i]=sea[i]?12:source.B[i]
  z[i]=sea[i]?-.8:Math.max(.025,source.H[i]*.48-(biome[i]===12?.4:0))
  temp[i]=source.T[i];U[i]=unit(source.U[i])
  initial[i]=Math.floor(noise(x,y,17,21)*4);thick[i]=.07+.56*noise(x,y,11,22);q=random[i]
 }else if(data){
  const u=x*167/(W-1),v0=y*121/(H-1),j=round(u)+168*round(v0),n=168*122
  let v=data[2*n+j];biome[i]=v%16;sea[i]=(v>>4)&1;initial[i]=v>>5;temp[i]=(data[3*n+j]-100)/100;U[i]=data[4*n+j]/255;thick[i]=data[5*n+j]/255;q=data[6*n+j]/255
  const ht=k=>((data[2*k]+256*data[2*k+1])<<16>>16)/500
  let m=Math.min(166,floor(u))+168*Math.min(120,floor(v0)),du=u-m%168,dv=v0-floor(m/168)
  let zc=mix(mix(ht(m),ht(m+1),du),mix(ht(m+168),ht(m+169),du),dv)
  z[i]=sea[i]?min(-.01,zc):max(.025,zc)
 }else{
  let a=x*.375-84+20*(noise(x,y,25,1)-.5),b=y*122/324-61+14*(noise(x,y,16,2)-.5)
  let r=hypot(a/74,b/53),m=a*cos(angle)+b*sin(angle),p=b*cos(angle)-a*sin(angle)
  let base=4.7-5.8*r*r+4.1*(noise(x,y,22,3)-.5)+1.65*(noise(x,y,8,4)-.5)+.51*(noise(x,y,3,5)-.5)
  let ridge=unit(1-abs(p+sin(.113*m)*4+10*(noise(x,y,9,8)-.5))/(10+12*noise(x,y,23,7)))
  z[i]=max(-6,base+unit(base/3)*unit(1.6-r*1.8)*ridge**2*(15+24*noise(x,y,8,9)+10*noise(x,y,3,11)))
  sea[i]=+(z[i]<=0);let t=temp[i]=1.16-.83*y/H-.039*z[i]+.32*(noise(x,y,18,13)-.5)
  let u=U[i]=unit(.52+1.28*(noise(x,y,22,14)-.5)+.62*(noise(x,y,7,16)-.5)-.14*(t-.5))
  biome[i]=sea[i]?12:z[i]>18||t<.06?6:z[i]>10?7:z[i]<.38?u>.68?8:9:u<.25?z[i]>3?4:3:u<.4?noise(x,y,5,19)>.81?11:2:u>.66?t>.82?10:t<.46?5:1:0
  initial[i]=(floor(noise(x,y,17,21)*6+z[i]*.125)+4)%4;thick[i]=.07+.56*noise(x,y,11,22);q=random[i]
 }
 orig[i]=z[i];rock[i]=initial[i];h[i]=sea[i]?max(0,-z[i]):0
 if(!sea[i]){
  soil[i]=.075+.15*U[i];gw[i]=.14+.27*U[i];snow[i]=temp[i]<.13?.85:0
  grass[i]=unit(2.3*temp[i])*U[i];shrub[i]=grass[i]*.26
  tree[i]=grass[i]*(q>.71);food[i]=.23
 }
}

S.outlets=spillways(z,sea,next,W);orig.set(z)
const load=S.load=[null,null,null],loose=S.loose=new Array(Math.ceil(N/32))
S.mass=(i,k)=>loose[i>>5]?.[3*(i&31)+k]??0
S.addMass=(i,k,u)=>{if(u)(loose[i>>5]??=new Float64Array(96))[3*(i&31)+k]+=u}
S.exc=[0,0,0];S.cross=[0,0,0];S.carry=[0,0,0];S.bank=0
const B=S.B=routing(S,spillways(z,sea,next,W,true),W,H)
function budget(){
 let water=S.air+B.ocean,solid=B.bedDelta,m=B.seaFloor.slice()
 for(let a of animals)water+=a.load
 for(let a of B.land.buds.values()){water+=a.v;for(let k=0;k<3;k++){solid+=a.m[k];m[k]+=a.m[k]}}
 for(let a of B.land.ox.values())water+=a.v
 for(let a of B.wave.values())for(let k=0;k<3;k++){solid+=a.m[k];m[k]+=a.m[k]}
 for(let b of B.groups){
  water+=b.soil+b.snow+b.store+b.v+b.inlet+b.pass+b.lake+b.flood
  for(let k=0;k<3;k++){m[k]+=b.m[k]+b.bar[k]+b.fan[k];solid+=b.m[k]+b.bar[k]+b.fan[k]-b.erosion[k]}
 }
 for(let c of B.active)for(let i of chunks[c].cells)if(B.id[i]>=0){
   water+=h[i];for(let k=0;k<3;k++){m[k]+=load[k][B.slot(i)];solid+=load[k][B.slot(i)]}
 }
 for(let k=0;k<3;k++){solid+=B.seaFloor[k];m[k]+=S.localDep[k]}
 return {water,solid,m}
}
S.localDep=[0,0,0];S.budget=budget;S.init=budget()
S.delta=()=>{let b=budget();return [b.water-S.init.water,b.solid,...b.m.map((v,k)=>v-S.exc[k])]}
function tick(auto=true){++S.t
 if(!S.eco)B.advance(S.t) // identical warm-up and spawn conditions
 else if((S.t-S.start)%riverStride===0)B.advance(S.start+(S.t-S.start)/riverStride)
 S.quench()
 if(S.eco && (S.t-S.start)%ecoStride===0)S.ecoStep();if(auto&&S.t%9===0)animals.forEach((a,n)=>{if(a.auto)wander(n)});S.quench()}
S.quench=()=>{
 if(S.env)for(const i of S.eco.burning)if(fire[i]&&S.env.ignition(i)){S.eco.stock.flame(i,0);S.eco.heat[i]=0}
}
S.tick=tick;S.open=store=>attach(S,store)
S.apply=(i,tool)=>{
 if(i<0||i>=N||!seen[i])return false
 if(tool===1){if(!S.env||S.env.ignition(i))return false
  S.eco.stock.flame(i,1,true);return true}
 for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
  let j=i+x+W*y;if(j<0||j>=N||abs(X(j)-X(i))>4)continue
  let v=min(S.air,max(0,.62-.15*hypot(x,y)));B.inject(j,v);S.air-=v;if(v>0)S.wake?.(j,'rain')
 }
 S.quench();return true
}
S.reveal=(i,r=9)=>{for(let y=max(0,Y(i)-r-2);y<=min(H-1,Y(i)+r+2);y++)for(let x=max(0,X(i)-r-2);x<=min(W-1,X(i)+r+2);x++){
 let j=x+y*W;if(hypot(X(i)-x,Y(i)-y)+.12*max(0,z[j]-z[i])<r+sin(x*.7)+cos(y*.55)&&!seen[j])seen[j]=S.t+1
}}
S.cost=(n,i,j)=>{
 const E=S.env,dx=X(j)-X(i),dy=Y(j)-Y(i)
 const s=E?E.grade(i,j):z[j]-z[i]
 const [ax,ay,lift]=E?E.air(i,n===2?(animals[2].alt??2.4):0):[wind[i],0,0]
 const [u,v]=E?E.flow(i):[fx[i],fy[i]]
 const w=ax*dx+ay*dy,flow=dx*u+dy*v
 const hazard=E ? E.burning(j)*.7+.16*S.eco.mud[j]-.08*w : 0
 if(n<2&&(abs(s)>2.6||(!n&&(sea[j]||B.depth(j)>.24))))return Infinity
 return max(.45,n===2?1-.26*w-.16*unit(w*s)-.12*lift:1+hazard+max(0,s)*.48+tree[j]*.29+(n?(.52*(B.depth(j)<.024)-flow*2):B.depth(j)*3+mud[j]*.42))
}
S.move=(n,j)=>{
 let a=animals[n],i=a.i
 if(!isFinite(S.cost(n,i,j)))return false
 S.eco?.stock.begin()
 S.pages?.track(i,n);S.contact?.(n,j,i);a.prev=i;a.i=j;a.when=S.t;a.trail.push(i);if(a.trail.length>12)a.trail.shift()
 if(i!==j)a.angle=Math.atan2(Y(j)-Y(i),X(j)-X(i))
 a.thirst=unit(a.thirst+.052);a.energy=unit(a.energy-.032+(i===j?.22:0))
 for(let k=4*j;k<4*j+4;k++)if(B.depth(next[k])>.027){a.thirst=0;a.spring=j}
 if(!n){
  seedbank[j]=unit(seedbank[j]+a.seed);a.seed=0
  if(S.eco&&!fire[j]&&B.depth(j)<.14)S.eco.stock.ask(j,S.eco.mat.options(['graze','browse']),.095,'player:deer',(_,eat)=>{a.seed=eat*4;a.energy=unit(a.energy+eat*.49)})
  mud[j]=S.env?S.env.soil(j):moist[j]}
 else{
  if(S.eco)S.eco.stock.ask(j,['aquaticFood','remains'],.06,'player:'+n,(_,eat)=>{a.energy=unit(a.energy+eat*.49)})
  else{let eat=min(food[j],.06);food[j]-=eat;a.energy=unit(a.energy+eat*.49)}
  if(n===1){B.inject(j,a.load);a.load=B.id[j]<0?0:min(.012,h[j]);h[j]-=a.load}}
 S.eco?.stock.commit()
 if((n?food[j]:grass[j])>.52)a.patch=j
 S.reveal(j,n===2?12:8);S.quench();return true
}
function wander(n){
 if(B.wave.size||animals[n].safe){
  const goal=retreat(S,animals[n],n)
  if(goal>=0){if(goal!==animals[n].i)S.move(n,goal);return}
 }
 let a=animals[n],i=a.i,best=-1e9,to=i,goal=a.thirst>.56?a.spring:a.energy<.48?a.patch:-1
 if(S.t%90===0||a.refuge===undefined){
  let best=0;a.refuge=-1
  a.memory??=[]
  for(let v of a.memory){
   let b=B.groups[v.rank],dist=hypot(X(b.root)-X(i),Y(b.root)-Y(i))
   if(dist<10)v.quality=b.lake>.12&&b.flood<.15?1:-1
   v.quality*=.84
  }
  for(let b of B.groups)if(b.lake>.25){
   let j=b.down!==b.old?b.out:b.root,d=hypot(X(j)-X(i),Y(j)-Y(i))
   let value=min(1,b.lake/3)*(n===0?b.cov:1)-d/64
   value+=.3*(a.memory.find(v=>v.rank===b.rank)?.quality||0)-min(1,b.flood)
   if(d<10&&!a.memory.some(v=>v.rank===b.rank)){a.memory.push({rank:b.rank,quality:1});if(a.memory.length>6)a.memory.shift()}
   if(value>best){best=value;a.refuge=j}
  }
 }
 if(a.refuge>=0&&hypot(X(i)-X(a.refuge),Y(i)-Y(a.refuge))>3)goal=a.refuge
 for(let k=0;k<=4;k++){
  let j=k===4?i:next[4*i+k],cost=S.cost(n,i,j);if(!isFinite(cost)&&j!==i)continue
  let water=0;for(let b=4*j;b<4*j+4;b++)water=max(water,B.depth(next[b]))
  let score=!n?grass[j]*(3-a.energy)+unit(water*24)*a.thirst*4-mud[j]-reed[j]:n===1?2.6*unit(B.depth(j)*16)+food[j]*2.5-.4*flux[j]:(S.env?S.env.air(j,a.alt??2.4)[2]:0)+food[j]
  if(n<2){
   if(a.patch!=null&&(B.depth(a.patch)>.22&&!n||fire[a.patch]>.05)){a.patch=i;a.relocated=(a.relocated||0)+1}
   if(B.id[j]<0&&!sea[j])score+=n?.34*reed[j]:.45*grass[j]
  }
  score-=.04*abs(heat[j]-(17+5*sin(S.t*.012+seed)))+(S.env?S.env.burning(j):fire[j])*3+cost*.4
  if(goal>=0)score-=.57*hypot(X(j)-X(goal),Y(j)-Y(goal))
  score+=hash(j,S.t,n)*.52-1.41*a.trail.includes(j)+(i===j&&a.energy<.24?2.5:0)
  if(score>best){best=score;to=j}
 }
 S.move(n,to)
}
for(let t=0;t<warm;t++)tick(false)
for(let i=0;i<N;i++)h[i]=B.depth(i)-B.pool(i)-B.flood(i)
let best=-1e6,otter=0,deer=0
for(let i=0;i<N;i++){
 if(sea[i]||h[i]>.022||z[i]>9)continue
 for(let k=i*4;k<i*4+4;k++){
  let j=next[k];if(sea[j]||h[j]<.036)continue
  let score=unit(flux[j]*12)*2+grass[i]+min(h[j],.25)*3+random[i]*.65-.07*z[i],wet=0
  for(let a=-7;a<=7;a++)for(let b=-7;b<=7;b++){
   let u=i+a*W+b;if(u<0||u>=N)continue
   if(h[u]>.032&&!sea[u])wet++;if(sea[u])score-=.041
   if(tree[u]>.23)score+=.009
  }
  score+=min(60,wet)*.053-max(0,wet-82)*.023
  if(score>best){deer=i;otter=j;best=score}
 }
}
if(!deer){deer=sea.findIndex((v,i)=>!v&&h[i]<.24);otter=deer}
S.dx=X(deer);S.dy=Y(deer)
let preferred=-10
for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++){
 let j=deer+y*W+x;if(j<0||j>=N||abs(X(j)-S.dx)>6||h[j]<.045||hypot(x,y)<3||hypot(x+5,y-3)<3)continue
 let score=min(.4,h[j])-abs(hypot(x,y)-4.8)*.16-.12*abs(z[j]+h[j]-z[deer])-.11*y
 if(score>preferred){otter=j;preferred=score}
}
let eagle=min(H-1,S.dy+3)*W+max(0,S.dx-5)
for(let i of [deer,otter,eagle])animals.push({i,prev:i,when:0,load:0,energy:1,thirst:.14,seed:0,trail:[],spring:otter,patch:deer,auto:true,angle:0,ap:6,path:[]})
B.sync();for(let k=0;k<65;k++)tick(false);
let score=-Infinity,wetSpot=-Infinity
for(let y=-11;y<=11;y++)for(let x=-11;x<=11;x++){
 let i=deer+y*W+x
 if(!B.mask[i]||sea[i])continue
 let value=grass[i]-.04*hypot(x,y)+.5*unit(15*max(...Array.from(next.slice(i*4,i*4+4),j=>h[j])))
 if(h[i]<.023&&value>score){score=value;animals[0].prev=animals[0].i=i;S.dx=X(i);S.dy=Y(i)}
 let v=unit(h[i]*9)-.036*hypot(x-4,y+2)
 if(v>wetSpot){wetSpot=v;animals[1].prev=animals[1].i=i}
}
B.sync();S.reveal(deer,19);for(let j=0;j<N;j++)if(seen[j])seen[j]=1
S.bank=0;S.slides=0;S.runoff=0;S.cross.fill(0);S.carry.fill(0);S.start=S.t;S.hiddenWear=S.nearChanges=S.farGrowth=S.crossWater=S.crossSed=S.farUpdates=0
return S
}
