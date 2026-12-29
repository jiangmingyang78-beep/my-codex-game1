import templates from './materials.json' with {type:'json'}
const clip=x=>Math.max(0,Math.min(1,x))
const aux=['fruit','bloom','algae','dust','remains','nutrient']
export function materials(w,extra=[]){
 const layers=[...templates,...extra]
 const keys=[...aux,"aquaticFood"]
 const foods={fruit:['fruit'],algae:['algae'],remains:['remains'],pollen:['dust','bloom'],nectar:['bloom']}
 for(const a of layers){
  if(keys.includes(a.key)||!(a.height>0)||!(a.burn>=0)||a.retain<0||a.retain>1||!['ground','crown','detritus'].includes(a.capacity)||a.key!=='fuel'&&a.key in w)throw Error('invalid material')
  w[a.key]=new Float64Array(w.L)
  keys.push(a.key)
  for(const f of a.food)(foods[f]??=[]).push(a.key)
 }
 for(const key of aux)w[key]=Float64Array.from(w[key])
 for(const a of layers)for(let i=0;i<w.L;i++)
  w[a.key][i]=a.initial*(a.capacity==='crown'?+!!w.tree[i]:a.capacity==='ground'?w.grass[i]:0)
 const living=layers.filter(a=>a.capacity!=='detritus')
 const debris=layers.find(a=>a.capacity==='detritus')
 // Carry low-order terms across checkpoints on long natural runs.
 function credit(b,key,value){
  if(!value)return
  const carry=b.carry??={}
  const y=value-(carry[key]||0),sum=b[key]+y
  carry[key]=(sum-b[key])-y;b[key]=sum
 }
 const mass=w.mass={initial:0,production:0,renewal:0,death:0,pollination:0,senescence:0,rot:0,decay:0,burn:0,food:0,respiration:0,crushed:0}
 function total(){
  let sum=0,correction=0
  for(const key of keys)for(const quantity of w[key]){
   if(!(quantity>=0&&Number.isFinite(quantity)))throw Error('invalid '+key)
   const y=quantity-correction,t=sum+y;correction=(t-sum)-y;sum=t
  }
  return sum
 }
 mass.initial=total()
 function balance(){
  const b=w.mass
  return total()-b.initial-b.production-b.renewal-b.death-b.pollination+b.burn+b.food+b.respiration
 }
 function deposit(i,key,value,reason){
  w[key][i]+=value;w.mass[reason]+=value
 }
 function pollen(i,v){deposit(i,'dust',Math.max(0,v-w.dust[i]),'pollination')}
 function fuel(i,depth,soil,only){
  let result=0
  for(const a of layers){
   if(only&&only!==a.key)continue
   const exposed=clip(1-depth/a.height),dry=clip(1-soil*a.retain*3-depth/a.height*a.retain)
   result+=w[a.key][i]*exposed*dry*a.burn
  }
  return result
 }
 function permeability(i){
  let r=1
  for(const a of layers)r*=1-clip(w[a.key][i])*(1-a.through)
  return r
 }
 const preferences=new Map()
 function options(tags){
  const code=tags.length===1?tags[0]:tags.length===2?tags[0]+'|'+tags[1]:tags.join('|')
  if(preferences.has(code))return preferences.get(code)
  const list=[]
  for(const type of tags)for(const key of foods[type]||[])if(!list.includes(key))list.push(key)
  preferences.set(code,Object.freeze(list))
  return list
 }
 function available(i,keys){let v=0;for(const key of keys)v+=w[key][i];return v}
 function step(i,n,g,warm,summer){
  const b=w.mass,soil=w.soil[i],depth=w.water[i]/3.9
  const decay=w.litter[i]*Math.min(1,n*debris.decay*warm*(.25+soil))
  w.litter[i]-=decay;w.nutrient[i]+=decay;b.decay+=decay
  let shed=0, uptake=0
  for(const a of living){
   const pool=w[a.key],old=pool[i]
   if(!old&&a.capacity!=='ground'&&!w.tree[i])continue
   const reserve=w.nutrient[i]/(.025+w.nutrient[i])
   const cap=a.capacity==='ground'?w.grass[i]*a.initial*(.67+.23*clip(soil*2.6)+.1*reserve):w.tree[i]?a.initial:0
   if(!old&&!cap)continue
   const sub=clip(depth/a.height)
   const loss=Math.min(old,old*n*(a.shed*(1+.6*(1-summer))+.001*sub*(1-a.retain))+
       Math.max(0,old-cap)*Math.min(1,.014*n))
   const add=Math.max(0,Math.min(cap-(old-loss),a.growth*n*g*(1+.6*reserve)*(1-sub*(1-a.retain))))
   // A fraction of dry standing forage remains accessible during cold spells.
   const dry=a.key==='fuel'&&cap>0&&warm<.25?
     Math.min(w.litter[i],Math.max(0,cap-old+loss-add),n*.00055*(1-4*warm)):0
   w.litter[i]-=dry
   const recycled=Math.min(w.nutrient[i],add*(.34+.42*reserve))
   w.nutrient[i]-=recycled;uptake+=recycled
   if(a.key==='fuel'&&old<.2&&old-loss+add>=.2&&w.recovery){
     const shoots=w.recovery.shoots??=[]
     if(shoots.length===64)shoots.shift()
     shoots.push([w.t,i])
   }
   pool[i]=old-loss+add+dry;shed+=loss;credit(b,'production',add-recycled)
  }
  b.uptake=(b.uptake||0)+uptake
  w.litter[i]+=shed;b.senescence+=shed;return decay-uptake
 }
 // Net production and respiration in the existing fruit, bloom, pollen and algae indices.
 function renew(delta){if(delta>0)credit(w.mass,'renewal',delta);else credit(w.mass,'respiration',-delta)}
 w.mat={layers,keys,foods,options,available,step,balance,total,deposit,pollen,fuel,permeability,renew}
 return w.mat
}
