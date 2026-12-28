import {residentStream} from './residentStream.js'
// Integer samples and the same barycentric acceptance as the CPU rasterizer.
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 A;
layout(location=1) in vec3 B;
layout(location=2) in vec3 C;
layout(location=3) in vec4 pigment;
layout(location=4) in float limitY;
layout(location=5) in vec3 priorA;
layout(location=6) in vec3 priorB;
layout(location=7) in vec3 priorC;
uniform float phase;
uniform highp sampler2D points;
uniform bool indexed;
layout(location=8) in vec3 ids;
// Two vertices share three RGBA32F texels. Fetch both addresses
// independently because a pair may straddle a texture row.
vec4 pointData(int i){
 return texelFetch(points,ivec2(i&2047,i>>11),0);
}
vec3 vertex(float id){
 int k=int(id)*3;
 vec4 a=pointData(k>>1),b=pointData((k>>1)+1);
 if((k&1)==0)return mix(vec3(a.w,b.xy),a.xyz,phase);
 return mix(b.yzw,vec3(a.zw,b.x),phase);
}
uniform vec2 screen;
flat out vec4 shade;
flat out vec4 bary;
flat out vec3 anchor;
flat out vec2 slope;
void main(){
 vec3 a=mix(priorA,A,phase),b=mix(priorB,B,phase),c=mix(priorC,C,phase);
 if(indexed){a=vertex(ids.x);b=vertex(ids.y);c=vertex(ids.z);}
 vec3 u=b-a,v=c-a;
 float det=u.x*v.y-u.y*v.x;
 vec2 lo=ceil(min(a.xy,min(b.xy,c.xy))),hi=floor(max(a.xy,max(b.xy,c.xy)));
 hi.y=min(hi.y,indexed?screen.y-1.:limitY);
 vec2 xy=mix(lo,hi+1.,vec2(gl_VertexID&1,gl_VertexID>>1));
 if(any(greaterThan(lo,hi))||abs(det)<.005)xy=vec2(-10.);
 gl_Position=vec4(xy/screen*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 anchor=a; bary=vec4(v.y,-v.x,-u.y,u.x)/det;
 slope=vec2(u.z,v.z); shade=pigment;
}`
const fs=`#version 300 es
precision highp float;
uniform vec2 screen;
flat in vec4 shade;
flat in vec4 bary;
flat in vec3 anchor;
flat in vec2 slope;
out vec4 colour;
void main(){
 vec2 d=vec2(gl_FragCoord.x,screen.y-gl_FragCoord.y)-.5-anchor.xy;
 vec2 f=vec2(dot(d,bary.xy),dot(d,bary.zw));
 if(f.x<-.0002||f.y<-.0002||f.x+f.y>1.0002)discard;
 float z=anchor.z+dot(f,slope);
 gl_FragDepth=z<-.0625?-z:.0625*(1.-(z+.0625)/1.0625);
 colour=shade;
}`
export function pipeline(gl){
 const program=gl.createProgram()
 for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(kind)
  gl.shaderSource(s,source);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s);gl.deleteShader(s)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.depthFunc(gl.GREATER);gl.clearDepth(0)
 let width=0,height=0
 const fb=gl.createFramebuffer(),rgb=gl.createRenderbuffer(),depth=gl.createRenderbuffer()
 function attach(obj,fmt,point,w,h){
  gl.bindRenderbuffer(gl.RENDERBUFFER,obj)
  gl.renderbufferStorage(gl.RENDERBUFFER,fmt,w,h)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,point,gl.RENDERBUFFER,obj)
 }
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.DITHER);gl.disable(gl.BLEND)
 gl.clearColor(178/255,214/255,239/255,1)
 const screen=gl.getUniformLocation(program,'screen'),phase=gl.getUniformLocation(program,'phase')
 const stream=residentStream(gl,program)
 return {
  stage:stream.stage,use:stream.use,
  upload(data,n,model){stream.use(stream.stage(data,n,model))},
  draw(f){
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
   if(width!==w||height!==h){
    attach(rgb,gl.RGBA8,gl.COLOR_ATTACHMENT0,w,h)
    attach(depth,gl.DEPTH_COMPONENT32F,gl.DEPTH_ATTACHMENT,w,h)
    width=w;height=h
    gl.viewport(0,0,w,h);gl.uniform2f(screen,w,h)
   }
   gl.uniform1f(phase,f)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   stream.draw()
   gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null)
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST)
  }
 }
}
