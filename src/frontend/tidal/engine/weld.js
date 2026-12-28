// Identical rigid positions occur once per face in the voxel assets.
const welded=new WeakMap()
export function weld(g,attr,skin,weights){
 let item=welded.get(g)
 if(item&&item.version===attr.version&&item.skin===skin.version&&item.weights===weights.version&&item.index===g.index?.version)return item
 const seen=new Map(),ids=[],index=new Uint32Array(attr.count)
 for(let k=0;k<attr.count;k++){
  const key=weights.getX(k)===1?[skin.getX(k),attr.getX(k),attr.getY(k),attr.getZ(k)].join('/'):'single'+k
  let id=seen.get(key)
  if(id===undefined){id=k;seen.set(key,k);ids.push(k)}
  index[k]=id
 }
 const src=g.index?.array,faces=new Uint32Array(src?src.length:attr.count)
 for(let j=0;j<faces.length;j++)faces[j]=index[src?src[j]:j]*3
 item={version:attr.version,skin:skin.version,weights:weights.version,index:g.index?.version,ids,faces}
 welded.set(g,item)
 return item
}

// Dense GPU preparation data follows the existing weld order. Decode each
// attribute once per geometry version, retaining Three's number precision.
export function dense(pack,attr,skin,weights){
 if(pack.dense)return pack.dense
 const len=pack.ids.length
 const xyz=new Float64Array(3*len),bones=new Int32Array(len)
 const remap=new Uint32Array(attr.count)
 for(let i=0;i<len;i++){
  const k=pack.ids[i]
  remap[k]=3*i
  xyz[3*i]=attr.getX(k);xyz[3*i+1]=attr.getY(k);xyz[3*i+2]=attr.getZ(k)
  bones[i]=weights.getX(k)===1?skin.getX(k):-1
 }
 return pack.dense={xyz,bones,rigid:!bones.includes(-1),faces:pack.faces.map(x=>remap[x/3])}
}
