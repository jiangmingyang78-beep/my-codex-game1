// One following tick can arrive early after the scheduler catches up.
export function resumeNext(cut,worker,tick,gap,last){
 return cut||!!(worker&&tick&&gap>145&&last>0)
}
// Only a discontinuity without matching geometry needs a fresh idle sample.
export function nextPose(missing,sample){
 return missing&&sample.cut>57?sample:null
}