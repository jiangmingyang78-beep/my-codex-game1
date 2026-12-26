export function plan(S,a,goal){
const {X,Y,N,W,H,animals:actors}=S,idx=(x,y)=>x+y*W
if(a===2){
 let i=actors[a].i,out=[]
 while(i!==goal){i+=Math.sign(X(goal)-X(i))+W*Math.sign(Y(goal)-Y(i));out.push(i)}
 return out
}
let start=actors[a].i,d=new Float64Array(N).fill(Infinity),prev=new Int32Array(N).fill(-1),q=[start],done=new Uint8Array(N);d[start]=0
while(q.length){let k=0;for(let p=1;p<q.length;p++)if(d[q[p]]<d[q[k]])k=p
let i=q[k];q[k]=q[q.length-1];q.pop();if(done[i])continue;done[i]=1;if(i===goal)break
for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
let x=X(i)+dx,y=Y(i)+dy,j=idx(x,y);if(x<0||x>=W||y<0||y>=H||done[j])continue
const c=S.cost(a,i,j)*Math.hypot(dx,dy)
if(d[i]+c<d[j]){prev[j]=i;d[j]=d[i]+c;q.push(j)}}}
let path=[];if(d[goal]<Infinity)for(let j=goal;j!==start;j=prev[j])path.push(j)
return path.reverse()}
