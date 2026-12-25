import * as T from 'three'
export function software(cv){
const ctx=cv.getContext('2d',{alpha:false}),matrix=new T.Matrix4(),v=new T.Vector3,co=new T.Color
let pixels,depth,image,w,h,cam,m,dpr=1
const vertices=new Float32Array(24)
function color(c,l){let r=Math.min(255,Math.round(255*Math.sqrt(c.r*l))),g=Math.min(255,Math.round(255*Math.sqrt(c.g*l))),b=Math.min(255,Math.round(255*Math.sqrt(c.b*l)));return (255<<24)|(b<<16)|(g<<8)|r}
function tri(a,b,c,rgb,flat=false){
let x=vertices[a],y=vertices[a+1],z=vertices[a+2],u=vertices[b]-x,v=vertices[b+1]-y,p=vertices[c]-x,q=vertices[c+1]-y
let det=u*q-v*p
if(Math.abs(det)<.005)return
let left=Math.max(0,Math.ceil(x+Math.min(0,u,p))),right=Math.min(w-1,Math.floor(x+Math.max(0,u,p))),up=Math.max(0,Math.ceil(y+Math.min(0,v,q))),down=Math.min(h-1,Math.floor(y+Math.max(0,v,q)))
let bz=vertices[b+2]-z,cz=vertices[c+2]-z
q/=det;p/=-det;v/=-det;u/=det
for(let j=up;j<=down;j++){
 let s=(left-x)*q+(j-y)*p,t=(left-x)*v+(j-y)*u,i=j*w+left
 for(let k=left;k<=right;k++,i++,s+=q,t+=v){
 if(s<-.0002||t<-.0002||s+t>1.0002)continue
 let d=z+bz*s+cz*t
 if(flat||depth[i]>d){depth[i]=d;pixels[i]=rgb}
 }}}
function project(i,x,y,z){vertices[i]=(m[0]*x+m[4]*y+m[8]*z+m[12]+1)*w*.5;vertices[i+1]=(1-m[1]*x-m[5]*y-m[9]*z-m[13])*h*.5;vertices[i+2]=m[2]*x+m[6]*y+m[10]*z+m[14]}
function quad(a,b,c,d,l){let k=color(co,l);tri(3*a,3*b,3*c,k);tri(3*a,3*c,3*d,k)}
function boxes(o){
let arr=o.instanceMatrix.array,cs=o.instanceColor?.array
for(let i=0;i<o.count;i++){
let a=i*16,x=arr[a+12],y=arr[a+13],z=arr[a+14],dx=arr[a]*.5,dy=arr[a+5]*.5,dz=arr[a+10]*.5
if(dx<.001||dy<.001||dz<.001)continue
if(Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])>1.02+Math.abs(m[0]*dx)+Math.abs(m[8]*dz)||Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])>1.02+Math.abs(m[5]*dy)+Math.abs(m[1]*dx)+Math.abs(m[9]*dz))continue
if(cs)co.fromArray(cs,i*3);else co.copy(o.material.color)
for(let t=0;t<8;t++)project(3*t,x+(t&1?dx:-dx)+(t&2?1:-1)*arr[a+4]*.5,y+(t&2?dy:-dy),z+(t&4?dz:-dz))
quad(2,3,7,6,1.11)
if(m[2]>0)quad(0,2,6,4,.78);else quad(1,3,7,5,.43)
if(m[10]>0)quad(0,2,3,1,.47);else quad(4,6,7,5,.67)
}}
// Rigid GLB voxels share their bone transform. Build it once per bone,
// keeping Three's vertex path for any blended weights or morph targets.
const bones=[],inverse=new T.Matrix4()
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
let vv=g.userData.cache??=new Float32Array(attr.count*3)
for(let k=0;k<attr.count;k++){
 if(skin&&weights.getX(k)===1&&!o.morphTargetInfluences)v.fromBufferAttribute(attr,k).applyMatrix4(bones[skin.getX(k)])
 else o.getVertexPosition(k,v).applyMatrix4(o.matrixWorld)
 v.toArray(vv,k*3)
}
for(let j=0;j<num;j+=3){
let a=idx?idx[j]:j,b=idx?idx[j+1]:j+1,c=idx?idx[j+2]:j+2
if(cs)co.fromBufferAttribute(cs,a);else co.copy(o.material.color)
a*=3;b*=3;c*=3
let x=vv[a],y=vv[a+1],z=vv[a+2]
project(0,x,y,z);project(3,vv[b],vv[b+1],vv[b+2]);project(6,vv[c],vv[c+1],vv[c+2])
let ux=vv[b]-x,uy=vv[b+1]-y,uz=vv[b+2]-z,vx=vv[c]-x,vy=vv[c+1]-y,vz=vv[c+2]-z
let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
let l=.51+.71*Math.max(0,(-.44*nx+.86*ny+.36*nz)/Math.sqrt(nx*nx+ny*ny+nz*nz+.00000001))
tri(0,3,6,color(co,l),!o.material.depthTest)
}}
return {shadowMap:{},setPixelRatio(){},setSize(x,y){dpr=Math.min(1,1152/x,890/y);w=cv.width=Math.round(x*dpr);h=cv.height=Math.round(y*dpr);image=ctx.createImageData(w,h);pixels=new Uint32Array(image.data.buffer);depth=new Float32Array(w*h)},render(scene,camera,sheet){
cam=camera;scene.updateMatrixWorld();m=matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements;depth.fill(9);pixels.fill(0xffefd6b2)
scene.traverseVisible(o=>{if(o.isInstancedMesh)boxes(o);else if(o.isMesh&&o.material.depthTest)mesh(o)})
if(sheet)sheet((a,b,c,pigment,light)=>{
 project(0,a.x,a.z,-a.y);project(3,b.x,b.z,-b.y);project(6,c.x,c.z,-c.y)
 co.setHex(pigment);tri(0,3,6,color(co,light))
})
scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.depthTest)mesh(o)})
ctx.putImageData(image,0,0)
}}
}
