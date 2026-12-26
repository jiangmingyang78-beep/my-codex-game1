// Fixed-position sandbox/offline kernel only. Never skip movement or climate callbacks.
// Four ticks divide all courtship intervals, an hour and the recovery cadence.
import * as C from './cycle.js'
import {dependence} from './care.js'
import {rules} from './breeding.js'
import {population} from './population.js'
const aligned=rules.every(r=>!r||r.interval%4===0)
export function stationary(w,limit){
 const first=w.t
 let n=aligned&&(first-1)%4===0&&first+3<=limit?4:1
 // Longer quiet windows must stop at the very next mating opportunity.
 if(n===4&&first>1){
   while(n<12&&first+n+3<=limit&&!rules.some(r=>r&&(first+n-1)%r.interval===0))n+=4
 }
 if(n>1)for(const a of w.life){
   const i=w.id(a.x,a.y)
   if(a.egg||w.fire[i]||a.k===5&&w.water[i]<.075||a.energy<.015||
      a.due&&a.due<first+n-1||a.rest>0&&a.rest<n||
      a.k!==0&&a.k!==1&&a.k!==3&&a.k!==5||
      (a.hatched??a.born)+a.lifespan*C.DAY<first+n-1){n=1;break}
 }
 const end=first+n-1
 for(const a of w.life){
   if(a.physical===1&&a.independent&&!a.egg){
     w.t=end
     a.expired=C.ageState(w,a)
     a.rest=Math.max(0,a.rest-n)
     a.hunger+=n*(a.k===3?.24:a.k===1?.33:.95)/C.DAY
   }else{
     for(w.t=first;w.t<=end;w.t++){
       a.expired=C.ageState(w,a)
       if(a.egg){C.incubate(w,a,Math.min(1,w.temp[w.id(a.x,a.y)]/10));continue}
       if(a.rest)a.rest--
       C.develop(w,a)
       const need=dependence(a)
       if(a.canLeave&&!a.independent&&(!need||a.harvest&&a.travel>3))a.independent=true
       a.hunger+=((a.k===3?.24:a.k===1?.33:.95)+.3*need)/C.DAY
     }
   }
 }
 w.t=end
 population(w,n)
 return n
}
