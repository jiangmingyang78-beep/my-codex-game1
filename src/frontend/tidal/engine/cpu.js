import {rigidProjection} from './rigidProjection.js'
import {packet} from './packet.js'
import {weld,dense} from './weld.js'
import {groundLayer} from './groundLayer.js'
import * as T from 'three'
// Sample Three's own transfer function once for each byte.
export const linearByte=Float64Array.from({length:256},(_,i)=>new T.Color(i*0x010101).r)
export function fastRGB(){return T.ColorManagement.enabled&&T.ColorManagement.workingColorSpace===T.LinearSRGBColorSpace}
export function software(cv,gl){
const queue=gl?packet(gl):null
// Every frame is produced in CPU memory and uploaded with putImageData.
const ctx=gl?null:cv.getContext('2d',{alpha:false,willReadFrequently:true}),matrix=new T.Matrix4(),v=new T.Vector3,co=new T.Color
let pixels,depth,image,w,h,cam,m,dpr=1
const vertices=new Float32Array(24)
function color(c,l){let r=Math.min(255,Math.round(255*Math.sqrt(c.r*l))),g=Math.min(255,Math.round(255*Math.sqrt(c.g*l))),b=Math.min(255,Math.round(255*Math.sqrt(c.b*l)));return (255<<24)|(b<<16)|(g<<8)|r}
// Retain the covered intervals of ground triangles only. A hit replays
// the same depths in submission order with the current colour and z test.
// Each slot is owned by one visible column ordinal and one face triangle.
const rows=[]
let slot=-1
function spans(b,c,x,y,z,bz,cz,left,right,up,down,q,p,v,u,rgb){
 const height=down-up+1,sum=q+v
 const retain=slot>=0&&height<=96
 let record=retain?rows[slot]:null
 let hit=false
 if(record){
  hit=record[0]===x&&record[1]===y&&record[2]===vertices[b]&&record[3]===vertices[b+1]&&
      record[4]===vertices[c]&&record[5]===vertices[c+1]&&record[6]===down
 }
 if(!hit&&retain){
  if(!record||record.length<7+height*2){
   record=new Float32Array(7+height*2)
   rows[slot]=record
  }
  record[0]=x;record[1]=y;record[2]=vertices[b];record[3]=vertices[b+1]
  record[4]=vertices[c];record[5]=vertices[c+1];record[6]=down
 }
 const safe=(q===0||Math.abs(q)>1e-10)&&(v===0||Math.abs(v)>1e-10)&&(sum===0||Math.abs(sum)>1e-10)
 const iq=q?1/q:0,iv=v?1/v:0,is=sum?1/sum:0
 for(let j=up,r=7;j<=down;j++,r+=2){
  let s=(left-x)*q+(j-y)*p,t=(left-x)*v+(j-y)*u
  let first=0,last=right-left
  if(hit){first=record[r];last=record[r+1]}
  else{
   const lo=(-.0002-s)*iq,hi=(-.0002-t)*iv,end=(1.0002-s-t)*is
   if(q>0)first=Math.max(first,lo);else if(q<0)last=Math.min(last,lo)
   if(v>0)first=Math.max(first,hi);else if(v<0)last=Math.min(last,hi)
   if(sum<0)first=Math.max(first,end);else if(sum>0)last=Math.min(last,end)
   first=Math.floor(first);last=Math.ceil(last)
   if(first>last)last=-1
   if(record){record[r]=first;record[r+1]=last}
  }
  if(first>last)continue
  s+=first*q;t+=first*v
  let i=j*w+left+first
  // The three half planes are convex. Only the rounded boundary
  // samples need checking unless an edge is horizontal or nearly so.
  if(last-first>3&&safe){
   if((!q&&s<-.0002)||(!v&&t<-.0002)||(!sum&&s+t>1.0002))continue
   if(s>=-.0002&&t>=-.0002&&s+t<=1.0002){
    const d=z+bz*s+cz*t
    if(depth[i]>d){depth[i]=d;pixels[i]=rgb}
   }
   i++;s+=q;t+=v
   const step=bz*q+cz*v
   let d=z+bz*s+cz*t
   for(let k=first+1;k<last;k++,i++,d+=step){
    if(depth[i]>d){depth[i]=d;pixels[i]=rgb}
   }
   s+=(last-first-1)*q;t+=(last-first-1)*v;first=last
  }
  for(let k=first;k<=last;k++,i++,s+=q,t+=v){
   if(s<-.0002||t<-.0002||s+t>1.0002)continue
   const d=z+bz*s+cz*t
   if(depth[i]>d){depth[i]=d;pixels[i]=rgb}
  }
 }
}
function tri(a,b,c,rgb,flat=false,clipBottom=h-1,points=vertices){
let x=points[a],y=points[a+1],z=points[a+2],u=points[b]-x,v=points[b+1]-y,p=points[c]-x,q=points[c+1]-y
if(queue)queue.face()
let det=u*q-v*p
if(Math.abs(det)<.005)return
const left=Math.max(0,Math.ceil(Math.min(x,points[b],points[c]))),right=Math.min(w-1,Math.floor(Math.max(x,points[b],points[c])))
if(left>right)return
const up=Math.max(0,Math.ceil(Math.min(y,points[b+1],points[c+1]))),down=Math.min(clipBottom,h-1,Math.floor(Math.max(y,points[b+1],points[c+1])))
if(up>down)return
if(queue){queue.emit(points,a,b,c,rgb,Math.min(h-1,clipBottom));return}
let bz=points[b+2]-z,cz=points[c+2]-z
q/=det;p/=-det;v/=-det;u/=det
// Clip long rows against the three barycentric half planes. Keep the
// original coverage test and include one guard pixel for rounding.
const span=right-left>12&&down-up>3, sum=q+v
if(span&&points===vertices&&!flat)return spans(b,c,x,y,z,bz,cz,left,right,up,down,q,p,v,u,rgb)
const iq=span&&q?1/q:0,iv=span&&v?1/v:0,is=span&&sum?1/sum:0
for(let j=up;j<=down;j++){
 let s=(left-x)*q+(j-y)*p,t=(left-x)*v+(j-y)*u,i=j*w+left
 let first=0,last=right-left
 if(span){
  const a=(-.0002-s)*iq,b=(-.0002-t)*iv,c=(1.0002-s-t)*is
  if(q>0)first=Math.max(first,a);else if(q<0)last=Math.min(last,a)
  if(v>0)first=Math.max(first,b);else if(v<0)last=Math.min(last,b)
  if(sum<0)first=Math.max(first,c);else if(sum>0)last=Math.min(last,c)
  first=Math.floor(first);last=Math.ceil(last)
  i+=first;s+=first*q;t+=first*v
 }
 for(let k=first;k<=last;k++,i++,s+=q,t+=v){
 if(s<-.0002||t<-.0002||s+t>1.0002)continue
 let d=z+bz*s+cz*t
 if(flat||depth[i]>d){depth[i]=d;pixels[i]=rgb}
 }}}
function project(i,x,y,z,out=vertices){out[i]=(m[0]*x+m[4]*y+m[8]*z+m[12]+1)*w*.5;out[i+1]=(1-m[1]*x-m[5]*y-m[9]*z-m[13])*h*.5;out[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14]}
function quad(a,b,c,d,l,limit=h-1){let k=color(co,l);tri(3*a,3*b,3*c,k,false,limit);if(slot>=0)slot++;tri(3*a,3*c,3*d,k,false,limit);if(slot>=0)slot++}
// Orthographic projection. Only a neighbouring solid column can hide a wall.
// Keep the original face coordinates and depth plane. Clip below the
// lower edge of the exposed strip with a conservative two-pixel guard.
function wall(arr,neighbour,y,dy,u,v){
 if(!neighbour||m[5]<=0)return Infinity
 const a=(neighbour-1)*16
 const top=arr[a+13]+arr[a+5]*.5
 // Fog can start above the foot of a cliff, exposing its bottom strip.
 if(arr[a+13]-arr[a+5]*.5>y-dy+1e-5||top<=y-dy)return Infinity
 return Math.ceil(Math.max(vertices[u*3+1],vertices[v*3+1])+(y+dy-top)*m[5]*h*.5)+2
}
// Each pair along the depth axis shares its x/y terms. Keep the same
// addition order and Float32 boundary as project(), including sheared boxes.
function boxVertices(x,y,z,dx,dy,dz,skew){
 const z0=z-dz,z1=z+dz
 for(let t=0;t<4;t++){
  const u=x+(t&1?dx:-dx)+(t&2?1:-1)*skew*.5,v=y+(t&2?dy:-dy)
  const px=m[0]*u+m[4]*v,py=1-m[1]*u-m[5]*v,pz=m[2]*u+m[6]*v,i=t*3
  vertices[i]=(px+m[8]*z0+m[12]+1)*w*.5
  vertices[i+1]=(py-m[9]*z0-m[13])*h*.5
  vertices[i+2]=pz+m[10]*z0+m[14]
  vertices[i+12]=(px+m[8]*z1+m[12]+1)*w*.5
  vertices[i+13]=(py-m[9]*z1-m[13])*h*.5
  vertices[i+14]=pz+m[10]*z1+m[14]
 }
}
let groundCache
function boxes(o,pass=0){
let ordinal=0,cellID=0
const terrain=o.userData.terrain
let arr=o.instanceMatrix.array,cs=o.instanceColor?.array
for(let i=0;i<o.count;i++){
if(queue&&terrain.ground[i])cellID=terrain.ground[i]
if(queue&&pass===1){
 if(i>1&&terrain.ground[i-2])queue.endTile()
 if(terrain.ground[i]&&arr[i*16]<1.004&&i+1<o.count){
  const {W,columns}=terrain,cell=cellID-1
  if(queue.moving())queue.tile(cell,arr,cs,i,0,0)
  else{
  const elevation=id=>{
   const a=(columns[id]-1)*16
   return a>=0&&arr[a]<1.004?arr[a+13]+arr[a+5]*.5:-Infinity
  }
  const side=elevation(cell+(m[2]>0?-1:1)),front=elevation(cell+(m[10]>0?W:-W))
  if(queue.tile(cell,arr,cs,i,side,front)){i++;continue}
  }
 }
}
if(pass){
 const solid=!!(terrain.ground[i]&&arr[i*16]<1.004&&i+1<o.count||i&&terrain.ground[i-1]&&arr[i*16-16]<1.004)
 if((pass===1)!==solid)continue
}
let a=i*16,x=arr[a+12],y=arr[a+13],z=arr[a+14],dx=arr[a]*.5,dy=arr[a+5]*.5,dz=arr[a+10]*.5
if(dx<.001||dy<.001||dz<.001)continue
if(Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])>1.02+Math.abs(m[0]*dx)+Math.abs(m[8]*dz)||Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])>1.02+Math.abs(m[5]*dy)+Math.abs(m[1]*dx)+Math.abs(m[9]*dz))continue
if(queue)queue.group(cellID*100000+(i-terrain.columns[cellID-1]+1))
if(cs)co.fromArray(cs,i*3);else co.copy(o.material.color)
boxVertices(x,y,z,dx,dy,dz,arr[a+4])
const base=terrain?.ground[i]||terrain?.ground[i-1]
slot=base&&ordinal<4096&&dx<.504?6*ordinal++:-1
// The solid column cap lies inside its wider turf slab. Fog has equal widths and must keep its cap.
if(!terrain?.capped||!terrain.ground[i]||dx>.502||i+1>=o.count)quad(2,3,7,6,1.11)
let clipBottom=h-1
const cell=terrain?terrain.ground[i]-1:-1
if(cell>=0){
 const {columns,W}=terrain
 const side=m[2]>0?-1:1
 const n=cell%W===(side<0?0:W-1)?0:columns[cell+side]
 clipBottom=wall(arr,n,y,dy,side<0?2:3,side<0?6:7)
}
if(m[2]>0)quad(0,2,6,4,.78,clipBottom);else quad(1,3,7,5,.43,clipBottom)
if(cell>=0){
 const {columns,W}=terrain
 clipBottom=wall(arr,columns[cell+(m[10]>0?W:-W)],y,dy,m[10]>0?2:6,m[10]>0?3:7)
}
if(m[10]>0)quad(0,2,3,1,.47,clipBottom);else quad(4,6,7,5,.67,clipBottom)
slot=-1
}
if(queue&&pass===1)queue.endTile()
}
// Rigid GLB voxels share their bone transform. Build it once per bone,
// keeping Three's vertex path for any blended weights or morph targets.
const bones=[],inverse=new T.Matrix4()
// Projection bounds are collected while transforming mesh vertices.
let x0,y0,x1,y1,layer,layerZ,active
function bounds(){x0=w;y0=h;x1=y1=-1}
// Save the background when a focused mesh first reaches a pixel. A rig
// may have multiple overlapping meshes, so save a pixel at most once.
let capturing=false,stamp=0,mask
function capture(a,b,c,d){
 for(let y=c;y<=d;y++){
  for(let i=y*w+a;i<=y*w+b;i++)if(mask[i]!==stamp){
   mask[i]=stamp;layer[i]=previous[i]=pixels[i];layerZ[i]=depth[i]
  }
 }
}
function mesh(o){

let g=o.geometry,attr=g.attributes.position,cs=g.attributes.color,idx=g.index?.array,num=idx?idx.length:attr.count
const skin=o.isSkinnedMesh&&g.attributes.skinIndex,weights=g.attributes.skinWeight
if(skin){
 inverse.multiplyMatrices(o.matrixWorld,o.bindMatrixInverse)
 const sk=o.skeleton
 for(let i=0;i<sk.bones.length;i++){
  const t=bones[i]??=new T.Matrix4()
  t.multiplyMatrices(sk.bones[i].matrixWorld,sk.boneInverses[i]).multiply(o.bindMatrix).premultiply(inverse)
 }
}
const projected=g.userData.screen??=new Float32Array(attr.count*3)
let vv=g.userData.cache??=new Float32Array(attr.count*3)
let leftmost=Infinity,rightmost=-Infinity,highest=Infinity,lowest=-Infinity
const pack=skin&&!o.morphTargetInfluences?weld(g,attr,skin,weights):null
const compact=queue&&pack?dense(pack,attr,skin,weights):null
const faces=pack?.faces
if(compact?.rigid){
 ;[leftmost,rightmost,highest,lowest]=rigidProjection(compact,bones,vv,projected,m,w,h)
}else for(let i=0;i<(pack?pack.ids.length:attr.count);i++){
 const k=pack?pack.ids[i]:i
 const offset=(compact?i:k)*3
 if(compact&&compact.bones[i]>=0)v.fromArray(compact.xyz,offset).applyMatrix4(bones[compact.bones[i]])
 else if(skin&&weights.getX(k)===1&&!o.morphTargetInfluences)v.fromBufferAttribute(attr,k).applyMatrix4(bones[skin.getX(k)])
 else o.getVertexPosition(k,v).applyMatrix4(o.matrixWorld)
 v.toArray(vv,offset)
 project(offset,vv[offset],vv[offset+1],vv[offset+2],projected)
 const px=projected[offset],py=projected[offset+1]
 leftmost=Math.min(leftmost,px);rightmost=Math.max(rightmost,px)
 highest=Math.min(highest,py);lowest=Math.max(lowest,py)
}
if(rightmost<0||leftmost>w-1||lowest<0||highest>h-1)return
x0=Math.max(0,Math.min(x0,Math.floor(leftmost)));x1=Math.min(w-1,Math.max(x1,Math.ceil(rightmost)))
y0=Math.max(0,Math.min(y0,Math.floor(highest)));y1=Math.min(h-1,Math.max(y1,Math.ceil(lowest)))
if(capturing)capture(Math.max(0,Math.floor(leftmost)),Math.min(w-1,Math.ceil(rightmost)),Math.max(0,Math.floor(highest)),Math.min(h-1,Math.ceil(lowest)))
if(queue)queue.rig(o,projected,compact?.xyz.length)
if(compact){
 queue.faces(compact,projected,vv,cs,idx,o.material.color,w,h)
 queue.save(projected)
 return
}
for(let j=0;j<num;j+=3){
let a=idx?idx[j]:j,b=idx?idx[j+1]:j+1,c=idx?idx[j+2]:j+2

const source=a
if(pack){a=faces[j];b=faces[j+1];c=faces[j+2]}else{a*=3;b*=3;c*=3}
let x=vv[a],y=vv[a+1],z=vv[a+2]
// Reject faces that cannot contain an integer sample before shading.
const left=Math.min(projected[a],projected[b],projected[c]),right=Math.max(projected[a],projected[b],projected[c])
if(right<0||left>w-1||Math.ceil(left)>right)continue
const top=Math.min(projected[a+1],projected[b+1],projected[c+1]),bottom=Math.max(projected[a+1],projected[b+1],projected[c+1])
if(bottom<0||top>h-1||Math.ceil(top)>bottom)continue
if(queue){
 const ux=projected[b]-projected[a],uy=projected[b+1]-projected[a+1]
 const vx=projected[c]-projected[a],vy=projected[c+1]-projected[a+1]
 if(Math.abs(ux*vy-uy*vx)<.005)continue
}
if(cs)co.fromBufferAttribute(cs,source);else co.copy(o.material.color)
let ux=vv[b]-x,uy=vv[b+1]-y,uz=vv[b+2]-z,vx=vv[c]-x,vy=vv[c+1]-y,vz=vv[c+2]-z
let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
let l=.51+.71*Math.max(0,(-.44*nx+.86*ny+.36*nz)/Math.sqrt(nx*nx+ny*ny+nz*nz+.00000001))
if(queue)queue.triangle(a,b,c,color(co,l))
else tri(a,b,c,color(co,l),!o.material.depthTest,h-1,projected)
}
if(queue)queue.save(projected)
}
// The backdrop includes opaque terrain, water and the rest of the herd.
// Keep its depth as well as its colour. Restore only the previous silhouette's
// bounds, then upload the union of both footprints if any pixels changed.
function pose(full){
 const l=x0,r=x1,u=y0,b=y1
 if(!full)for(let y=u;y<=b;y++){
   const start=y*w+l,end=y*w+r+1
   for(let i=start;i<end;i++)if(mask[i]===stamp){pixels[i]=layer[i];depth[i]=layerZ[i]}
 }
 bounds()
 capturing=true
 active.updateMatrixWorld(true)
 active.traverseVisible(o=>{if(o.isMesh)mesh(o)})
 capturing=false
 if(full){
  for(let y=y0;y<=y1;y++)for(let i=y*w+x0;i<=y*w+x1;i++)if(mask[i]===stamp)previous[i]=pixels[i]
  return
 }
 const left=Math.min(l,x0),right=Math.max(r,x1),top=Math.min(u,y0),bottom=Math.max(b,y1)
 if(left>right||top>bottom)return
 let changed=false
 for(let y=top;y<=bottom;y++){
  for(let i=y*w+left;i<=y*w+right;i++){
   if(mask[i]===stamp&&previous[i]!==pixels[i]){changed=true;previous[i]=pixels[i]}
  }
 }
 if(changed)ctx.putImageData(image,0,0,left,top,right-left+1,bottom-top+1)
}
let previous
return {gpu:queue,present(){if(active)pose(false)},shadowMap:{},setPixelRatio(){},setSize(x,y){rows.length=0;groundCache=groundLayer();active=null;mask=layer=layerZ=previous=null;dpr=Math.min(1,1152/x,890/y);w=Math.round(x*dpr);h=Math.round(y*dpr);if(!gl?.send){cv.width=w;cv.height=h}if(queue)return;image=ctx.createImageData(w,h);pixels=new Uint32Array(image.data.buffer);depth=new Float32Array(w*h)},render(scene,camera,sheet,focus,animate,stampTime){
active=focus?.visible?focus:null
if(active)active.visible=false
cam=camera
if(queue){
 // The scene owns complete, independent GLB roots. The selected model
 // is drawn last and still requires its entire skeleton updated.
 scene.updateWorldMatrix(false,false)
 for(const root of scene.children)if(root.visible||root===active)root.updateMatrixWorld(true)
}else scene.updateMatrixWorld()
m=matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements;if(queue)queue.begin(m,w,h);else{depth.fill(9);pixels.fill(0xffefd6b2)}
scene.traverseVisible(o=>{if(o.userData?.terrain?.layered){if(queue){boxes(o,1);boxes(o,2)}else groundCache.prepare(o,m,pixels,depth,boxes)}else if(o.isInstancedMesh)boxes(o);else if(o.isMesh&&o.material.depthTest)mesh(o)})
if(queue)queue.group(-1)
if(sheet)sheet((a,b,c,pigment,light,cell)=>{
 if(queue)queue.water(cell)
 project(0,a.x,a.z,-a.y);project(3,b.x,b.z,-b.y);project(6,c.x,c.z,-c.y)
 if(fastRGB()){
  const v=Math.floor(pigment)
  co.r=linearByte[v>>16&255];co.g=linearByte[v>>8&255];co.b=linearByte[v&255]
 }else co.setHex(pigment)
 tri(0,3,6,color(co,light))
},queue?m:null)
scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.depthTest)mesh(o)})
if(queue){if(active){active.visible=true;active.traverseVisible(o=>{if(o.isMesh)mesh(o)})}queue.finish(w,h,animate,stampTime);return}
if(active){
 active.visible=true
 layer??=new Uint32Array(w*h);layerZ??=new Float32Array(w*h);previous??=new Uint32Array(w*h)
 mask??=new Uint16Array(w*h)
 if(++stamp>=65536){mask.fill(0);stamp=1}
 pose(true)
}
ctx.putImageData(image,0,0)
}}
}
