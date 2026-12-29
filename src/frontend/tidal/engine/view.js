import {screen} from './screen.js'
import {poses} from './poses.js'
import {grassHeight} from './environment.js'
import {surface as drawSurface} from './skin.js'
import {wildlife} from './wildlife.js'

import {software,linearByte,fastRGB} from './cpu.js'
import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {model as modelBytes} from './resources.js'
import {W,H,N,X,Y} from './world.js'
export function travelFraction(a,time){
 return Math.max(0,Math.min(1,(time-a.when)/(a.auto?6:2)))
}
export async function view(S,cv){
const {W,H,N,X,Y}=S
const {seed,bed,grass,tree:forest,reed,soil,flux,shrub,snow,animals,seen,rock,wear,biome}=S
const {min,max,sin,cos,abs,round,floor}=Math,V=(...a)=>new T.Vector3(...a)
const E=S.env,water=new Float64Array(N)
const mixRGB=(a,b,t)=>{
 t=max(0,min(1,t));let f=1-t
 return ((f*(a>>16)+t*(b>>16))<<16)|((f*((a>>8)&255)+t*((b>>8)&255))<<8)|(f*(a&255)+t*(b&255))
}
function haze(i){
 let w=S.B.wave.get(i)
 return w?min(1,(w.m[0]+w.m[1]*.72+w.m[2]*.32)*15/max(.007,w.v)):0
}
const scene=new T.Scene(), cam=new T.OrthographicCamera(-23,23,13.8,-13.8,.1,300),cube=new T.BoxGeometry(),b=new T.InstancedMesh(cube,new T.MeshBasicMaterial(),95000)
scene.add(b)
const layered=W===80||!!S.eco.balance
const query=layered&&cv.ownerDocument?new URLSearchParams(location.search):null
const lab=query?.get('lab')
const gl=lab==='worker'?screen(cv,query.has('probe'),!!S.eco.balance):lab==='reference'&&query.has('probe')?cv.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true}):null
const R=software(cv,gl),motion=poses()
const gltf=new GLTFLoader()
let atlas
atlas=await Promise.all([0,1,2].map(async (s,a)=>{
let glb=await gltf.parseAsync(modelBytes('actor-'+s),'')
let model=glb.scene,mixer=new T.AnimationMixer(model),bones=[]
model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}if(o.isBone&&/wrist|shoulder/.test(o.name)){o.userData.rest=o.quaternion.clone();bones.push(o)}})
model.scale.setScalar([1.5,1.52,1.13][a]);scene.add(model);mixer.clipAction(glb.animations[0]).play();return {model,bones,mixer}
}))
// Three starts all instance matrices at identity. Only six values change.
const matrices=b.instanceMatrix.array,linear=new Map()
b.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*b.instanceMatrix.count),3)
const colours=b.instanceColor.array
function put(x,y,z,dx,dy,dz,color,l=1){
if(b.count>=95000||dz<=0)return
const n=b.count++,j=n*16,k=n*3
matrices[j]=dx;matrices[j+5]=dz;matrices[j+10]=dy
matrices[j+12]=x;matrices[j+13]=z+dz/2;matrices[j+14]=-y
if(typeof color==='number'&&fastRGB()){
 const v=Math.floor(color)
 colours[k]=linearByte[v>>16&255]*l;colours[k+1]=linearByte[v>>8&255]*l;colours[k+2]=linearByte[v&255]*l
 return
}
let rgb=linear.get(color)
if(!rgb){rgb=new T.Color(color);if(linear.size<1024)linear.set(color,rgb)}
colours[k]=rgb.r*l;colours[k+1]=rgb.g*l;colours[k+2]=rgb.b*l
}
// Only submitted columns can hide their neighbours. Zero denotes a missing cell.
const columns=new Int32Array(N),submitted=new Uint32Array(N)
let submittedCount=0
const ground=new Int32Array(b.instanceMatrix.count)
b.userData.terrain={columns,ground,W,capped:true,layered}
function column(i,x,y,bottom,size,top,color,light){
 if(b.count>=ground.length||top<=bottom)return
 ground[b.count]=i+1
 submitted[submittedCount++]=i
 columns[i]=b.count+1
 put(x,y,bottom,size,size,top-bottom,color,light)
}
const wild=await wildlife(S,scene,put)
let rnd=i=>{let v=sin(i*2.412+seed)*47189;return v-floor(v)}

