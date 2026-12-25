// Per-batch allocation. Each priority and preference round shares scarcity pro rata.
export function install(S,w){
 const queue=[],hot=new Set()
 let open=false
 w.ledger={requests:0,granted:0,short:0,burns:0,contests:0,debited:0,history:[],fires:[],maxError:0,
  substitutes:0,shared:0,fairGap:0,used:{}}
 const cmp=(a,b)=>a<b?-1:a>b?1:0
 function begin(){if(open)throw Error('nested demand batch');open=true}
 function ask(i,key,amount,source,callback,rank=1){
  const keys=Array.isArray(key)?key:[key]
  if(!Number.isFinite(amount)||amount<0||!Number.isInteger(i)||!keys.length||keys.some(k=>!w[k]||i<0||i>=w[k].length))throw Error('invalid demand '+source)
  const one=!open
  if(one)begin()
  queue.push({step:S.t,i,key:keys[0],keys,amount,source,rank,callback,got:0})
  if(one)commit()
 }
 function commit(){
  if(!open)throw Error('no batch')
  const l=w.ledger
  queue.sort((a,b)=>a.rank-b.rank||a.i-b.i||cmp(a.source,b.source)||cmp(a.key,b.key)||a.amount-b.amount)
  for(const q of queue)if(q.rank===0)q.blocked=!!w.env.ignition(q.i)
  for(let j=0;j<queue.length;){
   const {i,rank}=queue[j],start=j
   let rounds=0
   while(j<queue.length&&queue[j].rank===rank&&queue[j].i===i)rounds=Math.max(rounds,queue[j++].keys.length)
   for(let r=0;r<rounds;r++){
    const groups=new Map()
    for(let k=start;k<j;k++){
     const q=queue[k],key=q.keys[r]
     if(q.blocked||!key||q.amount-q.got<=1e-14)continue
     if(!groups.has(key))groups.set(key,[])
     groups.get(key).push(q)
    }
    for(const [key,list] of groups){
     const old=w[key][i],wanted=list.reduce((s,q)=>s+(q.amount-q.got),0)
     if(!Number.isFinite(old)||old<0)throw Error('bad '+key+' '+old)
     const debit=Math.min(old,wanted),ratio=debit/wanted
     w[key][i]=old-debit
     if(list.length>1){
      l.contests++
      if(rank===1&&ratio>0&&ratio<1)l.shared++
     }
     if(w.mass){
      if(rank===0)w.mass.burn+=debit
      else if(rank===2){w.litter[i]+=debit;w.mass.crushed+=debit}
      else w.mass.food+=debit
     }
     if(debit>0&&['fuel','wood','leaf'].includes(key)){
      l.debited+=debit
      const b=S.B.groups[S.B.id[i]]
      if(b)b.cov=Math.max(0,b.cov-debit*.25/b.size)
      if(S.B.mask[i]){
       if(key==='fuel'){S.grass[i]*=1-debit/old;w.grass[i]=S.grass[i]}
       if(key==='wood')S.tree[i]*=1-debit/old
      }
     }
     let sum=0
     for(const q of list){
      const {step,source}=q,amount=q.amount-q.got,got=ratio*amount
      if(rank===1&&amount>0)l.fairGap=Math.max(l.fairGap,Math.abs(got/amount-ratio))
      q.got+=got;sum+=got
      if(rank===1&&got>0){l.used[key]=(l.used[key]||0)+got;if(r)l.substitutes++}
      const row={step,i,key,source,amount,got,before:old,after:w[key][i],round:r}
      if(rank===0&&got>0){l.fires.push(row);if(l.fires.length>32)l.fires.shift()}
      l.history.push(row);if(l.history.length>96)l.history.shift()
     }
     l.maxError=Math.max(l.maxError,Math.abs(old-w[key][i]-sum))
    }
   }
  }
  for(const i of hot){
   l.burns++;w.ash[i]=1
   if(w.env.ignition(i))w.fire[i]=0
  }
  hot.clear();open=false
  for(const q of queue.splice(0)){
   l.requests++;l.granted+=+(q.got>0);l.short+=+(q.got+1e-12<q.amount)
   if(q.got>0)q.callback?.(Math.min(1,q.got/q.amount),q.got)
  }
 }
 function flame(i,strength,tool=false){
  if(!strength||w.env.ignition(i)){w.fire[i]=0;return}
  if(!w.fire[i])w.events.fire++
  w.fire[i]=hot.has(i)?Math.max(strength,w.fire[i]):strength
  if(tool){if(!w.burning.includes(i))w.burning.push(i);w.heat[i]=1.45;S.wake(i,'ignite');return}
  if(hot.has(i))return
  const one=!open
  if(one)begin()
  hot.add(i);w.burning.push(i)
  const d=w.env.depth(i),soil=w.env.soil(i,d),total=w.mat.fuel(i,d,soil)
  for(const {key} of w.mat.layers){
   const share=w.mat.fuel(i,d,soil,key)
   if(share>0)ask(i,key,.049*share/total,'fire',null,0)
  }
  for(const key of ['fruit','bloom'])if(w[key][i]>0)ask(i,key,w[key][i],'fire',null,0)
  if(one)commit()
 }
 w.stock={begin,ask,commit,flame,idle:()=>!open}
 return w.stock
}
export function demand(w,i,key,amount,source,callback,rank){
 if(!w.stock)throw Error('missing biomass settlement')
 w.stock.ask(i,key,amount,source,callback,rank)
}
