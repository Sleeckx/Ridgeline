import {smooth} from './course.js'

// Distance from the surveyed edge in normalized half-widths. Reserve
// a dry rim even when the height field would fill a whole puddle.
export function surfaceMix(t,variation=0){
  const inset=1-Math.abs(t)
  const drift=.094*Math.max(-1,Math.min(1,variation))
  return [smooth(.015,.37+drift,inset),smooth(.084,.311+drift,inset)]
}
