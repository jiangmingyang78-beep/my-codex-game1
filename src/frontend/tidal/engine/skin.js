// Wet/dry isocontour, clipped in world space before projection. The grid is never modified.
const {min,max,abs,sin,cos,sqrt,floor}=Math
const palette=[0x80ceb3,0x52ccb8,0x25c1bd,0x12b3c3,0x059ec1,0x098ebd,0x087db6,0x126ead,0x15599a]
export function surface(S,h,d,t,zoom,bounds,show,otter,paint,mix,haze){
 const {W,H,bed,B,X,Y}=S,[x0,x1,y0,y1]=bounds
 let cell
 const shift=new Map()
 for(let b of B.groups)if(b.axis&&!b.neck?.cut){
  for(let j=1;j<b.track.length-1;j++){
   let i=b.track[j],x=X(i),y=Y(i)
   if(x<x0||x>x1||y<y0||y>y1)continue
   shift.set(i,[.68*(b.axis[j*2]-x),.68*(b.axis[j*2+1]-y)])
  }
 }
 function sample(x,y){
  let i=x+y*W,v=d[i],wet=S.env.wet(i,v)&&(show||S.seen[i])
  const f=shift.get(i),a=x+(f?.[0]||0),b=y+(f?.[1]||0)
  let ox=a-otter[0],oy=b-otter[1],r=sqrt(ox*ox+oy*oy)
  const [u,vv]=S.env.flow(i,v),[wx,wy]=S.env.air(i)
  const phase=.75*a+b*1.23-t*.067+.21*Math.tanh(wx+wy)+.32*Math.tanh(u+vv)
  let z=max(h[i]+.068,(bed[i]+v)*.55+.101)+.011*sin(phase)+(r<3?.062*sin(4*r-t*.22)*(1-r/3):0)
  let w=wet?min(1,.34+sqrt(v)*.84):-.62
  if(!wet&&B.id[i]<0)w=-.61-min(.35,bed[i]*3)
  let s=B.land.buds.get(i)
  return {x:a,y:b,z,wet,w,d:v,m:s?min(.9,(s.m[0]+s.m[1])*.95/max(s.v,.001)*120):haze(i),o:B.land.ox.has(i)?1:0}
 }
 function clip(a,b){
  let f=a.w/(a.w-b.w)
  let x=a.x+f*(b.x-a.x),y=a.y+f*(b.y-a.y)
  f+=.091*sin(x*2.4-y*1.73)+.052*sin(y*4.07+x*1.63)
  f=min(.91,max(.09,f))
  let water=a.w>0?a:b
  return {x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y),z:water.z+.006,d:.009,m:water.m,o:water.o,w:0}
 }
 function face(a,b,c){
  let v=(a.d+b.d+c.d)/3,k=min(7.999,4.67*Math.log(1+5.61*v)),l=floor(k)
  let color=mix(palette[l],palette[l+1],k-l)
  if(a.o+b.o+c.o>0)color=mix(color,0x348b7e,(a.o+b.o+c.o)*.25)
  color=mix(color,0x8fac90,(a.m+b.m+c.m)*.26)
  const phase=sin(2.54*a.x+1.85*b.y-.036*t)+.43*cos(1.54*b.x-2.82*c.y+.065*t)
  paint(a,b,c,color,.965+.034*phase,cell)
 }
 function shore(a,b,c){
  let w=a.w>0,u=b.w>0,v=c.w>0
  if(w&&u&&v){face(a,b,c);return}
  if(!w&&!u&&!v)return
  if(u!==v){if(w===u){let x=a;a=c;c=b;b=x}else{let x=a;a=b;b=c;c=x}}
  const p=clip(a,b),q=clip(a,c)
  if(a.w>0)face(a,p,q)
  else {face(b,c,p);face(p,c,q)}
  // Narrow waterline; width responds to local waves.
  const light=.5+.5*sin(p.x*2.6+p.y*2.1-t*.048)
  function rim(i,j){
   let r=.09+.09*light
   return {x:i.x+r*(j.x-i.x),y:i.y+r*(j.y-i.y),z:i.z+.009+r*(j.z-i.z)}
  }
  const m=rim(p,a.w>0?a:b),n=rim(q,a.w>0?a:c)
  let pigment=mix(0x79cdb3,0xd4f1cf,light*.8)
  paint(p,q,n,pigment,1,cell);paint(p,n,m,pigment,1,cell)
 }
 let prev=[],row=[]
 for(let y=y0;y<=y1;y++){
  for(let x=x0;x<=x1;x++){
   let i=x+y*W
   cell=i
   if(d[i]<.000001||(!show&&!S.seen[i]))row[x]=null
   else row[x]=sample(x,y)
   if(x===x0||y===y0||!(row[x]||row[x-1]||prev[x]||prev[x-1]))continue
   let a=prev[x-1]||sample(x-1,y-1),b=prev[x]||sample(x,y-1),c=row[x]||sample(x,y),e=row[x-1]||sample(x-1,y)
   let count=+a.wet+b.wet+c.wet+e.wet
   if(!count)continue
   if(count===4){face(a,b,c);face(a,c,e);continue}
   const v=[a,b,c,e],sum=k=>v.reduce((n,u)=>n+(u.wet?u[k]:0),0)/count
   const m={x:(a.x+b.x+c.x+e.x)/4,y:(a.y+b.y+c.y+e.y)/4,w:(a.w+b.w+c.w+e.w)*.25,z:sum('z'),d:sum('d')*.8,m:sum('m'),o:sum('o')}
   shore(a,b,m);shore(b,c,m);shore(c,e,m);shore(e,a,m)
  }
  let tmp=prev;prev=row;row=tmp
 }
}
