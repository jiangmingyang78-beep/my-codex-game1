// Wet/dry isocontour, clipped in world space before projection. The grid is never modified.
const {min,max,abs,sin,cos,sqrt,floor}=Math
const palette=[0x80ceb3,0x52ccb8,0x25c1bd,0x12b3c3,0x059ec1,0x098ebd,0x087db6,0x126ead,0x15599a]
// River geometry only moves on ledger steps. Rebuild after a restore
// even if the restored clock happens to match the cached step.
const shifts=new WeakMap()
function offsets(B,X,Y,N){
 const cached=shifts.get(B)
 if(cached&&cached.time===B.time&&cached.land===B.land)return cached.table
 const table=cached?.table??new Array(N)
 const touched=cached?.touched??[]
 for(const i of touched)table[i]=undefined
 touched.length=0
 for(const b of B.groups)if(b.axis&&!b.neck?.cut){
  for(let j=1;j<b.track.length-1;j++){
   const i=b.track[j]
   touched.push(i)
   table[i]=[.68*(b.axis[j*2]-X(i)),.68*(b.axis[j*2+1]-Y(i))]
  }
 }
 shifts.set(B,{time:B.time,land:B.land,table,touched})
 return table
}
export function surface(S,h,d,t,zoom,bounds,show,otter,paint,mix,haze,matrix){
 const {W,H,bed,B,X,Y}=S,[x0,x1,y0,y1]=bounds
 let cell
 const flow=[0,0]
 const shift=offsets(B,X,Y,W*H)
 function sample(x,y){
  let i=x+y*W,v=d[i],wet=S.env.wet(i,v)&&(show||S.seen[i])
  const f=shift[i],a=x+(f?.[0]||0),b=y+(f?.[1]||0)
  let ox=a-otter[0],oy=b-otter[1],r=sqrt(ox*ox+oy*oy)
  S.env.flow(i,v,flow)
  const u=flow[0],vv=flow[1],wx=S.eco.wx[i],wy=S.eco.wy[i]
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
 // Cull whole cells only. The four shifted corners bound all shoreline
 // points horizontally. Bound height separately as clips borrow the wet
 // height. Include waves (.073), shore (.006), rim (.009) and roundoff.
 function outside(x,y,i){
  const m=matrix
  if(!m)return false
  const j=i-W
  const a=shift[j-1],b=shift[j],c=shift[i-1],e=shift[i]
  let left=x-1,right=x,top=y-1,bottom=y
  if(a||b||c||e){
   left+=min(a?.[0]||0,b?.[0]||0,c?.[0]||0,e?.[0]||0)
   right+=max(a?.[0]||0,b?.[0]||0,c?.[0]||0,e?.[0]||0)
   top+=min(a?.[1]||0,b?.[1]||0,c?.[1]||0,e?.[1]||0)
   bottom+=max(a?.[1]||0,b?.[1]||0,c?.[1]||0,e?.[1]||0)
  }
  const lo=min(h[i],h[i-1],h[j],h[j-1])-.1
  const hi=max(h[i],h[i-1],h[j],h[j-1],(bed[i]+d[i])*.55,(bed[i-1]+d[i-1])*.55,
   (bed[j]+d[j])*.55,(bed[j-1]+d[j-1])*.55)+.21
  const cx=(right+left)*.5,cy=(top+bottom)*.5,cz=(hi+lo)*.5
  for(let k=0;k<2;k++){
   const mid=m[k]*cx+m[k+4]*cz-m[k+8]*cy+m[k+12]
   const radius=(abs(m[k])*(right-left)+abs(m[k+4])*(hi-lo)+abs(m[k+8])*(bottom-top))*.5
   if(abs(mid)>1.0001+radius)return true
  }
  return false
 }
 let prev=[],row=[]
 for(let y=y0;y<=y1;y++){
  for(let x=x0;x<=x1;x++){
   let i=x+y*W
   cell=i
   row[x]=null
   if(x===x0||y===y0)continue
   const j=i-W
   if(d[i]<.000001&&d[i-1]<.000001&&d[j]<.000001&&d[j-1]<.000001)continue
   if(!show&&!S.seen[i]&&!S.seen[i-1]&&!S.seen[j]&&!S.seen[j-1])continue
   // A shoreline needs at least one exposed wet corner.
   if(!S.env.wet(i,d[i])&&!S.env.wet(i-1,d[i-1])&&!S.env.wet(j,d[j])&&!S.env.wet(j-1,d[j-1]))continue
   if(outside(x,y,i))continue
   if(!show&&(d[i]<.000001||!S.seen[i])&&(d[i-1]<.000001||!S.seen[i-1])&&
     (d[j]<.000001||!S.seen[j])&&(d[j-1]<.000001||!S.seen[j-1]))continue
   const a=prev[x-1]??=sample(x-1,y-1),b=prev[x]??=sample(x,y-1)
   const c=row[x]=sample(x,y),e=row[x-1]??=sample(x-1,y)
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
