import {line} from './course.js'

// Two counterbalanced cabins share the haul rope. The trolley follows
// the cable's sag while the suspended cabin remains almost level.
export const terminal=1960
export const stationRow=line(terminal)
export const wireHeight=u=>13.45+.0094*u*u-.086*u
export function spanPoint(u,height,lane){
  const {x,h,z,c,n}=stationRow
  return [x+c*u+n*lane,h+height,z+n*u-c*lane]
}
export function gondola(time,side,station,scenic=false){
  // Phase the pass with the approach. A slower ride still sees the two
  // cars meet. Wind drives a small independent pendulum at the hanger.
  const phase=(station-1935)*(scenic?.029:.0051)+.041*Math.sin(time*.49)
  const u=side*36.6*Math.sin(phase)
  const swing=.037*Math.sin(phase)*side+.012*Math.sin(1.62*time+side)
  const position=spanPoint(u,wireHeight(u),3.22*side)
  return {position,swing,u}
}