const h=new Float32Array(N),eros=new Float32Array(N)
const ix=(x,y)=>x+W*y,ht=z=>round(z*5)*.11,limit=(a,b,x)=>min(b,max(a,x))
const rockColors=[[0x9095a1,0xc2c7c7,0x656777],[0xca763e,0xffc778,0x974228],[0x77727c,0xafa49d,0x484659],[0x454959,0x726e78,0x303143]]
const ray=new T.Raycaster()
function pick(x,y){
 ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),cam)
 const {origin:o,direction:d}=ray.ray
 for(let t=20;t<218;t+=.125){
  let u=round(o.x+d.x*t),v=round(-o.z-d.z*t)
  if(u<0||u>=W||v<0||v>=H)continue
  let i=u+W*v;if(o.y+d.y*t<=h[i]+water[i]*.55+.11)return i
 }
 return -1
}
// Bed, fan and erosion change on river steps. Depth remains live.
let sample
const fans=new Float64Array(N),heightAt=new Float64Array(N).fill(-1)
// Water may change between river ticks through rain or animal transfers.
const depthAt=new Float64Array(N).fill(-1)
let transition=S.B.transitions,revision=S.waterRevision
let regionTime=-1,regionLand=null
const first=new Int32Array(H).fill(W),last=new Int32Array(H).fill(-1)
// A remote tracking view has no loaded detail page. This temporary node
// is consumed synchronously for one cell and never escapes to the world.
const fallback={crown:0,facets:[0,0,0,0],phase:0,sprigs:[[.2,.1],[-.2,.25],[0,-.2]]}
function draw({preview=false,cut=0,animate=false,stampTime=0,smooth=false,reduced=false,flashes=true,photo=null,cx=S.dx,cy=S.dy,zoom=36,phi=.97,theta=-.24,aspect=1.667,t=S.t*4,sel=-1,show=false,mode=0,inspect=null,focus=null,hover=-1}={}){
if(reduced)t=S.start*4
 const center=round(cx)+round(cy)*W
 const z0=photo!==null?round(bed[center]*5)*.11+(E.depth(center)>.026?E.depth(center)*.55+.1:0)+photo-1:focus?max(0,(bed[center]+E.depth(center))*.55)+(focus.z||0)-.49:max(0,bed[center]*.55)
 cam.left=-(cam.right=zoom/2);cam.bottom=-(cam.top=zoom/(aspect*2))
 cam.position.set(cx+110*sin(theta)*cos(phi),z0+1+110*sin(phi),-cy+110*cos(theta)*cos(phi))
 cam.lookAt(cx,z0+1,-cy);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 ground.fill(0,0,b.count);while(submittedCount)columns[submitted[--submittedCount]]=0
 b.count=0
 const active=animals.map(a=>{
 let f=travelFraction(a,S.t+(S.phase||0))
 return [X(a.prev)*(1-f)+X(a.i)*f,Y(a.prev)*(1-f)+Y(a.i)*f]})
 let radius=min(170,zoom*.56+zoom*.5/aspect/sin(phi)+12)
 let xmin=max(0,floor(cx-radius)),xmax=min(W-1,round(cx+radius)),ymin=max(0,floor(cy-radius)),ymax=min(H-1,round(cy+radius))
 const riverTime=S.B.time
 const changed=transition!==S.B.transitions||revision!==S.waterRevision||regionLand!==S.B.land
 if(changed){transition=S.B.transitions;revision=S.waterRevision;depthAt.fill(-1)}
 if(regionLand!==S.B.land)heightAt.fill(-1)
 if(changed||regionTime!==riverTime){
  regionTime=riverTime;regionLand=S.B.land;first.fill(W);last.fill(-1)
 }
 function project(i){
 if(depthAt[i]!==riverTime){water[i]=E.depth(i);depthAt[i]=riverTime}
 if(heightAt[i]===S.B.time)return
 heightAt[i]=S.B.time
 let b=S.B.groups[S.B.id[i]],dz=b?(b.bar[0]+b.bar[1]+b.bar[2]-b.erosion[0]-b.erosion[1]-b.erosion[2])/b.size:0
 fans[i]=S.B.fan(i);dz+=min(.38,fans[i])
 h[i]=ht(bed[i]+dz);eros[i]=bed[i]+dz-S.orig[i]
 }
 // Retain one contiguous verified interval per row. A disjoint jump
 // replaces it instead of treating the unvisited gap as current.
 const left=max(0,xmin-10),right=min(W-1,xmax+10)
 for(let y=max(0,ymin-10);y<=min(H-1,ymax+10);y++){
  const lo=first[y],hi=last[y],row=y*W
  if(left>hi||right<lo){
   for(let x=left;x<=right;x++)project(row+x)
   first[y]=left;last[y]=right
  }else{
   for(let x=left;x<lo;x++)project(row+x)
   for(let x=hi+1;x<=right;x++)project(row+x)
   first[y]=min(left,lo);last[y]=max(right,hi)
  }
 }
 for(let a of animals)project(a.i)
 const tangent=Math.tan(phi)
 const ct=cos(theta),st=sin(theta),sp=sin(phi),cp=cos(phi)
 for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
 let i=ix(x,y),z=h[i]
 let xx=x-cx,yy=y-cy
 if(abs(xx*ct+yy*st)>zoom*.5+3||abs((yy*ct-xx*st)*sp+(z-z0)*cp)>zoom*.5/aspect+8+max(0,-z))continue
 let v=S.random[i],d=water[i],wet=E.wet(i,d),l=.88+.23*v,r=reed[i],g=grass[i],deposit=eros[i]>.021
 if(!seen[i]&&!show){
  let q=sin(x*.48-t*.008)+cos(y*.54+.64*sin(t*.013+x*.27))+.57*sin(x*.31+y*.42-t*.015)
  let top=max(0,z*.5)+3.35+q*.56
  column(i,x,y,-4,1.01,top,0xc3dbf1,.82+.061*q)
  put(x,y,top,1.01,1.01,.29+.17*v,q<-.9?0xc5daef:0xeff9ff,.88+.045*q)
  if(v>.62)put(x-.13,y+.14,top+.29,.75,.78,.23,0xf5faff)
  continue
 }
 for(let k=1;k<10;k++){
 let j=i-k+W*round(k*.65)
 if(h[j]+forest[j]*2.5-z>k*.75){l*=.64;break}
 }
 let m=E.soil(i,d),slope=.55*E.relief(i)
 let shore=0,wetedge=0
 for(let k=i*4;k<i*4+4;k++){
  let j=S.next[k];shore=max(shore,water[j]);wetedge+=+(!E.wet(j,water[j]))
 }
 let node=S.pages?.node(i);
 const focusDistance=focus?Math.hypot(xx,yy):Infinity
 if(focusDistance<16&&!node){
  node=fallback;node.crown=.7+v;node.phase=v*6
  node.facets[0]=node.facets[1]=node.facets[2]=node.facets[3]=v
 }
 if(!S.B.mask[i]&&S.B.id[i]>=0)g=S.B.groups[S.B.id[i]].cov+.14
 let a=rock[i],palette=rockColors[a],w=wear[i],exposed=slope>.39||eros[i]<-.14||bed[i]>10||biome[i]===7||biome[i]===4
 let col=deposit?(m>.8?0xd49a52:0xedbf76):r>.24?0x5ca84f:g>.57?0x85c833:g>.32?0xaac941:m>.81?0x658240:0xbb9c58
 if(biome[i]===3||biome[i]===9)col=0xefc980
 if(biome[i]===2)col=0xc3b84b
 if(!wet&&shore>.028&&slope<.27&&r<.27)col=m>.74?0x969448:0xd7b46e
 if(S.mud[i]>.21)col=0x846739
 if(exposed)col=palette[v<w*.4?1:v>.75?2:0]
 let ice=E.snow(i)>.13||bed[i]>20
 if(ice&&slope<1.32){col=v>.6?0xfffdf6:0xe3f4ff;l*=1.03}
 if(!node&&forest[i]>.32&&!ice&&!wet)col=forest[i]>.61?0x33772c:0x63a42e
 let reach=S.B.groups[S.B.id[i]],fan=fans[i]
 if(reach&&fan>.003&&!wet&&!ice&&reach.lastFlood){
  let grow=min(1,reach.recovery*12)
  col=grow>v?0x85bf39:reach.damage>.01?0xb48045:0xeab463
 }
 const wash=S.B.wave.get(i),toe=S.B.scars.get(i),marsh=S.B.wet(i),cut=S.B.paths.get(i)
 if(!wet&&!ice&&marsh>.025){
  const age=S.B.time-toe.t
  col=age<6?(toe.s>.3?0xb17a47:0x9a824d):marsh>.24?(v>.48?0x6ea142:0x45835b):0xc39f63
 }
 if(!wet&&!ice&&cut?.incision>.018&&marsh<.025)col=0xb98a54
 if(!wet&&!ice&&S.eco.ash[i]>.35)col=0x574943

 if(!wet&&mode===0&&S.mass(i,1)+S.mass(i,2)>.011&&!ice)col=mixRGB(col,0xe0c58f,.74)
 if(!wet&&mode===0&&S.B.land.fans.has(i))col=0xf0d192
 if(mode===2&&!wet)col=eros[i]>.021?0xffc454:eros[i]<-.03?0xad5343:0x839052
 if(mode===3&&!S.sea[i])col=[0xa7ce64,0xe8ad5b,0x8cc796,0x9899cf,0xce8670,0x69ac81,0xd8ce7e][S.B.id[i]%7]
 if(mode===1){col=palette[v<w*.5?1:0];exposed=true;ice=false}
 if(wet&&mode===0)col=S.sea[i]?0x92c2a4:0x9db574
 if(!wet&&S.B.id[i]<0&&mode===0)col=mixRGB(0xe7c88c,0x89b94b,g)
 const exposedGrass=E.exposure(i,grassHeight,d)
 if(!wet&&!ice&&d>0&&(mode===0||mode===2)){
  col=mixRGB(col,exposedGrass?0x578468:0x50a9a5,(1-exposedGrass)*.65)
 }
 let bottom=min(-5,z-1)
 column(i,x,y,bottom,1.002,z,exposed?palette[2]:0x94774e,l)
 put(x,y,z-.15,1.004,1.004,.158,col,l)
 if(!wet&&!ice&&mode===0&&shore>.026&&zoom<32){
  for(let k=0;k<4;k++){
   let j=S.next[4*i+k];if(!E.wet(j,water[j])||abs(z-h[j])>.24)continue
   const dx=X(j)-x,dy=Y(j)-y
   for(let n=-2;n<=2;n++){
    const a=rnd(i*13+n+9*k),width=.19+.16*sin(x*1.6+y*.71+a)+.11*a
    put(x+dx*(.5-width/2)+dy*n*.2,y+dy*(.5-width/2)+dx*n*.2,z+.009,dx?width:.201,dy?width:.201,.011+.025*a,mixRGB(col,water[j]>.18?0xe3cc90:0xa2b972,.32+.52*a),l)
   }
  }
 }
 if(!wet&&!ice&&mode===0){
  if(marsh>.045){
   if(marsh>.22)put(x,y,z+.012,.83,.75,.027,0x418e89,.94)
   if(S.B.time-toe.t>4&&marsh>.12){
    for(let k=0;k<3;k++)put(x+.56*rnd(i+k)-.28+.045*sin(t*.034+i),y+.56*rnd(i+k+7)-.28,z+.025,.09,.085,.09+.33*marsh*rnd(i+k+1),k?0x8fb138:0xb1cb38,l)
   }else for(let k=0;k<3;k++)put(x+.66*rnd(i+k)-.33,y+.64*rnd(i+k+8)-.32,z+.011,.21,.13,.044,k?0xd0a166:0xf2cc88,l)
  }
  if(cut?.flow>0&&S.B.time===cut.t){
   const width=min(.89,.32+.39*Math.sqrt(cut.flow))
   put(x,y,z+.02,width,width,.052,0x40bab5)
   for(let k=4*i;k<4*i+4;k++){
    const j=S.next[k],other=S.B.paths.get(j)
    if(other?.t!==cut.t&&!E.wet(j,water[j]))continue
    const dx=X(j)-x,dy=Y(j)-y
    put(x+dx*.27,y+dy*.27,z+.02,dx?.5:width,dy?.5:width,.054,0x39b7bd)
    if(v>.42)put(x+dx*.39,y+dy*.39,z+.077,dx?.2:.058,dy?.2:.058,.012,0xa5e4d9)
   }
  }
 }
 if(node&&exposed&&!wet&&(!ice||slope>.55)&&zoom<65){
  let step=[.38,.23,.14,.55][a]
  for(let k=1;k<min(16,1+slope/step);k++)put(x,y,z-k*step,1.016,1.016,step*.69,palette[k%3===0?1:0],l*(.85+.2*v))
  if(a===3||a===0)put(x+.16,y-.09,z,.44,.52,(a===3?.41:.22)*(1-w*.72),palette[0],l)
  if(a===2||a===1)put(x-.08,y+.21,z,.73,.15,.04,palette[1],l)
  for(let k=0;k<1+floor(w*6);k++)put(x+.78*rnd(i+k*8)-.39,y+.81*rnd(i+k*11+1)-.4,z,.08+.14*v,.13,.056+.06*v,palette[k%3],l)
 }
 if(!reduced&&flashes&&S.eco.flash&&S.eco.bolt===i){put(x,y,z,.12,.12,13,0xfffdd9);put(x,y,z,.8,.8,.36,0xffee91)}
 const fire=E.burning(i)
 if(fire){put(x,y,z,.61,.52,.3+fire,0xf14a1e);put(x+.12,y-.13,z+.3,.3,.25,.6+.32*sin(t*.34+i),0xffbf28)}
 if(!show&&S.t-seen[i]<9){
 let f=(9-S.t+seen[i])/10
 put(x,y,z,1,1,f*(2.8+sin(t*.084+x+y)),0xe0eeff)
 }
 if(wet){
  const [flowX,flowY]=E.flow(i,d),current=Math.hypot(flowX,flowY)
  let wave=sin(.67*x+1.22*y+t*.067)+.32*cos(y*.83-t*.097)
  let dist=Math.hypot(x-active[1][0],y-active[1][1])
  let surface=max(z+.054,(bed[i]+d)*.55+.096)+.014*wave+.072*sin(dist*4-t*.22)*max(0,1-dist/3)
  const bank=wetedge&&zoom<44,ox=S.B.land.ox.has(i)
  if(bank&&zoom<32&&v>.32){
   for(let k=0;k<4;k++){
    const j=S.next[4*i+k];if(E.wet(j,water[j])||abs(z-h[j])>.26)continue
    let dx=X(j)-x,dy=Y(j)-y
    for(let r=0;r<3;r++){
     let seedlet=rnd(i*13+r*7+k),side=(r-1)*.29+seedlet*.08
     let xx=x+dx*(.44+.10*seedlet)+dy*side,yy=y+dy*(.44+.10*seedlet)+dx*side
     let ht0=max(surface+.014,h[j]+.02)
     if(seedlet>.67)put(xx,yy,ht0,.096,.104,.09+.18*seedlet,ox?0x89b757:0x9ab950)
     else if(seedlet<.35)put(xx,yy,ht0,.15,.11,.04+.08*seedlet,seedlet>.18?0xc4bc98:0x899578)
    }
   }
  }
  if(wash?.v>.014){
   let speed=Math.hypot(wash.dx,wash.dy)
   if(speed>.018&&v>.27){
    for(let h=0;h<2;h++){
     let step=(rnd(i*5+h)+t*.016)%1-.5,off=(rnd(i*7+h)-.5)*.66
     put(x+(wash.dx*step-wash.dy*off)/speed,y+(wash.dy*step+wash.dx*off)/speed,surface+.012,.073+.11*abs(wash.dx)/speed,.073+.11*abs(wash.dy)/speed,.035,h?0x9bd6c9:0xd8f2e5,.93)
    }
   }
  }
  if(node&&zoom<39&&wetedge&&v>.71){
   for(let k=0;k<4;k++){
    let j=S.next[i*4+k];if(water[j]>.029&&d>.064)continue
    let a=X(j)-x,b=Y(j)-y
    for(let u=-1;u<=1;u++){
     let p=rnd(71*i+u+k*12)
     if(d<.096&&p<.55)put(x+a*.398+b*u*.31,y+b*.398+a*u*.31,surface+.005,.17+.09*p,.15+.13*p,.035+.033*p,p<.26?0xc9ad75:0x95c994,l)
     else if(p>.47)put(x+a*.44+b*u*.31,y+b*.44+a*u*.31,surface+.007,a?.058:.3,b?.058:.3,.019,p>.9?0xe5ffff:0x87e4d9)
    }
   }
  }
  if(node&&current>.0001&&(v>.78||current>.13)){
   let f=(t*.014+v*9)%1-.5,q=Math.atan2(flowY,flowX)
   put(x+f*cos(q),y+f*sin(q),surface+.009,.14+.23*v,.052,.018,current>.15?0xf4ffff:0x7ce0e9)
  }
  if(node&&current>.015)for(let k=4*i;k<i*4+4;k++){
   let j=S.next[k],base=h[j]+water[j]*.55+.1
   if(surface-base<.36||water[j]<.014)continue
   let a=X(j)-x,b=Y(j)-y
   put(x+a*.515,y+b*.515,base,a?.13:.82,b?.13:.82,surface-base,0x56c3ed)
   for(let u=-2;u<=2;u++)put(x+a*.68+b*.15*u,y+b*.68+a*.15*u,base,.14,.17,.08+.18*sin(u+t*.08)**2,0xe0ffff)
  }
  if(mode===2&&current>.006){
    let u=flowX,v=flowY,q=current
    if(q>.001)for(let k=0;k<4;k++){let f=(k-1.5)*.18;put(x+u*f/q,y+v*f/q,surface+.046,.10+k*.025,.10+k*.025,.034,k===3?0xffd857:0xf1feef)}
  }
  if(zoom<38&&S.eco.zone[i]===7)wild.flora(i,x,y,surface)
  if((d>.064||r<.46)&&!(forest[i]>.14&&E.exposure(i,.1,d)>0))continue
 }
 if(mode===1||mode===3||!node)continue
 if(!wet&&zoom<39&&!ice&&(deposit||exposed||shore>.035)){
  for(let k=0;k<4;k++){
   let a=node.facets[k],col=deposit?0xdeae65:exposed?palette[k%3]:0xbfa568
   if(a>.38)put(x+(k%2-.5)*.54,y+((k>>1)-.5)*.52,z+.008,.16+.18*a,.12+.2*a,.05+a*.07,col,l)
  }
 }
 if(!wet&&zoom<36&&focusDistance>1.15)wild.flora(i,x,y,z)
 const imprint=S.pages.imprint(i)
 if(imprint&&!wet&&S.t-imprint<60)for(let k of [-1,1])put(x+k*.17,y+.07*k,z+.012,.128,.24,.022,ice?0xacc4e2:0x614427)

 if(S.dead[i]>.08&&!wet){put(x,y,z,.17,.17,.86*S.dead[i],0x674733);put(x+.19,y,z+.32,.51,.11,.13,0x8b6536)}
if(!wet&&deposit&&v>.62)for(let k=0;k<3;k++)put(x+rnd(i*9+k)*.74-.37,y+rnd(i*7-k)*.76-.38,z,.18,.14,.068,k?0xc38947:0xffdf9d)
if(r>.35&&v>.28)for(let k=1;k<5;k++){let q=rnd(i*13+k);put(x+q*.78-.39,y+rnd(i*4+k)*.7-.35,z+.02,.084,.088,.21+.52*q*r,k===3?0xe5b645:0x42863c)}

if(focus){
 const side=xx*ct+yy*st,front=xx*st-yy*ct
 // Leave a clear view between the lens and the animal, without editing vegetation.
 if(focusDistance<1.5 || (front>0&&front<5&&abs(side)<2.05&&z+3.3>z0+front*tangent))continue
}
if(!ice&&E.exposure(i,.1,d)>0&&S.eco.ash[i]<.65&&forest[i]>.052&&g>.05&&z<9&&!deposit){
const u=active.some(p=>(x-p[0])**2+(y-p[1])**2<2.15**2)
let [windX,windY]=E.air(i)
let s=node.crown*min(1,forest[i]*1.97)*(u?.38:1)
put(x,y,z,.22,.22,s*.8,0x693e1b,l)
let colors=v>.9?[0xc06118,0xf09a22,0xffc943]:(biome[i]===5||bed[i]>6)?[0x10523d,0x157657,0x299355]:[0x337a19,0x58aa1c,0x83ca22]
for(let j=0;j<3;j++){
let size=s*((biome[i]===5||bed[i]>6)?1.13-j*.28:[1.05,1.13,.71][j]),bend=.04*j*(.6+.4*sin(t*.043+x*.7+y+node.phase*.15)),xx=x+bend*windX,yy=y+bend*windY
put(xx,yy,z+s*(.48+.32*j),size,size*.91,s*.39,colors[j],l)
if(j===1)put(xx+.45*s,yy-.19*s,z+s*.74,s*.61,s*.68,s*.4,colors[j],l*.93)}
}else if(!wet&&shrub[i]>.3&&v>.55){put(x,y,z,.67,.68,shrub[i]*.93,0x4a8e2a,l)}else if(zoom<51&&!ice&&!wet&&g>.48&&v>.28&&!deposit&&exposedGrass>0){
 const [wx,wy]=E.air(i),bend=.042*(.65+.35*sin(t*.06+x-y))
 for(let k=0;k<3;k++)put(x+node.sprigs[k][0]+wx*bend,y+node.sprigs[k][1]+wy*bend,z,.075,.079,(.1+g*.22)*exposedGrass,k===2&&v>.89?0xffed86:0x61a126,l)
}
}

