// A terrain column is always followed by its wider turf cap in view.js.
// Cache only this opaque pair. Air, water, fog, shade props and animals
// still submit every world step. The cache never contains world state.
export function groundLayer(){
 let projection,keys=[],count=0,colour,depth
 function prepare(o,m,pixels,z,draw){
  const a=o.instanceMatrix.array,c=o.instanceColor.array,g=o.userData.terrain.ground
  let same=projection&&projection.every((v,i)=>m[i]===v)
  if(!same)projection=m.slice()
  let n=0
  function match(v){
   if(keys[n]!==v){same=false;keys[n]=v}
   n++
  }
  // In the valley, the cell id fixes x/z, dimensions and submission order.
  // Fog starts above the foot of solid ground, so wall() never clips
  // a solid against fog. Missing and fog neighbours are equivalent.
  for(let i=0;i<o.count-1;i++)if(g[i]&&a[16*i]<1.004){
   match(g[i]);match(a[16*i+5]);match(a[16*i+13]);match(a[16*i+29])
   for(let j=i*3;j<i*3+6;j++)match(c[j])
  }
  if(n!==count)same=false
  count=n
  if(same&&colour){
   pixels.set(colour);z.set(depth)
  }else{
   draw(o,1)
   colour??=new Uint32Array(pixels.length)
   depth??=new Float32Array(z.length)
   colour.set(pixels);depth.set(z)
  }
  draw(o,2)
 }
 return {prepare}
}
