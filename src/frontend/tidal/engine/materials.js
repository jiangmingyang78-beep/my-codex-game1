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
 function options(tags){
  const list=[]
  for(const type of tags)for(const key of foods[type]||[])if(!list.includes(key))list.push(key)
  return list
 }
 function available(i,keys){let v=0;for(const key of keys)v+=w[key][i];return v}
 function step(i,n,g,warm,summer){
  const b=w.mass,soil=w.soil[i],depth=w.water[i]/3.9
  const decay=w.litter[i]*Math.min(1,n*debris.decay*warm*(.25+soil))
  w.litter[i]-=decay;w.nutrient[i]+=decay;b.decay+=decay
  let shed=0
  for(const a of living){
   const pool=w[a.key],old=pool[i]
   const cap=a.capacity==='ground'?w.grass[i]*a.initial:w.tree[i]?a.initial:0
   if(!old&&!cap)continue
   const sub=clip(depth/a.height)
   const loss=Math.min(old,old*n*(a.shed*(1+.6*(1-summer))+.001*sub*(1-a.retain))+
       Math.max(0,old-cap)*Math.min(1,.014*n))
   const add=Math.max(0,Math.min(cap-(old-loss),a.growth*n*g*(1+2*w.nutrient[i])*(1-sub*(1-a.retain))))
   pool[i]=old-loss+add;shed+=loss;b.production+=add
  }
  w.litter[i]+=shed;b.senescence+=shed;return decay
 }
 // Net production and respiration in the existing fruit, bloom, pollen and algae indices.
 function renew(delta){if(delta>0)w.mass.renewal+=delta;else w.mass.respiration-=delta}
 w.mat={layers,keys,foods,options,available,step,balance,total,deposit,pollen,fuel,permeability,renew}
 return w.mat
}
