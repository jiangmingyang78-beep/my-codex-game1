// Decode normalized attributes once per version. Material tint remains live.
function colors(mesh,cs,idx){
 if(!cs)return null
 if(mesh.colors!==cs||mesh.version!==cs.version){
  const rgb=new Float64Array(mesh.faces.length)
  for(let i=0;i<rgb.length;i+=3){
   const k=idx?idx[i]:i
   rgb[i]=cs.getX(k);rgb[i+1]=cs.getY(k);rgb[i+2]=cs.getZ(k)
  }
  mesh.rgb=rgb;mesh.colors=cs;mesh.version=cs.version
 }
 return mesh.rgb
}
function channel(c,l){return Math.min(255,Math.round(255*Math.sqrt(c*l)))}
export function writeFaces(mesh,p,v,cs,idx,color,w,h,base,out,n){
 const ids=mesh.faces,rgb=colors(mesh,cs,idx)
 for(let j=0;j<ids.length;j+=3){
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
  const l=.51+.71*Math.max(0,(-.44*nx+.86*ny+.36*nz)/Math.sqrt(nx*nx+ny*ny+nz*nz+.00000001))
  const red=channel(rgb?rgb[j]:color.r,l),green=channel(rgb?rgb[j+1]:color.g,l),blue=channel(rgb?rgb[j+2]:color.b,l)
  out[n++]=base+a/3;out[n++]=base+b/3;out[n++]=base+c/3
  out[n++]=0xff000000|(blue<<16)|(green<<8)|red
 }
 return n
}
