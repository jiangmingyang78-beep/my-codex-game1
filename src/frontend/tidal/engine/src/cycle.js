// Elapsed life is personal. Only light, seasons and climate use the map date.
import {stepsPerDay,seasonDays,date,ecoStride} from '../rhythm.js'
import {adult} from './stage.js'
export const DAY=stepsPerDay/ecoStride, STANDARD=112
const YEAR=seasonDays*4, HOUR=DAY/24
const bound=x=>Math.min(1,Math.max(0,x))
const rounded=x=>Math.round(x*24)/24
// AnAge maximum years, gestation, incubation, weaning/fledging, independence,
// female / male maturity (reference days), breeding seasons, brood, minimum recovery.
// Missing observations and gameplay decisions are detailed in the accompanying report.
function profile(name,maxYears,gest,egg,wean,solo,f,m,seasons,min,max,recovery){
 const life=Math.round(STANDARD*maxYears/20.6)
 const convert=n=>rounded(n*life/(365*maxYears))
 return {name,life,gest:convert(gest),egg:convert(egg),wean:convert(wean),
  solo:convert(solo),f:convert(f),m:convert(m),seasons,min,max,rest:convert(recovery)}
}
const A=[
 profile('鹿',31.5,245,0,137,274,852,730,'秋',1,2,274),
 profile('水獭',18.2,61,0,55,274,548,548,'春秋',1,3,304),
 profile('鹰',48,0,40,72,182,1460,1460,'春',1,2,325),
 profile('狼',20.6,62,0,47,274,669,669,'冬',3,7,303),
 profile('燕子',16,0,15,20.75,33,365,365,'春夏',3,6,167),
 profile('鳟鱼',11,0,18,0,22,912,912,'春',2,6,347),
 {...profile('帝王蝶',1,0,0,0,0,0,0,'春夏',1,3,0),life:19,egg:1.5,solo:0,f:8.5,m:8.5,rest:.5}]
const B=[
 profile('野兔',10.7,42,0,29,39,236,236,'春夏秋',1,4,54),
 profile('蛙',27,0,12,0,70,1095,1095,'春',3,8,353),
 {...profile('熊蜂',1,0,0,0,0,0,0,'春夏',1,1,0),life:112,egg:1.5,f:9,m:9,rest:1},
 profile('红松鼠',14.8,38,0,62,78,296,320,'春夏',2,6,144),
 profile('刺猬',11.7,30,0,42,59,253,253,'春夏',2,6,198),
 profile('赤狐',21.3,52,0,48,137,304,304,'冬',3,6,313),
 profile('田鼠',4.8,21,0,20,26,38,56,'春夏秋',3,7,26),
 profile('野猪',27,115,0,78,182,334,768,'秋冬',4,8,182),
 profile('北山羊',21,169,0,274,319,797,1256,'秋冬',1,2,320),
 profile('绿头鸭',29.1,0,26,3,59,365,365,'春',6,12,339),
 profile('灰雁',31,0,29,3,91,1095,1095,'春',3,6,336),
 profile('鹌鹑',14.6,0,17,3,26,365,365,'春夏',6,12,165),
 profile('雉鸡',27,0,24,3,46,240,240,'春',6,12,341)]
