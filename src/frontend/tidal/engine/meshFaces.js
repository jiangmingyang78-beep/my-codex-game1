// Decode normalized attributes once per version. Material tint remains live.
function colors(mesh,cs,idx){
 if(!cs)return null
 if(mesh.colors!==cs||mesh.version!==cs.version){
  const rgb=new Float64Array(mesh.faces.length)
  const ambient=mesh.ambient=new Uint32Array(rgb.length/3)
  for(let i=0;i<rgb.length;i+=3){
   const k=idx?idx[i]:i
   rgb[i]=cs.getX(k);rgb[i+1]=cs.getY(k);rgb[i+2]=cs.getZ(k)
   ambient[i/3]=tint(rgb[i],rgb[i+1],rgb[i+2],.51)
  }
  mesh.rgb=rgb;mesh.colors=cs;mesh.version=cs.version
 }
 return mesh.rgb
}
function channel(c,l){return Math.min(255,Math.round(255*Math.sqrt(c*l)))}
function tint(r,g,b,l){
 return 0xff000000|(channel(b,l)<<16)|(channel(g,l)<<8)|channel(r,l)
}
// The unlit side always uses the same ambient coefficient. Keep the
// original order of operations on the lit side, including world rounding.
export function writeFaces(mesh,p,v,cs,idx,color,w,h,base,out,n){
 const ids=mesh.faces,rgb=colors(mesh,cs,idx)
 const ambient=rgb?mesh.ambient:null,flat=rgb?0:tint(color.r,color.g,color.b,.51)
 for(let j=0,f=0;j<ids.length;j+=3,f++){
  const a=ids[j],b=ids[j+1],c=ids[j+2]
  const x=p[a],y=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1]
  const left=Math.min(x,bx,cx),right=Math.max(x,bx,cx)
  if(right<0||left>w-1||Math.ceil(left)>right)continue
  const top=Math.min(y,by,cy),bottom=Math.max(y,by,cy)
  if(bottom<0||top>h-1||Math.ceil(top)>bottom)continue
  if(Math.abs((bx-x)*(cy-y)-(by-y)*(cx-x))<.005)continue
  const ux=v[b]-v[a],uy=v[b+1]-v[a+1],uz=v[b+2]-v[a+2]
  const vx=v[c]-v[a],vy=v[c+1]-v[a+1],vz=v[c+2]-v[a+2]
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
  const dot=-.44*nx+.86*ny+.36*nz
  out[n++]=base+a/3;out[n++]=base+b/3;out[n++]=base+c/3
  if(dot<=0)out[n++]=ambient?ambient[f]:flat
  else{
   const l=.51+.71*(dot/Math.sqrt(nx*nx+ny*ny+nz*nz+.00000001))
   out[n++]=rgb?tint(rgb[j],rgb[j+1],rgb[j+2],l):tint(color.r,color.g,color.b,l)
  }
 }
 return n
}
