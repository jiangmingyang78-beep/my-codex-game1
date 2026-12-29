import {writeFaces} from './meshFaces.js'
import {pipeline} from './sceneRaster.js'
// Geometry correspondence is keyed by mesh vertex, cell and face.
// Never pair faces by the number that survived screen clipping.
export function packet(gl){
 const async=!!gl.send,gpu=async?null:pipeline(gl),rigs=new WeakMap()
 let now=new Float32Array(20*32768),old=new Float32Array(4096),history=new Float32Array(4096),used=0,words=new Uint32Array(now.buffer)
 let meshes=[],positions=new Float32Array(8192*96),indices=new Uint32Array(4*131072),nf=0,nv=0,base=0
 let solid=0
 const count=()=>solid+(n-solid*11)/20
 let n=0,cache=new Map(),last=new Map(),current,prior,waterID,face=0
 let serial=0,actor,valid=false,previous,width,height,dx,dy,dz
 function group(id){
  actor=null;face=-1
  // Opaque terrain always emits identical current and prior coordinates.
  // No dynamic history is read or written during either half of the tile.
  if(block){prior=null;return}
  prior=last.get(id)
  current=cache.get(id)
  if(!current){current=[];cache.set(id,current)}
  // Keep backing capacity without accepting stale clipped faces.
  for(let i=0;i<current.length;i++)current[i]=-1
  current.serial=serial
  if(prior?.serial!==serial-1)prior=null
 }
 // Bounded per-cell cache. A change in camera invalidates projected
 // coordinates. Only opaque columns and their fixed caps are eligible.
 const blocks=new Map(),transient={}
 let moving=false,overlap=false
 let generation=0,offset,block
 function reserve(end){
  if(end<=now.length)return
  const grown=new Float32Array(Math.max(now.length*2,end))
  grown.set(now);now=grown;words=new Uint32Array(now.buffer)
 }
 function tile(id,a,c,i,side,front){
  // Changed views cannot reuse projected tiles. Delay caching until
  // the projection repeats, while still drawing every visible face.
  if(moving){block=transient;return false}
  const k=i*16,j=i*3
  let b=blocks.get(id)
  if(!b){b={};blocks.set(id,b)}
  if(b.generation===generation&&b.y===a[k+13]&&b.h===a[k+5]&&b.cap===a[k+29]&&
     b.side===side&&b.front===front&&b.r===c[j]&&b.g===c[j+1]&&b.b===c[j+2]&&
     b.r1===c[j+3]&&b.g1===c[j+4]&&b.b1===c[j+5]){
    reserve(n+b.data.length)
    words.set(b.data,n);n+=b.data.length;solid+=b.data.length/11
    return true
  }
  b.generation=generation;b.y=a[k+13];b.h=a[k+5];b.cap=a[k+29]
  b.side=side;b.front=front;b.r=c[j];b.g=c[j+1];b.b=c[j+2]
  b.r1=c[j+3];b.g1=c[j+4];b.b1=c[j+5]
  block=b;offset=n
  return false
 }
 function endTile(){
  if(block===transient){block=null;return}
  if(!block)return
  if(block.data?.length!==n-offset)block.data=new Uint32Array(n-offset)
  // Packed RGBA may be a NaN as Float32. Preserve all payload bits.
  for(let i=offset;i<n;i++)block.data[i-offset]=words[i]
  block=null
 }
 function begin(m,w,h){
  serial++;waterID=null;overlap=false
  moving=width!==w||height!==h||!previous||!previous.every((x,i)=>x===m[i])
  if(moving)generation++
  if(cache.size>45000)cache.clear()
  valid=previous&&width===w&&height===h&&Math.abs(previous[0]-m[0])<1e-9&&Math.abs(previous[5]-m[5])<1e-9
  dx=valid?(m[12]-previous[12])*w*.5:0
  dy=valid?(previous[13]-m[13])*h*.5:0
  dz=valid?m[14]-previous[14]:0
  // Only a parallel shift can transfer a pose to the new camera.
  // Compare all axes including the depth scale and homogeneous row.
  if(gl.cut&&valid)valid=m[3]===0&&m[7]===0&&m[11]===0&&m[15]===1&&
    previous.every((v,i)=>i>=12&&i<=14||Math.abs(m[i]-v)<1e-9)
  else if(Math.abs(dx)+Math.abs(dy)>96)valid=false
  previous=m.slice();width=w;height=h
 }
 function rig(o,p,len=p.length){
  actor=rigs.get(o)
  if(!actor||actor.geometry!==o.geometry||actor.values.length!==len){
   actor={values:new Float32Array(len),geometry:o.geometry}
   rigs.set(o,actor)
  }
  const source=valid&&actor.serial===serial-1?actor.values:null
  if(source&&gl.cut)overlap=true
  actor.serial=serial
  base=nv/6
  const end=nv+len*2
  if(end>positions.length){
   const grown=new Float32Array(Math.max(positions.length*2,Math.ceil(end/8192)*8192))
   grown.set(positions);positions=grown
  }
  const prev=source??p,ox=source?dx:0,oy=source?dy:0,oz=source?dz:0
  let cursor=nv
  for(let i=0;i<len;i+=3){
   positions[cursor]=p[i];positions[cursor+1]=p[i+1];positions[cursor+2]=p[i+2]
   positions[cursor+3]=prev[i]+ox;positions[cursor+4]=prev[i+1]+oy;positions[cursor+5]=prev[i+2]+oz
   cursor+=6
  }
  nv=cursor
  if(meshes.at(-1)?.offset!==count())meshes.push({offset:count(),start:nf/4})
 }
 function faces(compact,p,world,cs,idx,color,w,h){
  const end=nf+compact.faces.length/3*4
  if(end>indices.length){
   const grown=new Uint32Array(Math.max(indices.length*2,end))
   grown.set(indices);indices=grown
  }
  nf=writeFaces(compact,p,world,cs,idx,color,w,h,base,indices,nf)
 }
 function triangle(a,b,c,rgb){
  if(nf>=indices.length){
   const grown=new Uint32Array(indices.length*2)
   grown.set(indices);indices=grown
  }
  indices[nf++]=base+a/3;indices[nf++]=base+b/3;indices[nf++]=base+c/3;indices[nf++]=rgb
 }
 function emit(p,a,b,c,rgb,bottom){
  if(n+20>now.length){
   const grown=new Float32Array(now.length*2)
   grown.set(now);now=grown;words=new Uint32Array(now.buffer)
  }
  now[n]=p[a];now[n+1]=p[a+1];now[n+2]=p[a+2]
  now[n+3]=p[b];now[n+4]=p[b+1];now[n+5]=p[b+2]
  now[n+6]=p[c];now[n+7]=p[c+1];now[n+8]=p[c+2]
  words[n+9]=rgb;now[n+10]=bottom
  if(block){
   // Solid prefix has no motion. Both vertex attributes read the same words.
   solid++;n+=11
   return
  }
  let values=null
  {
   const j=prior?.[face]
   // Only non-rig dynamic triangles reference this history. Keeping
   // nine coordinates here allows immediate transfer of the full packet.
   if(used+9>history.length){
    const grown=new Float32Array(history.length*2)
    grown.set(history);history=grown
   }
   current[face]=used
   history[used]=now[n];history[used+1]=now[n+1];history[used+2]=now[n+2]
   history[used+3]=now[n+3];history[used+4]=now[n+4];history[used+5]=now[n+5]
   history[used+6]=now[n+6];history[used+7]=now[n+7];history[used+8]=now[n+8];used+=9
   values=valid&&j>=0?old:null
   a=j;b=j+3;c=j+6
   if(values&&(Math.abs(old[a]+dx-now[n])>6||Math.abs(old[a+1]+dy-now[n+1])>6||
     Math.abs(old[b]+dx-now[n+3])>6||Math.abs(old[b+1]+dy-now[n+4])>6||
     Math.abs(old[c]+dx-now[n+6])>6||Math.abs(old[c+1]+dy-now[n+7])>6))values=null
  }
  if(values){
   if(gl.cut)overlap=true
   now[n+11]=values[a]+dx;now[n+12]=values[a+1]+dy;now[n+13]=values[a+2]+dz
   now[n+14]=values[b]+dx;now[n+15]=values[b+1]+dy;now[n+16]=values[b+2]+dz
   now[n+17]=values[c]+dx;now[n+18]=values[c+1]+dy;now[n+19]=values[c+2]+dz
  }else for(let k=0;k<9;k++)now[n+11+k]=now[n+k]
  n+=20
 }
 return {moving:()=>moving,faces,triangle,tile,endTile,group,emit,begin,rig,save(p){actor.values.set(actor.values.length===p.length?p:p.subarray(0,actor.values.length))},face(){face++},
 water(i){if(i!==waterID){waterID=i;group(-2-i)}},
 finish(w,h,animate,stamp){
  const model={cut:gl.cut||0,solid,meshes,positions,indices,nf,nv}
  if(async){
   const size=now.length,vlen=positions.length,ilen=indices.length
   const run=valid&&animate&&(!gl.cut||overlap)
   gl.needsPose=!!(gl.cut&&animate&&!run)
   const recycled=gl.send(now,count(),w,h,run,stamp,model)
   now=recycled?.array??new Float32Array(size)
   positions=recycled?.positions??new Float32Array(vlen)
   indices=recycled?.indices??new Uint32Array(ilen)
   words=new Uint32Array(now.buffer)
  }else{gpu.upload(now,count(),model);gpu.draw(1)}
  nf=nv=0;meshes=[]
  const temp=old;old=history;history=temp;used=0
  const map=last;last=cache;cache=map
  n=0;solid=0
 }}
}
