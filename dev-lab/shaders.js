export const vertex = `#version 300 es
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
out vec4 color;
uniform int pan;
uniform float t;
ivec2 ring(ivec2 p){ return ivec2((p.x+pan)%320,p.y); }
`;

// The ring slot is world X modulo width. Only new strips reject their history.
// Store positive and negative halves of the wave separately for UNORM targets.
export const evolve = `${header}
uniform sampler2D history;
uniform int oldPan,truncate8,impulse,frozen;
uniform vec2 foot;
uniform float dt;
vec4 prior(ivec2 p){
  int x=p.x+pan;
  if(x<oldPan||x>=oldPan+320||p.y<0||p.y>=180||p.x<0||p.x>=320) return vec4(0);
  return texelFetch(history,ring(p),0);
}
float wave(ivec2 p){
  vec4 h=prior(p); return h.g-h.b;
}
void main(){
  ivec2 slot=ivec2(gl_FragCoord.xy);
  ivec2 p=ivec2((slot.x-pan+320)%320,slot.y);
  vec4 last=prior(p);
  vec2 world=vec2(p)+vec2(float(pan),0.);
  float grass=last.r*exp(-dt*1.35);
  float height=last.g-last.b;
  float velocity=last.a*2.-1.;
  if(last.a==0.) velocity=0.;
  if(truncate8==1) velocity=last.a==0.?0.:(last.a*255.-128.)/127.;
  float lap=wave(p+ivec2(1,0))+wave(p-ivec2(1,0))+wave(p+ivec2(0,1))+wave(p-ivec2(0,1))-4.*height;
  float k=min(1.,dt*60.);
  velocity=(velocity+.36*lap*k)*exp(-dt*2.1);
  height+=velocity*k;
  if(impulse>0){
    if(distance(foot,world)<7. || (impulse==2&&distance(vec2(108.,104.),vec2(p))<8.)) grass=1.;
    if(distance(foot,world)<3. || (impulse==2&&distance(vec2(110.,148.),vec2(p))<3.)) height=.85;
  }
  if(p.y<126 || (frozen==1 && world.x>=245.)){height=0.;velocity=0.;}
  float v=velocity*.5+.5;
  if(truncate8==1){
    grass=floor(grass*255.)/255.;
    height=sign(height)*floor(abs(height)*255.)/255.;
    v=(128.+round(velocity*127.))/255.;
  }
  color=vec4(grass,max(0.,height),max(0.,-height),v);
}`;

