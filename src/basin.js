import {line,mix,smooth,clamp,RIVER} from './course.js'
import {falls,impact,nearestWash,rapids,larches,plunge,millrace,brook,terraces,raceStation,raceWidth} from './wildwater.js'
import {silt} from './sediment.js'

const {abs,sin,cos,max,sqrt}=Math
export const FALLS=1305,LAKE_Y=-182.6
// Local axes of the Mirror Lake landing. +Z points out over the water.
export const landing=(x,h,z)=>[-54.8+x,LAKE_Y+h,-1239.8+z]
const [dockX,,dockZ]=landing(0,0,0)
export const lakeSide=(s,u)=>u<0&&s>1100&&s<1495
// Bury the edge of the plane inside the rock berm. The trail drops below
// the water level at the end of the lake, behind this narrow divide.
export const lakeRim=s=>4.55+5.73*smooth(1350,1369,s)
export function lakeBank(s,d,x,z,height){
  if(s<1340||s>1418||d<4.2||d>21)return height
  const edge=d-lakeRim(s)
  const reach=smooth(1340,1350,s)*(1-smooth(1406,1418,s))*smooth(-2,-.25,edge)*smooth(4.2,5.2,d)
  const spur=.39*sin(.72*s)+.18*cos(1.33*s+.31*d)+.13*sin(1.7*x-.74*z)
  const ridge=LAKE_Y+.88+spur-.52*Math.abs(edge)-.08*edge*edge
  return mix(height,max(height,ridge),reach)
}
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
  const basin=mix(floor,max(floor,LAKE_Y+1.27+.71*sin(x*.13)+.46*cos(z*.39)),shoreLip)
  // Low forested spur, with a notch of deep water under the jetty.
  if(d<9||s<1310||s>1440)return basin
  const dx=x-dockX,dz=z-dockZ
  const point=1-smooth(8,24,abs(dx+4*sin(dz*.28)))
  const inlet=smooth(-15,-1,dz+.06*dx*dx+2.6*ripple)
  // The ledges of the islet follow the same fracture planes above and
  // below the water. Give it a sloping foot instead of a vertical rim.
  const seam=.56*sin(.63*dx+.39*dz)+.33*cos(.38*dx-1.08*dz)+.22*sin(1.38*dx-.77*dz)
  const island=1-smooth(-.09,1.65,((dx+22)/12)**2+((dz-4)/8)**2+1.5*ripple-.123*seam)
  const hummock=LAKE_Y-8+island*(11.17+6.1*ripple+.85*seam)
  const cape=LAKE_Y+2.83-6.46*inlet+8.8*ripple+.13*ridges
  const back=1-smooth(13,40,-dz)
  return mix(basin,max(hummock,mix(basin,cape,point*back)),smooth(9,16,d)*smooth(1310,1331,s)*(1-smooth(1413,1440,s)))
}
function ridged(x,z){
  return 29*(1-abs(sin(x*.07+z*.043)*.68+sin(x*.13-z*.06)*.32))
}
// Washes differ in length, angle across the track, channel width and
// branching. Keep the four values in step with the portable wash shader.
export const runoffProfiles=[
  [.94,-.96,1.21,.93], // two branches below Horsetail
  [1,0,1,.86],          // three strands of glacial melt
  [.83,.93,1.61,0],    // narrow drain below the wheel
  [.79,-.56,.74,.34]   // broad, shallow gravel ford
]
const profileFor=s=>runoffProfiles[s<1171?0:s<1694?1:s<2168?2:3]
export function wetZone(s){
  const t=(s-nearestWash(s))/profileFor(s)[0]
  return smooth(-48,-13,t)*(1-smooth(16,55,t))
}
// Anticipate the exit of the hairpin with the rider's eyes. The camera
// housing still follows the bike and steering stays in the road frame.
export const lookAhead=s=>-.137*smooth(1295,1323,s)*(1-smooth(1336,1363,s))
  +.084*smooth(966,984,s)*(1-smooth(1002,1028,s))
  +.069*smooth(2022,2049,s)*(1-smooth(2060,2080,s))
// The original two-stage glacier cascade spills into the hairpin.
const bend=line(FALLS),dx=bend.x-23.18735002548265,dz=bend.z+1174.429069221148
export const glacier={x:38.66+dx,z:-1178.32+dz,y:-155.42,h:20.9,nx:-.952,nz:.306,
  reach:8.86,width:3.58,s:FALLS,form:'curtain',steps:[[.4,.375],[1,1]]}
