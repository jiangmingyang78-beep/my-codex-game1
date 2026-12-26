import {season} from './cycle.js'
// Small populations can use a secondary rut. All physiological and kin checks still apply.
export function opportunity(k, n, season) {
  return (k===1 && n<5 && season==='夏') ||
    (k===3 && n<=2 && season==='秋') ||
    (k===0 && n<10 && (season==='春'||season==='夏')) ||
    (k===5 && ((n<18 && (season==='夏'||season==='秋'))||(n<8 && season==='冬')))
}
export function room(w,a,counts,slots){
  const k=a.k, patches=Math.max(1,Math.sqrt(w.L/160))
  if(k===3||k===1){
    const prey=counts[k===3?0:5]
    const cap=k===1?(season(w.t)==='春'?3:5):4
    return Math.min(slots,Math.max(0,Math.min(Math.floor(cap*patches),Math.floor(prey/(k===1?4:2.5)))-counts[k]))
  }
  if(k!==0&&k!==5)return slots
  const i=w.id(a.x,a.y)
  let stock=0,cells=0
  for(const j of w.around(i)){
    if(k===5?w.water[j]<.22:w.water[j]>.1)continue
    cells++
    stock+=k===5?w.algae[j]:w.fuel[j]
  }
  const food=stock/Math.max(1,cells)
  return Math.min(slots,Math.max(0,Math.floor(patches*(k===5?22:15)*Math.min(1,food*1.5))-counts[k]))
}
export function exposed(w,b,energy,n){
  if(b.k!==0&&b.k!==5)return true
  if(n<=4 && (b.k===5?w.water[w.id(b.x,b.y)]>.45:w.grass[w.id(b.x,b.y)]>.46))return false
  if(b.physical>=.6||energy<.24)return true
  const i=w.id(b.x,b.y)
  return b.k===0?w.fuel[i]<.32:!w.rock[i]&&w.algae[i]<.45
}
