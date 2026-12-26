import {generateMap} from './offline/generate.js'
import {demoMap} from './resources.js'
export function geography(seed,width){
 if(width===448)return null
 if(width!==80)return generateMap(seed,width)
 if(seed!==6047)throw Error('试玩快照仅支持 6047')
 // This inland crop has no sea. Use its lowest boundary cell as the drain.
 const demo=demoMap()
 let outlet=0
 for(let i=0;i<6400;i++)if((i<80||i>=6320||i%80===0||i%80===79)&&demo.H[i]<demo.H[outlet])outlet=i
 return {...demo,width,height:80,sea:demo.B.map((_,i)=>+(i===outlet)),
  T:demo.H.map(h=>.66-h*.017),U:demo.B.map(b=>[3,4].includes(b)?.2:b===12?.96:.68)}
}