export const cascades=[glacier]
export function shelfHeight(f,d,x,z,ground){
  const u=(x-f.x)*f.nz-(z-f.z)*f.nx
  const v=(x-f.x)*f.nx+(z-f.z)*f.nz
  const bank=smooth(5.5,11,d)
  const width=62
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
  const rear=max(0,-v-2),upland=rear*.266+smooth(10,52,rear)*(1.65*band+3.46*sin(x*.047+z*.071))
  const wet=f.y+.18-cliff*f.h+upland-gorge*(.39+.067*rear)
  const rock=wall*(1-smooth(.25,1.7,edge))*(1.71+spur*.3+(ripple-.58)*.84)+wall*sin(u*.71+v*.49)*.49
  return mix(ground,wet+rock,reach)
}
// Cross-trail freshets. The same coordinates drive the wet clay, tyre spray,
// sound and the portable renderer. The original surveyed heightfield stays put.
export function sprayRunoff(u,s,grain=.5){
  const shield=wetZone(s)
  if(!shield||abs(u)>1.45)return {damp:0,clay:0,pool:0}
  const [,angle,width,branch]=profileFor(s)
  const t=(s-nearestWash(s)+angle*u)*width
  const eddy=sin(9*u+t*1.57)*.14+sin(25*u-t*2.23)*.063+(grain-.5)*.49
  const stream=abs(t+.91*u+eddy+.28*sin(4.2*u))
  const lobe=abs(t-3.85+.48*u-eddy*1.44+.33*cos(5.43*u))
  const trickle=abs(t+8.07+.77*u+eddy+.19*cos(11*u))
  let flow=max(1-smooth(.39,1.26,stream),branch*(1-smooth(.23,.82,lobe)),s>1171&&s<1694?.66*(1-smooth(.13,.62,trickle)):0)
  const x=u*line(s).w
  if(abs(s-millrace.s)<6){
    const edge=abs(s-raceStation(x))+.106*silt(x*4.3,s*3.1)
    flow=1-smooth(.62,1.34,edge/raceWidth(x))
  }
  const earth=shield*(1-smooth(.93,1.42,abs(u)))
  // Broad wet fans bleed into gravel at the edge. Grass, loose stones
  // and a higher crown interrupt the wash. Nothing here tiles with t.
  const bend=silt(s*.36+x*.22,x*.86-s*.11)
  const seep=silt(s*.187+x*.29,x*.417-s*.08+bend*.51)
  const grit=silt(s*1.21-x*1.93,x*1.86+s*.63)
  const hollow=1-smooth(.025,.205,abs(abs(u)-.44+.046*bend))
  const low=.29*seep+.176*bend+.094*grit+.104*hollow+.16*(grain-.5)
  const clay=max(smooth(.04,.74,earth*(.588+low)*profileFor(s)[0]),smooth(.03,.49,flow))
  const damp=max(clay,earth*(.94+.06*seep))
  return {damp,clay,pool:flow}
}
// Smooth equal-power transitions between sources. Follow the listener's
// head in the scenic camera. A river bed underneath the cascades is quieter.
const sources=[glacier,...falls].map(f=>({s:f.s,at:impact(f),size:f.width,
  range:f===plunge?1.31:f===terraces?.9:f===millrace?.46:f===brook?.38:1,
  gain:f===millrace?.39:f===brook?.3:f===terraces?.66:.99,
  rate:f===plunge?.74:f===terraces?1.14:f===millrace?1.23:f===brook?1.39:f===glacier?.93:1.04}))
export function fallsSound(p){
  const r=line(p.s)
  const x=p.tour?.eye[0]??r.x+r.c*p.u,z=p.tour?.eye[2]??r.z+r.n*p.u
  const heading=p.heading
  const river=(.15+.25*rapids(p.s)-.055*larches(p.s))*smooth(RIVER[0]-28,RIVER[0]+22,p.s)*(1-smooth(RIVER[1]-16,RIVER[1]+35,p.s))
  let total=river*river,side=-.74*cos(heading-r.a)*total,tone=total*(1.16+.2*rapids(p.s))
  for(const f of sources){
    if(abs(p.s-f.s)>193)continue
    const dx=f.at[0]-x,dz=f.at[2]-z,dy=f.at[1]-(p.tour?.eye[1]??r.h)
    const d=sqrt(dx*dx+dz*dz+25+dy*dy*.18)
    const gain=(1-smooth(44*f.range,126*f.range,d))*f.gain/(1+.00163*d*d*(4.15/f.size))
    tone+=gain*gain*f.rate
    total+=gain*gain;side+=gain*gain*clamp((dx*cos(heading)+dz*sin(heading))/d,-.86,.86)
  }
  return [clamp(sqrt(total)),side/max(.00001,total),total>.00001?tone/total:1]
}
