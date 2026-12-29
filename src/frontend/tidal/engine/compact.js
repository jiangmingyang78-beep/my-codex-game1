// Gather selected cells directly into their final buffers. Dedicated loops
// keep the load and store types stable. Each chunk is ordered by grid row.
export function gather(a,index){
 const n=index.length
 if(a instanceof Float32Array){
  const b=new Float32Array(n)
  for(let j=0;j<n;j++)b[j]=a[index[j]]
  return b
 }
 if(a instanceof Float64Array){
  const b=new Float64Array(n)
  for(let j=0;j<n;j++)b[j]=a[index[j]]
  return b
 }
 if(a instanceof Uint8Array){
  const b=new Uint8Array(n)
  for(let j=0;j<n;j++)b[j]=a[index[j]]
  return b
 }
 const b=new a.constructor(n)
 for(let j=0;j<n;j++)b[j]=a[index[j]]
 return b
}