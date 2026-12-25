// Search only when an autonomous animal is exposed. Keep the original home through later pulses.
export function retreat(s,a,n){
 const {B,next,X,Y,bed}=s,i=a.i
 const threat=j=>Math.max(B.flood(j),...Array.from(next.subarray(4*j,4*j+4),l=>B.flood(l)*.58))
 const danger=threat(i)>.016
 if(!a.safe&&!danger)return -1
 if(!a.risks)a.risks=[]
 if(danger&&(!a.risks.length||B.time-a.risks.at(-1).t>8)){
  a.risks.push({i,t:B.time});if(a.risks.length>6)a.risks.shift()
 }
 if(!a.safe){a.safe={home:i,away:false,since:B.time};a.escapes=(a.escapes||0)+1}
 const m=a.safe,dist=j=>Math.abs(X(j)-X(m.home))+Math.abs(Y(j)-Y(m.home))
 if(dist(i)>=2)m.away=true
 const back=m.away&&threat(m.home)<.006&&B.time-m.since>3&&!danger
 if(back&&dist(i)<=1){a.returns=(a.returns||0)+1;delete a.safe;return -1}
 if(!danger&&m.away&&!back&&B.time-m.since<55)return i
 if(B.time-m.since>=55&&!danger){delete a.safe;return -1}
 let q=[{j:i,first:i,d:0}],seen=new Set([i]),score=-Infinity,best=i
 for(let u=0;u<q.length;u++){
  const {j,first,d}=q[u]
  let v=back?-dist(j)*3:Math.min(1.7,bed[j]-bed[i])+.36*Math.min(3,dist(j))
  for(const p of a.risks)if(!back&&B.time-p.t<180)v-=.44/(1+Math.hypot(X(j)-X(p.i),Y(j)-Y(p.i)))
  v-=threat(j)*20+d*.045+(n===0?B.depth(j)*3:0)
  if(v>score){score=v;best=first}
  if(d===7)continue
  for(let k=4*j;k<4*j+4;k++){
   let l=next[k]
   if(!seen.has(l)&&isFinite(s.cost(n,j,l))&&(!back||threat(l)<.016)){
    seen.add(l);q.push({j:l,first:d?first:l,d:d+1})
   }
  }
 }
 return best
}
// Wildlife retains its normal species mobility, hunting, nursing and passability rules.
export function remember(w,a,i){
 if(!w.risk)return
 const r=w.risk(i)
 if(!a.shelter&&r>.014)a.shelter={home:i,away:false,at:w.t}
 const m=a.shelter
 if(!m)return
 let dist=Math.hypot(w.X(i)-w.X(m.home),w.Y(i)-w.Y(m.home))
 if(dist>=2)m.away=true
 m.back=m.away&&r<.008&&w.risk(m.home)<.008&&w.t-m.at>10
 if(m.back&&dist<1.5){a.floodReturns=(a.floodReturns||0)+1;delete a.shelter}
 else if(w.t-m.at>230)delete a.shelter
}
export function steerFlood(w,a,i,j){
 const m=a.shelter
 if(!m)return 0
 const risk=w.risk(j)
 return -Math.min(9,40*risk)+(m.back?
   -1.8*Math.hypot(w.X(j)-w.X(m.home),w.Y(j)-w.Y(m.home)):
   Math.min(1.5,w.h[j]-w.h[i])+.38*Math.min(3,Math.hypot(w.X(j)-w.X(m.home),w.Y(j)-w.Y(m.home))))
}
