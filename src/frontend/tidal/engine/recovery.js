import {alternative} from './src/pursuit.js'
import {habitat} from './src/population.js'
import {adult} from './src/stage.js'
import {spawn,habitats} from './src/lineage.js'
import {DAY,init,season} from './src/cycle.js'

// Arrival is a distinct event, never counted as a birth or a sighting.
function survey(w){
 const all=[...w.life,...w.community.animals]
 const counts=Array(20).fill(0),sex=counts.slice()
 for(const a of all){
   const i=a.uid?a.k:a.k+7
   counts[i]++
   sex[i]|=1<<a.sex
 }
 return {counts,sex}
}
export function origin(w){
 const {counts}=survey(w)
 return {native:counts.map(Boolean),since:counts.map(()=>-1),arrivals:counts.map(()=>0),log:[]}
}
function safe(w,n,i){
 return !(w.map.sea[i]||w.lava[i]||w.fire[i]||w.heat[i]>.4||w.temp[i]<-5||w.rock[i]&&n!==15)
}
function refuge(w,i){
 return safe(w,1,i)&&w.water[i]>.2&&w.env.depth(i)>.05&&w.aquaticFood[i]>.08
}
function fit(w,n,i){
 if(!safe(w,n,i))return false
 if(n<7){
   if(!habitat(w,n,i))return false
   if(n===6)return !!w.host[i]&&w.fuel[i]>.15
   if(n===3){
     const x=w.X(i),y=w.Y(i)
     if(w.life.filter(a=>a.k===0).length>=6&&w.life.some(a=>a.k===0&&Math.hypot(x-a.x,y-a.y)<14))return true
     // Use the same visibility, distance, cover and prey values as an adult wolf.
     // A pair should not rely on a single remaining animal.
     const scout={uid:-1,k:3,x,y,age:adult[3],energy:.8,hunger:.5,breath:0}
     const target=alternative(w,scout)
     if(!target)return false
     const others=w.community.animals.filter(a=>a!==target)
     return !!alternative({...w,community:{animals:others}},scout)
   }
   if(n===1||n===4)return w.life.some(a=>a.k===({3:0,1:5,4:6})[n]&&Math.hypot(w.X(i)-a.x,w.Y(i)-a.y)<14)
   return true
 }
 if(!habitats[n-7].includes(w.zone[i]))return false
 if(n===8)return w.water[i]>.16&&w.algae[i]>.04
 if(n===9)return w.bloom[i]>.08
 if(n===16||n===17)return w.water[i]>.08&&w.algae[i]>.03
 if(w.water[i]>.13)return false
 if(n===12)return w.community.animals.some(a=>[0,1,6].includes(a.k)&&Math.hypot(w.X(i)-a.x,w.Y(i)-a.y)<14)
 if(n===11)return w.remains[i]+w.soil[i]>.15
 return w.fruit[i]+w.fuel[i]+w.leaf[i]>.18
}
function immigrant(w,n,i,sex){
 const x=w.X(i),y=w.Y(i)
 let a
 if(n<7){
   a={k:n,x,y,uid:++w.uid,age:adult[n],z:n===4?2:n===6?.42:0,dir:0,hunger:.35,thirst:.2,
     rest:0,action:'roam',memory:[],sex,energy:.8,ready:w.t+24,mother:0}
   if(n===3)a.pack=1
   init(w,a,true)
   w.life.push(a)
 }else{
   const g=w.community
   let first=true
   a=spawn(w,n-7,x,y,()=>{
     if(first){first=false;return sex?.25:.75}
     return (g.rand=(Math.imul(1664525,g.rand)+1013904223)>>>0)/4294967296
   })
   g.animals.push(a)
 }
 for(const key of ['born','hatched','emerged'])if(a[key]!=null)a[key]+=w.t
 a.arrived=w.t
}
export function recover(w){
 if(w.t%(DAY/8))return
 const r=w.recovery,{counts,sex}=survey(w)
 for(let n=0;n<20;n++){
   if(n===2||!r.native[n])continue
   const absent=counts[n]===0
   if(n===1){
     if(!absent)delete r.otterMissing
     else r.otterMissing??=w.t
   }
   if(!absent&&(sex[n]===3||counts[n]>2)){r.since[n]=-1;continue}
   if(r.since[n]<0){r.since[n]=w.t;continue}
   if(w.t-r.since[n]<(w.balance?DAY:absent?DAY/4:DAY))continue
   if([6,9].includes(n)&&!'春夏'.includes(season(w.t)))continue
   const prey={1:5,4:6}[n]
   const scarce=prey!==undefined&&counts[prey]<(w.balance?4:6)
   const scout=scarce&&n===1&&absent&&w.t-r.otterMissing>=DAY
   if(scarce&&!scout||n===12&&counts[7]+counts[8]+counts[13]<10)continue
   // A single survivor may occupy a different drainage basin. Search its shore first.
   if(n===5&&!absent){
     const live=w.life.find(a=>a.k===5)
     const i=w.around(w.id(live.x,live.y)).find(j=>fit(w,n,j)&&w.env.depth(j)>.08)
     if(i!==undefined){
       immigrant(w,n,i,sex[n]===1?1:0)
       r.arrivals[n]++
       r.log.push([w.t,n,i,1])
       if(r.log.length>128)r.log.shift()
       r.since[n]=-1
       continue
     }
   }
   const start=((w.seed^Math.imul(n+1,71273)^Math.imul(w.t,1597))>>>0)%w.L
   for(let step=0;step<Math.min(w.L,2048);step++){
     const i=(start+step*97)%w.L
     // A lone otter can forage along a stocked reach before fish recover.
     if(scout){
       if(!refuge(w,i)||!w.around(i).some(j=>j!==i&&refuge(w,j)))continue
     }else if(!fit(w,n,i))continue
     const pair=absent&&!scout
     const j=pair?w.around(i).find(j=>j!==i&&fit(w,n,j)):i
     if(j===undefined)continue
     immigrant(w,n,i,sex[n]===1?1:0)
     if(pair)immigrant(w,n,j,1)
     if(n===1)delete r.otterMissing
     r.arrivals[n]+=pair?2:1
     r.log.push([w.t,n,i,pair?2:1])
     if(r.log.length>128)r.log.shift()
     r.since[n]=-1
     break
   }
 }
}
