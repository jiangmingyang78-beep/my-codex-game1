// Keep the original terrain, random streams and animal identities. Spread
// each species over its original patches before taking more from one patch.
export function balance(w,percent){
 if(![40,55,60,70,85,100].includes(percent))throw Error('Unknown population preset')
 const groups=Array.from({length:20},()=>[])
 for(const a of w.life)groups[a.k].push(a)
 for(const a of w.community.animals)groups[a.k+7].push(a)
 const original=groups.map(g=>g.length)
 const targets=original.map(n=>Math.min(n,Math.max(2,Math.floor(n*percent/100))))
 let extra=Math.round(original.reduce((a,b)=>a+b,0)*percent/100)-targets.reduce((a,b)=>a+b,0)
 while(extra>0){
  let next=-1
  for(let i=0;i<20;i++)if(targets[i]<original[i]&&(next<0||original[i]*percent-targets[i]*100>original[next]*percent-targets[next]*100))next=i
  if(next<0)break
  targets[next]++;extra--
 }
 const keep=new Set()
 groups.forEach((g,k)=>{
  const selected=[]
  while(selected.length<targets[k]){
   let best,score=-1
   for(const a of g){
    if(keep.has(a))continue
    let d=1e6
    for(const b of selected)d=Math.min(d,(a.x-b.x)**2+(a.y-b.y)**2)
    if(selected.length===1&&a.sex!==selected[0].sex)d+=1e7
    if(d>score){score=d;best=a}
   }
   selected.push(best);keep.add(best)
  }
 })
 w.life=w.life.filter(a=>keep.has(a))
 w.community.animals=w.community.animals.filter(a=>keep.has(a))
 w.balance={percent,original,targets,ceilings:targets.map(n=>n?Math.max(4,Math.ceil(n*1.5)):0)}
}
// Near capacity one offspring at a time. Predators need a prey reserve.
export function slots(w,k,n,prey){
 const max=w.balance.ceilings[k]
 const free=Math.max(0,max-n)
 if(prey!==undefined&&prey<3*(n+1))return 0
 return n>=w.balance.targets[k]?Math.min(1,free):free
}
