import {community} from './src/community.js'
import {cast,animate} from './src/actors.js'
import {relics} from './src/relic.js'
import {stageOf} from './src/stage.js'
import {detail} from './src/habitats.js'

export async function wildlife(S,scene,put){
 const w=S.eco, herd=await cast(w,scene,[]), local=await community(w,scene), ruins=relics(w,scene)
 let last=0
 const voxel=(_,x,z,y,l,h,d,c)=>put(x,y,z-h/2,l,d,h,c)
 function flora(i,x,y,z){
  detail(w,i,x,y,z,null,voxel)
  if(w.print[i]>.3&&w.water[i]<.102)
   put(x,y,z+.012,.14,.24,.018,0x74562b)
 }
 function draw(cx,cy,span,aspect,phi,theta,show,focus,ht,time,photo){
  const dt=Math.min(.2,Math.max(0,time-last))
  last=time
  const visible=i=>show||S.seen[i]
  const ct=Math.cos(theta),st=Math.sin(theta),height=span*.5/aspect/Math.sin(phi)+7
  const near=(x,y)=>Math.abs((x-cx)*ct+(y-cy)*st)<span*.5+2 &&
   Math.abs((y-cy)*ct-(x-cx)*st)<height
  for(let [k,m] of ruins.entries()){
   const i=w.sites[k].run[0]
   m.visible=visible(i)&&near(w.X(i),w.Y(i))
  }
  herd.sync()
  for(const m of herd.models){
   const {a,model}=m,i=w.id(a.x,a.y)
   model.visible=(!photo||focus===a)&&!!visible(i)&&near(a.x,a.y)
   if(!model.visible)continue
   const wet=S.B.depth(i)>.026
   const stage=stageOf(a),z=ht(i)
   const alt=a.k===5?.11:a.k===1&&wet?(a.dive?-.16:-.07):a.z
   if(stage==='egg'&&a.k!==6){
    model.visible=false
    const bird=a.k===4
    if(bird)put(a.x,a.y,z+1.38,.64,.49,.13,0x845124)
    put(a.x,a.y,z+(bird?1.51:.008),.17,.15,.16,bird?0xfff7de:0xec9756)
    continue
   }
   if(stage==='nest'||stage==='pupa'){
    const level=stage==='nest'?1.49:.76
    put(a.x-.31,a.y,z,.07,.07,level,0x785231)
    put(a.x-.12,a.y,z+level,.51,.19,.07,0xbc9351)
   }
   model.position.set(a.x,z+alt,-a.y)
   model.rotation.y=a.dir
   model.rotation.z=a.dive?-.2:0
   animate(m,dt,wet)
  }
  local(visible,near,ht,dt,time,photo&&!focus.id,photo?focus:null)
  if(!focus||photo)return
  const z=ht(w.id(focus.x,focus.y))+.055
  const ring=(focus.k===2&&focus.id) ? .38 : .84
  for(let k=0;k<12;k++){
   const x=focus.x+ring*Math.cos(k*Math.PI/6),y=focus.y+ring*Math.sin(k*Math.PI/6)
   const p=ring*.16
   put(x,y,Math.max(z,ht(w.id(x,y))+.045),p,p,.05,0xffd345)
  }
  return herd.models.find(m=>m.a===focus)??local.lookup(focus)
 }
 return {flora,draw}
}
