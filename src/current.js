import {line} from './course.js'
import {bankXZ,streamY,byRiver,riverWidth} from './wildwater.js'
import {LAKE_Y,lakeSide} from './basin.js'
// The flow survey uses world X and -Z. A texel is shared by the upstream
// and downstream meshes even where track curvature changes abruptly.
export const channel={west:-100,north:1636,width:80,length:464,ppm:6,speed:7,tile:320}

// Local tangent plane y = ax + bz + c. The two tangents also account for
// the narrowing of the outside bank on a tight bend.
export function streamPlane(s,u,span=1){
  const r=line(s),[x,z]=bankXZ(r,u)
  const [x0,z0]=bankXZ(line(s-span),u),[x1,z1]=bankXZ(line(s+span),u)
  const [x2,z2]=bankXZ(r,u-.5),[x3,z3]=bankXZ(r,u+.5)
  const dx=x1-x0,dz=z1-z0,acrossX=x3-x2,acrossZ=z3-z2
  const k=(streamY(s+span)-streamY(s-span))/Math.min(-.5,acrossX*dz-acrossZ*dx)
  const a=-k*acrossZ,b=k*acrossX
  return [a,b,streamY(s)-a*x-b*z]
}
// The waterline must meet a sloping rock at the stream's local grade.
// The extra plane is per instance, independent of the selected rock LOD.
export function wetPlane(row){
  const {station:s,radius}=row
  if(!(s>=1158&&s<=1404||byRiver(s)))return
  const m=row.matrix.elements,x=m[12],z=m[14],r=line(s)
  const u=(x-r.x)*r.c+(z-r.z)*r.n
  if(u> -r.w+radius*.67)return
  if(lakeSide(s,u)&&Math.abs(m[13]-LAKE_Y)<radius+.62)return [0,0,LAKE_Y]
  if(!byRiver(s)||-u>riverWidth(s)+radius+2||Math.abs(m[13]-streamY(s))>radius+.62)return
  return streamPlane(s,u)
}
