// Same order as Vector3.applyMatrix4, then project from rounded world
// coordinates. Never combine matrices across the Float32 rounding boundary.
export function rigidProjection({xyz,bones},matrices,world,screen,m,w,h){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
 let last=-1,a,affine
 for(let i=0,k=0;i<bones.length;i++,k+=3){
  if(last!==bones[i]){
   last=bones[i];a=matrices[last].elements
   affine=a[3]===0&&a[7]===0&&a[11]===0&&a[15]===1
  }
  const x=xyz[k],y=xyz[k+1],z=xyz[k+2]
  const d=affine?1:1/(a[3]*x+a[7]*y+a[11]*z+a[15])
  world[k]=(a[0]*x+a[4]*y+a[8]*z+a[12])*d
  world[k+1]=(a[1]*x+a[5]*y+a[9]*z+a[13])*d
  world[k+2]=(a[2]*x+a[6]*y+a[10]*z+a[14])*d
  const X=world[k],Y=world[k+1],Z=world[k+2]
  screen[k]=(m[0]*X+m[4]*Y+m[8]*Z+m[12]+1)*w*.5
  screen[k+1]=(1-m[1]*X-m[5]*Y-m[9]*Z-m[13])*h*.5
  screen[k+2]=m[2]*X+m[6]*Y+m[10]*Z+m[14]
  left=Math.min(left,screen[k]);right=Math.max(right,screen[k])
  top=Math.min(top,screen[k+1]);bottom=Math.max(bottom,screen[k+1])
 }
 return [left,right,top,bottom]
}