const shared = `${header}
uniform sampler2D ramp,history;
uniform int memory,lens;
vec3 paint(int id,int level){
  if(id==11) return vec3(1.,.86,.52);
  return texelFetch(ramp,ivec2(clamp(level,0,4),id),0).rgb;
}
vec4 field(ivec2 p){
  if(memory==0)return vec4(0.);
  return texelFetch(history,ring(p),0);
}
`;
export const scene = `${shared}
uniform sampler2D ground,leaves,light;
uniform int soft,bands,lit,mode,cover,num;
uniform vec3 people[4];
const int bayer[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
bool body(ivec2 d){
  int x=abs(d.x), y=d.y;
  return (x<=3&&y>=-14&&y<=-9)||(x<=4&&y>=-8&&y<=-3)||(x>=1&&x<=3&&y>=-2&&y<=0);
}
bool edge(ivec2 d){
  return body(d+ivec2(0,1))||body(d-ivec2(0,1))||body(d+ivec2(1,0))||body(d-ivec2(1,0));
}
vec3 shade(ivec2 w,vec4 m){
  int id=int(m.r);
  vec3 base=paint(id,int(m.g));
  if(lit==0||id==11)return base;
  vec4 l=texelFetch(light,w,0)*255.;
  if(l.a>0.)return l.a>200.?vec3(1.,.58,.13):vec3(1.,.95,.61);
  vec2 n=(m.ba-128.)/128.;
  vec3 normal=normalize(vec3(n,sqrt(max(.01,1.-dot(n,n)))));
  vec3 ray=normalize(vec3((l.gb-128.)/127.,.59));
  float diffuse=max(dot(normal,ray),0.);
  if(bands>1)diffuse=floor(diffuse*float(bands-1)+.5)/float(bands-1);
  float power=l.r/16.;
  float v=soft==1?power/(1.+.68*power):power;
  return base+vec3(.72,.36,.12)*v*(.24+.76*diffuse);
}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), w=p+ivec2(pan,0);
  vec4 m=round(texelFetch(ground,w,0)*255.);
  float bend=field(p).r;
  if(m.r==3. && bend>0. && abs(w.x-80)>4 && abs(w.x-174)>4){
    int shift=int(round(bend*4.));
    m=round(texelFetch(ground,ivec2(max(w.x-shift,0),w.y),0)*255.);
  }
  vec3 c=shade(w,m);
  vec4 leaf=round(texelFetch(leaves,w,0)*255.);
  bool tree=cover==1 && leaf.r>0.;
  bool mask=false, outline=false, silhouette=false;
  for(int j=0;j<4;j++){
    if(j>=num) break;
    ivec2 d=w-ivec2(people[j].xy);
    if(body(d)){
      vec3 coat=j==0?vec3(1.,.48,.1):vec3(.37,.92,.84);
      c=d.y<-11?coat*.68:d.y<-8?vec3(1.,.82,.56):d.y<-3?coat:vec3(.13,.13,.2);
      if(d.y== -10 && d.x==2)c=vec3(.08);
    }
    if(people[j].z>.5 && w.y<98){
      mask=mask||length(vec2(d+ivec2(0,7))*vec2(1.,.8))<13.;
      silhouette=silhouette||body(d);
      outline=outline||edge(d);
    }
  }
  if(tree){
    vec3 top=shade(w,leaf);
    int rank=bayer[(w.y&3)*4+(w.x&3)];
    if(!mask)c=top;
    else if(mode==0)c=mix(c,top,.34);
    else if(mode==1)c=rank<8?top:c;
    else if(mode==2)c=silhouette?vec3(.065,.085,.13):outline?vec3(1.,.9,.52):top;
    else c=rank<4?top:c;
  }
  if(lens==1 && w.y>=64 && w.y<118)c=mix(c,vec3(.28,1.,.66),min(1.,bend*16.));
  color=vec4(c,1.);
}`;

export const coast = `${shared}
uniform sampler2D image,tracks;
uniform int shore,reflectOn,ice,snow,grade;
uniform vec2 foot;
uniform float sunset;
void main(){
  ivec2 p=ivec2(int(gl_FragCoord.x),179-int(gl_FragCoord.y));
  int x=p.x+pan,y=p.y;
  vec3 c=texelFetch(image,p,0).rgb;
  float f=float(x), row=float(y);
  bool frozen=ice==1 && x>=245;
  float phase=fract(t*.26+.036*sin(f*.09));
  float wash=phase<.2?phase/.2:(1.-phase)/.8;
  int reach=126-int(round(7.*wash));
  if(frozen && y>=118){
    c=paint(8,2+int(sin(row*.7+f*.1)>.85)-int((x+3*y)%31==0));
  }else if(shore==1 && y>=reach){
    vec4 v=field(p);
    float wave=v.g-v.b;
    int shift=int(round(2.*sin(row*1.33+t*2.)+sin(row*.32-t)+wave*17.));
    int mirrorY=clamp(251-y,0,125);
    vec3 reflected=texelFetch(image,ivec2(clamp(p.x+shift,0,319),mirrorY),0).rgb;
    c=paint(7,2+int(sin(row*.7+f*.05+t)>.94));
    if(reflectOn==1)c=mix(c,reflected,.54);
    if(y==reach || (y==reach+1 && x%5<2))c=paint(8,4);
    if(wave>.028)c+=vec3(.24,.31,.33);
    if(lens==1)c+=vec3(.15,.85,1.)*min(abs(wave)*32.,1.);
  }else if(shore==1&&y>=119){
    float retreat=.2+.8*float(y-119)/7.;
    float since=fract(phase-retreat);
    c=paint(6,since<.12?0:since<.26?1:3);
  }
  if(snow==1)c=mix(c,paint(1,0),texelFetch(tracks,p,0).r*.88);
  // Restore the scout above the shoreline composite, with submerged boots.
  vec2 delta=vec2(f,row)-foot;
  if(foot.y>=118. && abs(delta.x)<=4. && delta.y>=-14. && delta.y<=0.
    && (frozen||shore==0||delta.y< -2.))c=texelFetch(image,p,0).rgb;
  if(grade==1)c=mix(c,vec3(.035,.085,.31),sunset*.73);
  color=vec4(c,1.);
}`;
