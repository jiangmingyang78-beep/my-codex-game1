import {habitats} from './src/lineage.js'
// Physical constraints first. Preferences below never admit an invalid cell.
function fits(w,k,i){
 const z=w.zone[i],d=w.water[i],g=w.grass[i],t=w.tree[i]
 if(w.map.sea[i]||w.lava[i]||w.fire[i]||w.heat[i]>.54)return false
 if(k===1||k===5)return d>.24&&w.adj(i).some(j=>!w.map.sea[j]&&w.water[j]>.105)
 if(k===8||k===16||k===17)return (z===1||z===7)&&d<.67&&(d>.026||w.around(i).some(j=>!w.map.sea[j]&&w.water[j]>.026))
 if(d>=.1||z===255||z===7)return false
 if(k===0)return !t&&g>.4&&(z===0||z===5)
 if(k===3)return g>.2&&(z===0||z===5||z===6)
 if(k===4)return !!t&&w.fuel[i]>.2&&(z===0||z===6)
 if(k===6)return !!w.host[i]&&w.bloom[i]>.22
 if(k<7||!habitats[k-7].includes(z))return false
 switch(k){
  case 7:return !t&&w.fuel[i]>.36
  case 9:return w.bloom[i]>.21
  case 10:return !!t
  case 13:case 18:return !t&&g>.2
  case 15:return w.around(i).some(j=>w.grass[j]>.22)
  case 19:return g>.15||!!t
  default:return !w.rock[i]
 }
}
const preferred=[5,7,-1,0,6,7,5,5,7,5,6,0,0,5,6,3,7,1,5,0]
function rank(seed,i){
 let x=Math.imul(seed^i,0x45d9f3b)
 x=Math.imul(x^(x>>>16),0x45d9f3b)
 return ((x^(x>>>16))>>>0)/4294967296
}
export function place(w){
 const groups=Array.from({length:20},()=>[])
 for(const a of w.life)groups[a.k].push(a)
 for(const a of w.community.animals)groups[a.k+7].push(a)
 const occupied=new Set(),regions=new Set()
 const region=i=>(w.X(i)>>5)+Math.ceil(w.N/32)*(w.Y(i)>>5)
 for(const k of [5,1,0,3,7,12,15,10,4,6,9,8,16,17,11,13,14,18,19]){
  const animals=groups[k]
  if(!animals.length)continue
  const cells=[]
  for(let i=0;i<w.L;i++)if(!occupied.has(i)&&fits(w,k,i))cells.push(i)
  if(cells.length<animals.length)throw Error('Habitat shortage '+k+' '+cells.length)
  const prey=groups[({1:5,3:0,12:7})[k]]
  const patches=[]
  const distance=(i,a)=>(w.X(i)-a.x)**2+(w.Y(i)-a.y)**2
  const anchors=new Map()
  for(let n=0;n<animals.length;n++){
   const a=animals[n],group=k===3?a.pack:Math.floor(n/(prey?2:3))
   const anchor=anchors.get(group)
   let best=-Infinity,pick
   for(const i of cells){
    if(occupied.has(i))continue
    let score=rank(w.seed^Math.imul(k+1,101),i)
    if(anchor)score-=distance(i,anchor)
    else{
     if(!regions.has(region(i)))score+=3
     let spread=10000
     for(const p of patches)spread=Math.min(spread,distance(i,p))
     score+=spread/2500+(w.zone[i]===preferred[k]?2:0)
     if(prey){
      let d=Infinity
      for(const b of prey)d=Math.min(d,distance(i,b))
      score-=Math.abs(Math.sqrt(d)-(k===1?4:10))
     }
    }
    if(score>best){best=score;pick=i}
   }
   regions.add(region(pick));occupied.add(pick);a.x=w.X(pick);a.y=w.Y(pick)
   if(!anchor){anchors.set(group,a);patches.push(a)}
  }
 }
}