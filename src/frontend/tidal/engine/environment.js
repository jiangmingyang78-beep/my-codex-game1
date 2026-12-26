// Read-only queries in bed units. The only writer of water/sediment is the river ledger.
import {wind} from './src/world.js'
const shoreline=.026
export const grassHeight=.02
const clamp=x=>Math.max(0,Math.min(1,x))
export function environment(S,w){
 const {B,bed,next,sea}=S
 const depth=i=>B.depth(i)
 const wet=(i,d=depth(i))=>d>(sea[i]?0:shoreline)
 const exposure=(i,height,d=depth(i))=>height>0?clamp(1-d/height):0
 const soil=(i,d=depth(i),wetness=B.wet(i))=>{
  if(sea[i])return 1
  const b=B.groups[B.id[i]]
  return Math.fround(clamp((b?b.soil/b.size*2.35:S.moist[i])+d*.8+wetness*.56))
 }
 const snow=i=>{const b=B.groups[B.id[i]];return b?b.snow/b.size:S.snow[i]}
 const grade=(i,j)=>bed[j]-bed[i]
 const gx=i=>(bed[next[i*4+1]]-bed[next[i*4]])*.5
 const gy=i=>(bed[next[i*4+3]]-bed[next[i*4+2]])*.5
 const relief=i=>bed[i]-Math.min(bed[i],bed[next[i*4]],bed[next[i*4+1]],bed[next[i*4+2]],bed[next[i*4+3]])
 // Discharge per river step, not metres per second. Never use stale unloaded cell velocities.
 function flow(i,d=depth(i),out=[0,0]){
  if(d<=0||sea[i]){out[0]=out[1]=0;return out}
  const wave=B.wave.get(i)
  out[0]=(B.mask[i]?S.fx[i]:0)+(wave?.dx||0)
  out[1]=(B.mask[i]?S.fy[i]:0)+(wave?.dy||0)
  return out
 }
 function air(i,z=0){
  if(z>0&&w.jet)return wind(w,i,z)
  return [w.wx[i],w.wy[i],w.lift[i]]
 }
 // Ground fuel and the crown are different surfaces. Ignition still requires exposed ground.
 function ignition(i){
  const d=depth(i)
  if(sea[i]||exposure(i,grassHeight,d)<=0)return '地表被水覆盖'
  if(snow(i)>=.04)return '积雪覆盖'
  const moisture=soil(i,d)
  if(moisture>=.32)return '土壤过湿'
  if(!S.fire[i]&&w.fuel[i]+w.litter[i]+w.leaf[i]*.25<.035)return '细燃料不足'
  if(!(w.mat.fuel(i,d,moisture)>.025))return '可燃物不足'
  return ''
 }
 const burning=i=>S.fire[i]>0&&!ignition(i)?S.fire[i]:0
 function inspect(i){
  const d=depth(i)
  return {availableHeat:w.mat.fuel(i,d,soil(i,d)),through:w.mat.permeability(i),depth:d,surface:bed[i]+d,wet:wet(i,d),ground:exposure(i,grassHeight,d),crown:exposure(i,.1,d),soil:soil(i,d),flow:flow(i,d),gradient:[gx(i),gy(i)],wind:air(i),reason:ignition(i),fire:burning(i)}
 }
 return Object.freeze({depth,wet,exposure,soil,snow,grade,gx,gy,relief,flow,air,ignition,burning,inspect})
}
