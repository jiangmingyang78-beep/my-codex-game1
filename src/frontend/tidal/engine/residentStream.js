// Keep separate double-buffered stores for shared model vertices, face
// indices and raster packets. All writes target the inactive set.
export function residentStream(gl,program){
 const indexed=gl.getUniformLocation(program,'indexed')
 const create=()=>({raw:store(),faces:store(),vaos:[],rows:0,texture:null})
 function store(){return {buffer:gl.createBuffer(),last:new Uint32Array(0),length:0}}
 const slots=[create(),create()]
 let active=slots[0]
 // Compare raw bits, including packed colors and signed zero. A slot may
 // be two samples old. Never infer changes from the other slot.
 function put(store,array,n){
  if(!n){store.length=0;return 0}
  gl.bindBuffer(gl.ARRAY_BUFFER,store.buffer)
  const bits=new Uint32Array(array.buffer,0,n)
  let first=0,end=n
  if(store.last.length<n){
   const capacity=2**Math.ceil(Math.log2(n))
   gl.bufferData(gl.ARRAY_BUFFER,capacity*4,gl.DYNAMIC_DRAW)
   store.last=new Uint32Array(capacity)
  }else{
   const limit=Math.min(n,store.length),prior=store.last
   while(first<limit&&bits[first]===prior[first])first++
   if(n===store.length)while(end>first&&bits[end-1]===prior[end-1])end--
  }
  store.length=n
  if(first<end){
   gl.bufferSubData(gl.ARRAY_BUFFER,first*4,bits,first,end-first)
   // Two changed ends imply a full transfer. Skip mirroring a stream
   // which changes edge to edge. Rebuild its comparison copy once
   // the leading words repeat, even if the camera is stationary.
   if(!first&&end===n&&store.head!==bits[0]){
    store.head=bits[0]
    store.length=0
   }else store.last.set(bits.subarray(first,end),first)
  }
  return (end-first)*4
 }
 function vertices(slot,positions,nv){
  const rows=Math.max(1,Math.ceil(nv/8192))
  if(slot.rows<rows){
   if(slot.texture)gl.deleteTexture(slot.texture)
   slot.texture=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,slot.texture)
   slot.rows=2**Math.ceil(Math.log2(rows))
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,2048,slot.rows)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  }else gl.bindTexture(gl.TEXTURE_2D,slot.texture)
  if(nv)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,2048,rows,gl.RGBA,gl.FLOAT,positions)
 }
 function stage(data,n,{solid=0,positions,indices,meshes,nf,nv}){
  const slot=active===slots[0]?slots[1]:slots[0]
  vertices(slot,positions,nv)
  gl.bindTexture(gl.TEXTURE_2D,active.texture)
  slot.bytes=put(slot.raw,data,n*20-solid*9)+put(slot.faces,indices,nf)+32768*Math.ceil(nv/8192)
  let used=0
  function range(isModel,start,end,ground=false){
   if(start>=end)return
   const part=slot.vaos[used++]??={vao:gl.createVertexArray()}
   part.count=end-start
   const stride=isModel?16:ground?44:80
   const offset=stride*start-(isModel||ground?0:solid*36)
   if(part.model===isModel&&part.stride===stride&&part.offset===offset)return
   const layoutChanged=part.model!==isModel
   part.model=isModel;part.stride=stride;part.offset=offset
   gl.bindVertexArray(part.vao)

   gl.bindBuffer(gl.ARRAY_BUFFER,isModel?slot.faces.buffer:slot.raw.buffer)
   if(layoutChanged)for(let i=0;i<9;i++)gl.disableVertexAttribArray(i)
   function attr(i,offset,size,type){
    if(layoutChanged){gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1)}
    gl.vertexAttribPointer(i,size,type,i===3,stride,part.offset+offset)
   }
   if(isModel){
    attr(8,0,3,gl.UNSIGNED_INT)
    attr(3,12,4,gl.UNSIGNED_BYTE)
   }else{
    for(const [i,k] of (ground?[0,3,6,9,10,0,3,6]:[0,3,6,9,10,11,14,17]).entries())
     attr(i,k*4,i===3?4:i===4?1:3,i===3?gl.UNSIGNED_BYTE:gl.FLOAT)
   }
  }
  range(false,0,solid,true)
  let cursor=solid
  for(let k=0;k<meshes.length;k++){
   const {offset,start}=meshes[k]
   range(false,cursor,offset)
   range(true,start,meshes[k+1]?.start??nf/4)
   cursor=offset
  }
  range(false,cursor,n)
  slot.used=used
  return slot
 }
 return {stage,use(slot){active=slot;gl.bindTexture(gl.TEXTURE_2D,slot.texture)},draw(){
  for(let k=0;k<active.used;k++){
   const part=active.vaos[k]
   gl.bindVertexArray(part.vao)
   gl.uniform1i(indexed,part.model?1:0)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,part.count)
  }
 }}
}
