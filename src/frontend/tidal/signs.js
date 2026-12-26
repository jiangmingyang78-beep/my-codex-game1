import {DAY} from './engine/src/cycle.js'
import {names} from './engine/src/life.js'
import {species} from './engine/src/lineage.js'

const signs = new Map([
  ['birth','young were born'],
  ['lay','eggs were laid'],
  ['hatch','young hatched'],
  ['catch','caught prey']
])

// Read only local traces. Looking around never reveals a tile or credits a sighting.
export function fieldSign(s,center){
 const {eco:w,seen,X,Y}=s
 let newest=w.t-DAY/8, result=''
 function near(t,i){
   return t>=newest&&t<=w.t&&seen[i]&&(X(i)-X(center))**2+(Y(i)-Y(center))**2<=36
 }
 for(const [t,k,i] of w.recovery.log){
   if(!near(t,i))continue
   newest=t
   result=(k<7?names[k]:species[k-7])+' moved in'
 }
 const history=w.community.history
 for(let j=history.length-1;j>=0;j--){
   const [t,type,,,,k,x,y]=history[j]
   if(t<newest)break
   if(!Number.isFinite(x)||!Number.isFinite(y)||!(type==='prey'||signs.has(type)))continue
   if(!near(t,w.id(x,y)))continue
   newest=t
   result=species[k]+' · '+(type==='prey'?'taken by a predator':signs.get(type))
   break
 }
 for(const [t,type,k,,,x,y] of w.log){
   if(!signs.has(type)||!near(t,w.id(x,y)))continue
   newest=t
   result=names[k]+' · '+signs.get(type)
 }
 if(result)return result
 for(const [t,i] of w.recovery.shoots||[]){
   if(near(t,i)&&w.fuel[i]>=.2&&!w.fire[i])return 'grass grew back'
 }
 return ''
}
