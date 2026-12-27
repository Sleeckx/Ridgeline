import {line,smooth} from './course.js'
const {sin,cos}=Math
// The flyby is keyed to the crossing so it is still visible to a rider
// who braked earlier. Rotor speed and fine corrections use real time.
// Shared by the audio listener, the camera and both renderers.
export function flyby(s,time){
  const along=594-.173*(s-555)
  const offset=(s-563)*.364+.32*sin(time*1.7)
  const altitude=8.58+smooth(553,602,s)*9.1+(1-smooth(423,527,s))*26+.27*cos(time*1.64)
  const r=line(along)
  return {x:r.x+r.c*offset,y:r.h+altitude,z:r.z+r.n*offset,
    heading:r.a+2.035,bank:-.134+.153*sin(.95*time),offset,along}
}
