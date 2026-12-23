import wildlife from "virtual:meadow-art";
import { H, W, world } from "./field.js";
import { renderer } from "./renderer.js";

if (!import.meta.env.DEV) throw Error("Development only");

const meadow = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D atlas, meadow, history;
uniform vec2 foot;
uniform float t;
uniform int facing, pose;
out vec4 color;

void main(){
  ivec2 p=ivec2(gl_FragCoord.x,180.-gl_FragCoord.y);
  vec4 seed=texelFetch(meadow,p,0);
  vec3 grass=mix(vec3(.08,.19,.22),vec3(.23,.40,.28),seed.b);
  ivec2 hare=p-ivec2(foot)+ivec2(16,23);
  ivec2 skunk=p-ivec2(210,60)+ivec2(14,15);
  int depth=-1;
  vec4 fur=vec4(0.);
  if(all(greaterThanEqual(skunk,ivec2(0))) && all(lessThan(skunk,ivec2(28,16)))){
    fur=texelFetch(atlas,skunk/2+ivec2(16*int(mod(t*.65,2.)),12),0);
    if(fur.a>.5) depth=60;
  }
  if(all(greaterThanEqual(hare,ivec2(0))) && all(lessThan(hare,ivec2(32,24)))){
    if(facing<0) hare.x=31-hare.x;
    vec4 h=texelFetch(atlas,hare/2+ivec2(pose*16,0),0);
    if(h.a>.5 && int(foot.y)>=depth){fur=h;depth=int(foot.y);}
  }
  // Paint roots in depth order. A blade can cover fur only from a nearer row.
  for(int i=0;i<=16;i++){
    int y=p.y+i;
    if(y>=180 || y<=depth) continue;
    float wind=sin(float(p.x)*.043+float(y)*.08-t*1.4);
    ivec2 root=ivec2(clamp(p.x-int(float(i)*(wind*.19+.18)),0,319),y);
    vec4 tuft=texelFetch(meadow,root,0);
    if(tuft.r<.5) continue;
    float bend=texelFetch(history,root,0).r;
    float height=floor((4.+8.*tuft.b+5.*tuft.g)*(1.-.85*bend));
    if(float(i)>height) continue;
    float v=float(i)/max(height,1.);
    vec3 tip=mix(vec3(.28,.64,.52),vec3(.80,.83,.39),tuft.b);
    grass=mix(vec3(.066,.19,.21),tip,.16+v*.74)*(.68+tuft.g*.48)*(1.-bend*.46);
    if(v==1. && tuft.g>.963) grass=vec3(.97,.88,.61);
    fur.a=0.;
  }
  color=vec4(mix(grass,fur.rgb,fur.a),1.);
}`;

function makeArt() {
  const land = new Uint8Array(world * H * 4);
  const crown = new Uint8Array(land.length);
  for (const [index, { poses, palette }] of wildlife.entries()) {
    for (const [frame, rows] of poses.entries()) {
      for (const [y, row] of rows.entries()) {
        for (const [x, key] of [...row].entries()) {
          if (key === ".") continue;
          const rgb = Number.parseInt(palette[key].slice(1), 16);
          land.set([rgb >> 16, rgb >> 8, rgb, 255], 4 * ((index * 12 + y) * world + frame * 16 + x));
        }
      }
    }
  }
  let seed = 117;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 24;
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const patch = Math.sin(x / 30 + y / 21) + Math.sin(x / 14 - y / 27) + Math.cos(y / 10);
      crown.set([random() > 184 ? 255 : 0, random(), 128 + Math.round(patch * 42), 255], (y * world + x) * 4);
    }
  }
  return { meadow, land, crown };
}

const canvas = document.querySelector("canvas");
const output = document.querySelector("output");
const render = renderer(canvas, makeArt(), location.search.includes("noFloat"));
let x = 78, y = 98, tx = x, ty = y, facing = 1;
function aim(event) {
  if (!event.isPrimary) return;
  if (event.type === "pointerdown") canvas.setPointerCapture(event.pointerId);
  if (!canvas.hasPointerCapture(event.pointerId)) return;
  const box = canvas.getBoundingClientRect();
  tx = Math.max(16, Math.min(W - 16, (event.clientX - box.left) * W / box.width));
  ty = Math.max(24, Math.min(H - 6, (event.clientY - box.top) * H / box.height));
}
canvas.onpointerdown = canvas.onpointermove = aim;
const tracks = new Uint8Array(W * H);
let last, t = 0, format;
function frame(now) {
  const dt = Math.min(.05, (now - (last ?? now)) / 1000);
  last = now;
  t += dt;
  const distance = Math.hypot(tx - x, ty - y);
  const step = Math.min(1, 76 * dt / (distance || 1));
  if (tx !== x) facing = Math.sign(tx - x);
  x += (tx - x) * step;
  y += (ty - y) * step;
  const pose = distance > 0 ? 0 : Number(t % 4 > 3);
  ({ format } = render.frame({ pan: 0, dt, t, foot: [Math.round(x), Math.round(y)],
    memory: true, impulse: 1, tracks, facing, pose, ice: false }));
  output.value = format + "  /  " + Math.round(x) + ", " + Math.round(y);
  requestAnimationFrame(frame);
}
window.meadowLab = { probe: (a, b) => ({ x, y, bend: render.sample(a,b), format, error: render.error(), device: render.device }) };
requestAnimationFrame(frame);
