// Work is phased by simulation tick and identity. The observer, display
// refresh and page cache cannot enrol an animal or change a due date.
function stride(a,party) {
 let d=Infinity
 for(const p of party)d=Math.min(d,(a.x-p.x)**2+(a.y-p.y)**2)
 return d<=12**2?1:d<=26**2?4:8
}
export function reuse(w,a,party,i,j){
 if(!w.balance||!party?.length||!a.independent||a.egg||a.due||a.pregnant||a.energy<.5||
    a.shelter||a.pending||w.flash||w.burning.length||w.heat[i]>.15||
    w.fire[i]||w.fire[j]||w.heat[j]>.15||w.lava[j]||
    w.schedule.pending.has(i)||w.schedule.pending.has(j)||
    w.risk(i)>.05||w.risk(j)>.05)return false
 const n=stride(a,party)
 const skip=(w.t+(a.uid||a.id))%n!==0
 if(w.recordStride)w.recordStride(n,skip,!!a.uid)
 return skip
}