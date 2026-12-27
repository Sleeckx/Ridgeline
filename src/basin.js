import {line,mix,smooth,clamp,RIVER} from './course.js'
import {falls,impact,nearestWash} from './wildwater.js'

const {abs,sin,cos,max,sqrt}=Math
export const FALLS=1305,LAKE_Y=-182.6
export const lakeSide=(s,u)=>u<0&&s>1100&&s<1495
// Close the basin on all four sides. The crest on the far shore follows
// nested glacial moraines. Never change the surface under either wheel.
export function basinHeight(s,d,x,z,h){
  if(d<=6.9||d>=340||s<1100||s>1495)return h
  const across=(d-84)*.0085,along=(s-1293)*.00962
  const ripple=sin(x*.057+z*.097)*.057+cos(x*.149-z*.069)*.047+sin(x*.31+z*.23)*.016
  const q=sqrt(across*across+along*along)+ripple
  const shore=smooth(.875,1.095,q)
  const ridges=8*sin(x*.046-z*.031)+5*sin(z*.136+x*.027)+1.85*cos(x*.3+z*.27)
  const rock=22+24*sin(x*.029-z*.018)+ridged(x,z)
  const wall=smooth(1.05,1.49,q)*max(8,rock+.47*ridges)*smooth(8,100,d)
  const y=LAKE_Y-9.6+shore*14.1+wall+shore*(1.71*ripple+.22*ridges)
  const bound=smooth(6.9,14,d)*smooth(1100,1152,s)*(1-smooth(1428,1495,s))*(1-smooth(258,340,d))
  const shoreLip=smooth(1357,1374,s)*(1-smooth(1401,1440,s))*smooth(6.9,10,d)*(1-smooth(15,25,d))
  const floor=mix(h,y,bound)
  return mix(floor,max(floor,LAKE_Y+1.27+.71*sin(x*.13)+.46*cos(z*.39)),shoreLip)
}
function ridged(x,z){
  return 29*(1-abs(sin(x*.07+z*.043)*.68+sin(x*.13-z*.06)*.32))
}
export function wetZone(s){
  const t=s-nearestWash(s)
  return smooth(-48,-13,t)*(1-smooth(16,55,t))
}
// Anticipate the exit of the hairpin with the rider's eyes. The camera
// housing still follows the bike and steering stays in the road frame.
export const lookAhead=s=>-.137*smooth(1295,1323,s)*(1-smooth(1336,1363,s))
// Water drops over a pair of existing slopes. Reach is the horizontal
// distance from lip to plunge pool. Both are part of the continuous terrain.
// Re-anchor the two surveyed lips to the local trail after a realignment
// upstream. Their offsets from the hairpin and water level stay fixed.
const bend=line(FALLS),dx=bend.x-23.18735002548265,dz=bend.z+1174.429069221148
export const cascades=[
  {x:38.66+dx,z:-1178.32+dz,y:-155.42,h:20.9,nx:-.952,nz:.306,reach:8.86,width:3.58,s:1305},
  {x:-81.05+dx,z:-1250.26+dz,y:-164.95,h:18.4,nx:.54,nz:.842,reach:9.65,width:4.72,s:1399}
]
export function shelfHeight(f,d,x,z,ground){
  const left=f===cascades[1]
  const u=(x-f.x)*f.nz-(z-f.z)*f.nx
  const v=(x-f.x)*f.nx+(z-f.z)*f.nz
  const bank=smooth(left?12:5.5,left?42:11,d)
  const width=left?98:62
  if(!bank||v>32||v< -104||abs(u)>width)return ground
  const reach=bank*(1-smooth(.59*width,width,abs(u)))*smooth(-104,-45,v)*(1-smooth(11,32,v))
  const wall=smooth(2,7.8,abs(u))
  const gorge=1-smooth(2.17,5.27,abs(u)+.63*sin(v*1.11))
  const band=sin(x*.176+z*.051)+.6*sin(z*.21-x*.36)+.32*sin(x*1.16+z*.66)
  const ripple=abs(sin(x*.71+z*.82))+.37*sin(z*1.93-x*1.2)
  const spur=6.2*sin(.048*u+.053*v)+4.8*cos(.162*u-.119*v)+3.6*band
  const edge=(v-wall*(spur*.31+ripple*.44))/f.reach
  const stepped=.35*smooth(-.048,.24,edge)+.48*smooth(.337,.585,edge)+.17*smooth(.61,.95,edge)
  const gradual=smooth(-1.93,1.34,edge)
  const cliff=mix(stepped,gradual,smooth(5,22,abs(u)+1.2*band)*.88)
  const rear=max(0,-v-2),upland=rear*(left?.235:.266)+smooth(10,52,rear)*(1.65*band+3.46*sin(x*.047+z*.071))
  const wet=f.y+.18-cliff*f.h+upland-gorge*(.39+.067*rear)
  const rock=wall*(1-smooth(.25,1.7,edge))*(1.71+spur*.3+(ripple-.58)*.84)+wall*sin(u*.71+v*.49)*.49
  const shore=left?smooth(.76,2.4,edge)*6.7:0
  return mix(ground,wet+rock-shore,reach)
}
// Cross-trail freshets. The same coordinates drive the wet clay, tyre spray,
// sound and the portable renderer. The original surveyed heightfield stays put.
export function sprayRunoff(u,s,grain=.5){
  const shield=wetZone(s)
  if(!shield||abs(u)>1.45)return {damp:0,clay:0,pool:0}
  const t=s-nearestWash(s)
  const eddy=sin(9*u+t*1.57)*.14+sin(25*u-t*2.23)*.063+(grain-.5)*.49
  const stream=abs(t+.91*u+eddy+.28*sin(4.2*u))
  const lobe=abs(t-3.85+.48*u-eddy*1.44+.33*cos(5.43*u))
  const trickle=abs(t+8.07+.77*u+eddy+.19*cos(11*u))
  const flow=max(1-smooth(.39,1.26,stream),.86*(1-smooth(.23,.82,lobe)),.66*(1-smooth(.13,.62,trickle)))
  const earth=shield*(1-smooth(.93,1.42,abs(u)))
  const low=.22*sin(1.71*t+u*5)+.19*cos(.426*t-13*u)+.13*sin(3.43*t+21*u)+.52*(grain-.5)
  const clay=smooth(.04,.66,earth*(.63+low))
  const damp=max(clay,earth*.98)
  return {damp,clay,pool:max(flow,smooth(.94,1.15,earth*(.57+low))*.84)}
}
// Smooth equal-power transitions between sources. Follow the listener's
// head in the scenic camera. A river bed underneath the cascades is quieter.
const sources=[cascades[0],...falls,cascades[1]].map(f=>({s:f.s,at:impact(f),size:f.width,
  range:f.group==='gorge'?1.31:f.u<0?.96:f===cascades[1]?.63:1}))
export function fallsSound(p){
  const r=line(p.s)
  const x=p.tour?.eye[0]??r.x+r.c*p.u,z=p.tour?.eye[2]??r.z+r.n*p.u
  const heading=p.heading
  const river=.17*smooth(RIVER[0]-28,RIVER[0]+22,p.s)*(1-smooth(RIVER[1]-16,RIVER[1]+35,p.s))
  let total=river*river,side=-.74*cos(heading-r.a)*total
  for(const f of sources){
    if(abs(p.s-f.s)>193)continue
    const dx=f.at[0]-x,dz=f.at[2]-z,dy=f.at[1]-(p.tour?.eye[1]??r.h)
    const d=sqrt(dx*dx+dz*dz+25+dy*dy*.18)
    const gain=(1-smooth(44*f.range,126*f.range,d))*.99/(1+.00163*d*d*(4.15/f.size))
    total+=gain*gain;side+=gain*gain*clamp((dx*cos(heading)+dz*sin(heading))/d,-.86,.86)
  }
  return [clamp(sqrt(total)),side/max(.00001,total)]
}
