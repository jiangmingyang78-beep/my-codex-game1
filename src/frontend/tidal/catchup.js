// Use the live clock only to decide when to yield, never how far to simulate.
export function settle(s,steps,stop=()=>false){
 if(!Number.isSafeInteger(steps)||steps<0)throw Error('Invalid step count')
 let n=0
 while(n<steps){s.tick();n++;if(n<steps&&stop())break}
 return n
}
export async function catchUp(s,steps,progress,clock=()=>performance.now(),pause=yieldToHost) {
 if(!Number.isSafeInteger(steps)||steps<0)throw Error('Invalid step count')
 if(!steps)return
 progress(0,steps)
 let at=clock()
 for(let i=0;i<steps;){
   i+=settle(s,Math.min(12,steps-i),()=>clock()-at>=12)
   if(i<steps&&clock()-at>=12){
     progress(i,steps)
     await pause()
     at=clock()
   }
 }
 progress(steps,steps)
}
function yieldToHost(){
 return globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))
}
