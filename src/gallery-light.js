import {GALLERY,mix,smooth} from './course.js'
import {SUN_AZIMUTH as sun,SUN_ELEVATION} from './alps.js'
// Trace to a window on the open side of the gallery. The occlusion is
// independent of overlapping canopy shadows stored in the contact atlas.
export const bay=9
export function galleryLight(r,u){
  const [a,b]=GALLERY,inside=smooth(a-3,a+2,r.s)*(1-smooth(b-2,b+3,r.s))
  if(!inside)return 1
  const gap=r.a-sun,across=Math.max(.31,Math.sin(gap))
  const dist=Math.max(0,5.55+u)/across
  const delta=dist*Math.cos(gap)
  const h=dist*Math.tan(SUN_ELEVATION)+r.bank*(u+5.55)-r.gr*delta
  const along=r.s+delta-a
  const side=Math.abs(along-bay*Math.round(along/bay))
  const light=smooth(.41,1.34,side)*smooth(.21,.91,h)*(1-smooth(3.21,4.71,h))
  const lamp=Math.max(0,1-Math.abs(r.s-a-bay*(Math.floor((r.s-a)/bay)+.5))*.34)*smooth(.9,4,u)
  return mix(1,.24+light*1.09+lamp*.46,inside)
}