if(mode===2&&show)for(let [i,f] of S.B.land.shore){
 if(f.t!==S.B.time||X(i)<xmin||X(i)>xmax||Y(i)<ymin||Y(i)>ymax)continue
 for(let j of [f.left,f.right])if(j>=0){
  let a=(t*.021+S.random[i])%1
  put(X(i)+(X(j)-X(i))*a,Y(i)+(Y(j)-Y(i))*a,max(h[i]+water[i]*.55,h[j]+water[j]*.55)+.21,.14,.14,.065,j===f.right?0xffce61:0xc4f8fc)
 }
}
if(inspect&&show){
 const g=S.B.groups[inspect.rank]
 function pin(i,color,hg,sz){
  let x=X(i),y=Y(i);if(x<xmin||x>xmax||y<ymin||y>ymax)return
  let z=h[i]+water[i]*.55+.24
  put(x,y,z,sz,sz,hg,color,1.2)
 }
 for(let [r,path] of [inspect.old,...g.gates.map(e=>e.path)].entries()){
  let on=!r||g.gates[r-1].share>0
  for(let k=0;k<path.length;k++){
   let phase=(t/12-k+path.length*100)%5
   if(on)pin(path[k],phase<1?0xffffff:r?0x06fff2:0xffae38,.14,phase<1?.51:.30)
  }
 }
 pin(S.B.groups[g.old].root,0xaff383,.44,.56)
 pin(g.original,0xfa821a,.29+.85*g.dam,.75)
 for(let e of g.gates)pin(e.out,e.share?0x00fff7:0xece8b9,.45,.51)
}
animals.forEach((a,n)=>{
 let [x,y]=active[n],i=ix(round(x),round(y)),u=atlas[n],ang=a.angle
 if(photo!==null){u.model.visible=false;return}
 u.model.visible=true
 let delta=Math.atan2(sin(ang-u.model.rotation.y),cos(ang-u.model.rotation.y))
 if(!preview)u.model.rotation.y+=delta*(n===2?.26:.65)
 if(!preview&&n===2)u.model.rotation.x=.12*delta
 let z=h[i]+water[i]*.55+(E.wet(i,water[i])?.116:0)
 if(n===2)for(let k=4*i;k<i*4+4;k++)z=max(z,h[S.next[k]]-.45)
 u.model.scale.setScalar([1.24,1.32,1.02][n])
 u.model.position.set(x,z+(n===2?(a.alt??2.4)+.27*sin(t*.031)+E.air(i,a.alt??2.4)[2]*.28:n===1&&E.wet(i,water[i])?(a.diving?-.72:-.28):.026),-y)
 u.mixer.setTime(t*(n===2?.009:.019))
 put(x+.14,y-.11,h[i]+water[i]*.55+(E.wet(i,water[i])?.134:.024),1.16,.51,.023,E.wet(i,water[i])?0x136e89:0x415833,.81)
 if(sel===n)for(let k=0;k<12;k++)put(x+.92*cos(k*.524),y+.92*sin(k*.524),z+.077,.18,.18,.055,0xffdf73)
 if(n===1&&water[i]>.035)for(let k=0;k<7;k++)for(let sign of [-1,1]){
  let xx=x-.19*k*cos(ang)+sign*(.38+k*.063)*sin(ang),yy=y-.19*k*sin(ang)-sign*(.38+k*.063)*cos(ang)
  let j=ix(round(xx),round(yy));if(E.wet(j,water[j]))put(xx,yy,h[j]+water[j]*.55+.15,.13,.11,.038,0xdbffff)
 }
})
if(sel>=0)for(let j of animals[sel].path)if(seen[j]||show)put(X(j),Y(j),h[j]+water[j]*.55+.18,.27,.27,.09,0xffed85)
const watched=wild.draw(cx,cy,zoom,aspect,phi,theta,show,focus,
 i=>E.wet(i,water[i])?max(h[i]+.062,(bed[i]+water[i])*.55+.105):h[i]+.018,
 (t/4-S.start)*.1,photo!==null)
const hero=atlas[sel]
const subject=smooth&&!reduced&&photo===null?(focus?(watched?.model??watched?.m):hero?.model):null
sample=!R.gpu&&subject?.visible?motion.track(subject,focus?null:hero.mixer,t,sel,watched):null
if(gl?.send)gl.cut=cut
R.render(scene,cam,(paint,matrix)=>drawSurface(S,h,water,t,zoom,[xmin,xmax,ymin,ymax],show,active[1],paint,mixRGB,haze,matrix),subject,animate,stampTime)
return gl?.needsPose
}
return {draw,pick,first:gl?.first,failure:gl?.failure,stop:gl?.stop,present(fraction){
 if(!R.gpu&&sample)sample(fraction,()=>R.present())
},resize:(w,h)=>R.setSize(w,h)}
}