const spec=a=>a.uid?A[a.k]:B[a.k]
export const season=t=>'春夏秋冬'[Math.floor(t/(DAY*seasonDays))%4]
export const mature=a=>a.sex?spec(a).m:spec(a).f
export const age=(w,a)=>(w.t-(a.hatched??a.born))/DAY
const ticks=d=>Math.round(d*DAY)
// Game-time dispersion only. Do not consume the behaviour RNG or alter hazard deaths.
function spread(w,a,days){
 const id=a.uid||-a.id
 const phase=((Math.imul(id,0x9e3779b1)+Math.imul(w.seed,0x85ebca6b)+Math.imul(a.k,0x27d4eb2d))>>>0)/4294967296
 return Math.round((phase*2-1)*Math.min(3,days*.06)*DAY)/DAY
}
export function init(w,a,founder=false){
 const p=spec(a)
 // Deterministic age spread; does not consume terrain, behaviour or reproduction RNG.
 const u=((Math.imul(a.uid||-a.id,2654435761)^w.seed)>>>0)/4294967296
 a.lifespan=p.life
 if(p===B[2]&&a.sex)a.lifespan=18
 a.lifespan+=spread(w,a,a.lifespan)
 a.litters=0
 const winterStart=p.seasons==='冬'?a.lifespan-3*seasonDays-p.gest-p.solo:Infinity
 const start=mature(a)+u*Math.max(0,Math.min(a.lifespan*.55,winterStart)-mature(a))
 a.born=founder?-ticks(start):w.t
 a.egg=!founder&&p.egg?1:0
 a.hatched=a.egg?null:a.born
 a.independent=founder
 a.gestationEnd=0
 a.physical=founder?1:0
 a.frailty=0
 a.sleeping=false
 a.winter=false
 a.emerged=founder&&(p===A[6]||p===B[2])?a.born+ticks(8):null
 a.weaned=founder
 a.canLeave=founder
 return a
}
export function ageState(w,a){
 const p=spec(a),d=age(w,a),s=(p===B[4]||p===B[1]||p===A[6]||p===B[2])?season(w.t):null
 a.weaned=d>=p.wean&&!a.egg
 a.canLeave=d>=p.solo&&!a.egg
 a.sleeping=!a.egg&&(s==='冬'&&(p===B[4]||p===B[1]&&a.progress>=.84||p===A[6]&&a.winter)||
  p===B[2]&&a.caste==='queen'&&!!a.origin&&!!a.mate&&s!=='春'&&!a.nest)
 if(a.egg)return false
 // Diapause postpones the final reproductive period until spring.
 a.frailty=a.winter?bound(1-(a.lifespan-d)/3):bound((d/a.lifespan-.8)/.2)
 return d>=a.lifespan
}
export function canMate(w,a,extra=false){
 if(w.balance){
  if(!a.independent||a.physical<1||a.egg||a.sleeping||a.dead||a.expired||
     a.gestationEnd||a.ready>w.t||a.energy<=0)return false
  return a.sex||extra||spec(a).seasons.includes(season(w.t))
 }
 if(a.egg||a.sleeping||a.gestationEnd||a.dead||a.energy<=0||!a.independent||
    age(w,a)<mature(a)||a.physical<1||a.ready>w.t||a.frailty>=.85)return false
 const p=spec(a)
 if(p===A[6]&&(a.emerged==null||w.t-a.emerged<DAY/2||a.winter&&season(w.t)!=='春'))return false
 if(!a.sex&&age(w,a)+p.gest+p.egg+p.solo>=a.lifespan)return false
 if(extra||p.seasons.includes(season(w.t)))return true
 if(p===A[6]||p===B[1]||p===B[4])return false
 // Females with a reachable next breeding season wait for it. A short-lived
 // cohort may use a staggered window after maturity if the next season is too late.
 if(a.sex)return true
 const today=w.t/DAY
 const start=Math.floor(today/seasonDays)
 let next=start+1
 while(!p.seasons.includes('春夏秋冬'[next%4]))next++
 const remaining=a.lifespan-age(w,a)
 const budget=Math.max(p.gest+p.egg+p.solo,a.lifespan*.03)
 if(remaining<=budget||next*seasonDays-today+budget<remaining)return false
 const phase=(a.uid||a.id)%24
 return age(w,a)>=mature(a)+1 && (w.t/HOUR+24-phase)%24<2
}
export function related(a,b){
 const ma=a.mother||a.mom,mb=b.mother||b.mom,fa=a.father||a.dad,fb=b.father||b.dad
 return !!(ma&&(ma===mb||ma===(b.uid||b.id))||fa&&(fa===fb||fa===(b.uid||b.id))||mb===(a.uid||a.id)||fb===(a.uid||a.id))
}
export function conceive(w,a,mate){
 const p=spec(a)
 a.gestationEnd=w.t+(p.gest?ticks(p.gest):HOUR)
 a.mate=mate.uid||mate.id
 mate.ready=w.t+HOUR
 return a.gestationEnd
}
export function litter(a,slots,random){
 const p=spec(a)
 return Math.max(0,Math.min(slots,p.min+Math.floor(random()*(p.max-p.min+1))))
}
export function finish(w,a,success){
 const p=spec(a)
 a.due=0;a.pregnant=0;a.gestationEnd=0
 if(success)a.litters=(a.litters||0)+1
 a.ready=w.t+(success?ticks(p.egg+p.rest):HOUR)
}
export function incubate(w,a,speed){
 if(!a.egg)return false
 // Only stalled clutches accumulate prolonged exposure. Fire and flooding
 // still use their original immediate hazard paths.
 if(speed<=.01)a.energy-=.5/(DAY*Math.max(1,spec(a).egg*3))
 a.egg=Math.max(0,a.egg-bound(speed)/ticks(spec(a).egg))
 if(a.egg<1e-9){a.egg=0;a.hatched=w.t;return true}
 return false
}
export function develop(w,a,rate=1){
 if(a.egg||a.physical>=1||a.sleeping)return
 const p=spec(a),d=age(w,a)
 const step=bound(rate)*(.5+.5*bound((a.energy-.13)*1.65))/DAY
 let u=a.physical
 if(p===A[6])u+=step*(u<27/42?27/42/5:15/42/3)
 else if(p===B[2])u+=step*(u<.46?.46/4:u<.8?.34/4:.2)
 else if(p===B[1])u+=step*(u<.84?.84/p.solo:.16/2)
 else u+=step/Math.min(mature(a),p===A[5]?5:p.solo*1.6)
 u=a.physical=u>=1-1e-9?1:bound(u)
 if(a.uid){
  a.age=adult[a.k]*u
  if(a.k===4)a.wing=Math.min(26,26*Math.min(d/p.wean,u*p.solo*1.6/p.wean))
  if(a.canLeave&&(a.k===5||a.k===6))a.independent=true
 }else a.progress=u
 if(a.emerged==null&&(p===A[6]&&u===1||p===B[2]&&u>=.8)){
  a.emerged=w.t
  if(p===A[6]&&'秋冬'.includes(season(w.t))){
   a.winter=true
   a.lifespan=Math.max(a.lifespan,d+YEAR-(w.t/DAY)%YEAR+7+spread(w,a,7))
  }
 }
}
// Budget per game day. Continuous expenses use the same time base as maturation.
export const cost=a=>(1+a.frailty*.5)*(a.sleeping?.005:a.egg?.01:a.independent?.16:.07)/DAY
function describe(w,a){
 const p=spec(a),d=age(w,a)
 const born=a.born<0?'初始个体':date(a.born*3)
 const state=a.egg?'孵化 '+Math.floor((1-a.egg)*100)+'%':a.sleeping?'越冬':a.frailty>0?'老年':
  a.gestationEnd?(p.gest?'妊娠':'待产卵')+' · '+Math.max(0,(a.gestationEnd-w.t)/DAY).toFixed(2)+'天后到期':
  p===B[2]?(a.progress<.8?'巢内发育':a.caste==='worker'?'工蜂':a.caste==='queen'?'蜂后':'雄蜂'):
  d<mature(a)||a.physical<1?'未性成熟':!a.independent?'尚未自立':p.seasons.includes(season(w.t))?'繁殖季':'非旺季'
 return born+' · '+(a.egg?'卵龄':'日龄')+' '+d.toFixed(2)+'天\n'+state+' · '+(a.independent?'自立':a.egg?'卵期':p.gest&&!a.weaned?'哺乳期':'成长中')+' · 寿命 '+a.lifespan.toFixed(1)+'天'
}
