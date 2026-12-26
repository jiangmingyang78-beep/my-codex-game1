// A minimax drainage tree from the ocean. Heights in this pass never add water.
// Breach short divides during world generation. Long, deep or very broad divides retain lakes.
export function spillways(z,sea,next,W,route=false){
 const n=z.length,heap=[],spill=new Float64Array(n).fill(Infinity),parent=new Int32Array(n).fill(-1),order=[]
 function push(i){
  let k=heap.length
  while(k){let p=(k-1)>>1;if(spill[heap[p]]<=spill[i])break;heap[k]=heap[p];k=p}
  heap[k]=i
 }
 function pop(){
  let a=heap[0],b=heap.pop(),k=0
  if(heap.length){
   while(2*k+1<heap.length){let j=k*2+1;if(j+1<heap.length&&spill[heap[j+1]]<spill[heap[j]])j++
    if(spill[b]<=spill[heap[j]])break
    heap[k]=heap[j];k=j}
   heap[k]=b
  }
  return a
 }
 for(let i=0;i<n;i++)if(sea[i]){spill[i]=0;push(i)}
 while(heap.length){
  let i=pop();order.push(i)
  for(let a=4*i;a<4*i+4;a++){
   let j=next[a];if(isFinite(spill[j]))continue
   parent[j]=i;spill[j]=Math.max(spill[i],z[j]);push(j)
  }
 }
 let area=new Float64Array(n).fill(1),count=0
 for(let i of order.reverse()){
  if(sea[i])continue
  area[parent[i]]+=area[i]
  if(route)continue;let depth=spill[i]-z[i]
  if(depth<.06||area[i]<5)continue
  let j=i,path=[],cost=0
  while(j>=0&&!sea[j]&&path.length<14){
   j=parent[j]
   if(j<0||z[j]<z[i]-.01)break
   cost+=Math.max(0,z[j]-z[i]);path.push(j)
  }
  if(path.length>=14||!path.length||cost>Math.min(2.5,.28+.12*Math.sqrt(area[i])))continue
  let slope=Math.min(.009,(z[i]-.022)/(path.length+1))
  for(let k=0;k<path.length;k++)z[path[k]]=Math.min(z[path[k]],z[i]-slope*(k+1))
  count++
 }
 return route?{parent,order:order.reverse(),area}:count
}
