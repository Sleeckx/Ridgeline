// The same bank survey drives the cliff mesh, water, sound and spray. Keep
// longitudinal rows ordered even on the outside of the trail's hairpins.
import {line,mix,smooth,clamp,SPAN,RIVER} from './course.js'
const {abs,min,max,sin,cos,tanh,sign}=Math
export const GORGE_Y=-115.4
export const inGorge=s=>s>=470&&s<=698
export const byRiver=s=>s>=RIVER[0]-24&&s<=RIVER[1]+24
export function bankXZ(r,u){
  const d=abs(u),along=sign(u)*(min(10,d)+4*tanh(max(0,d-10)*.25))*(1-smooth(27,128,d))
  return [r.x+u+(r.c-1)*along,r.z+r.n*along]
}
// A descending chain of pools. An upstream eddy can spill into a lower
// reach but the stream never follows the bike up a jump.
const first=RIVER[0]-25,last=RIVER[1]+25
const levels=new Float32Array((last-first)*2+1)
let prev=1e6
for(let j=0;j<levels.length;j++){
  const s=first+j*.5
  const bed=(line(s-4).h+line(s+4).h+line(s).h*2)*.25
  const pool=bed-1.22-.32*cos(.096*s)-.12*sin(.35*s)
  prev=levels[j]=min(prev-.004,pool)
}
export function streamY(s){
  const k=clamp(2*(s-first),0,levels.length-1.0001),i=k|0
  return mix(levels[i],levels[i+1],k-i)
}
export const riverWidth=s=>26+5.4*sin(.046*s)+2.6*sin(.11*s)+1.3*cos(.18*s)
export const gorgeWidth=s=>25+4.4*cos(.052*s)+3*sin(.27*s)
function fall(s,u,floor,h,reach,width,group){
  const r=line(s),[x,z]=bankXZ(r,u),side=sign(u)
  // Match the near bank's tangent. Further from the trail the offset grid
  // rotates towards the valley axis. Keep the impact point in the water.
  const a=r.a*(abs(u)>22?.58:1)
  return {s,u,x,y:floor+h,z,h,reach,width,nx:-side*cos(a),nz:-side*sin(a),group}
}
export const falls=[
  fall(585,-46,GORGE_Y-1,54,10,7.3,'gorge'),
  fall(623,28,GORGE_Y-1.2,77,12,10.6,'gorge'),
  fall(647,-30,GORGE_Y-1,64,10,5.9,'gorge'),
  fall(1037,17,line(1037).h-.45,36,9.7,5.6,'veil'),
  fall(1912,-riverWidth(1912)-5,streamY(1912)-1.4,28,8.75,6.1,'river'),
  fall(2013,-riverWidth(2013)-4,streamY(2013)-1.37,46,9.7,7.2,'river'),
  fall(2082,17.4,line(2082).h-.26,32,10,5.7,'ford'),
  fall(2188,-riverWidth(2188)-3,streamY(2188)-1.5,33,8,7.5,'river'),
  fall(2254,16.3,line(2254).h-.27,26,9.1,4.7,'ford')
]
export const isFreshet=f=>f.group==='veil'||f.group==='ford'
export const nearestWash=s=>s<1171?1037:s<1694?1305:s<2168?2082:2254
export function impact(f){
  return [f.x+f.nx*f.reach,f.y-f.h,f.z+f.nz*f.reach]
}
export const runnel=(f,x,z)=>(x-f.x)*f.nz-(z-f.z)*f.nx
export const advance=(f,x,z)=>(x-f.x)*f.nx+(z-f.z)*f.nz

function ledge(f,r,d,x,z,height){
  const across=abs(runnel(f,x,z)),v=advance(f,x,z)
  const inner=f.width*.5
  if(v< -70||v>f.reach+16||across>inner+32)return height
  const edge=smooth(inner*.64,inner+4.6,across)
  const rough=.63*sin(x*.49-z*.87)+.46*cos(z*.31+x*.27)+.14*sin(z*2.35-x*.72)
  const crack=abs(sin(z*.56-x*.32))*.67+abs(sin(z*1.24+x*.21))*.33
  const cut=(v+edge*(rough*1.97+crack*2.4-1.46))/f.reach
  // Water travels ballistically above two terraces. The recessed channel
  // leaves slivers of the dark step visible between individual ribbons.
  const wall=.39*smooth(-.067,.282,cut)+.49*smooth(.32,.61,cut)+.15*smooth(.58,.93,cut)
  const face=mix(wall,smooth(-1.28,1.3,cut),edge*.5)
  const cap=1.28+rough*2.71+crack*2.34+2.6*sin(x*.141+z*.13)
  const y=f.y-f.h*face-.42+edge*cap+max(0,-v-1)*.39
  const bank=smooth(r.w+.26,r.w+(isFreshet(f)?2.23:5.7),d)
  const mask=bank*(1-smooth(inner+4,inner+32,across))*smooth(-70,-18,v)*(1-smooth(f.reach+.34,f.reach+16,v))
  return mix(height,y,mask)
}
export function riverTerrain(r,u,x,z,h){
  const s=r.s,d=abs(u)
  if(inGorge(s)){
    const jiggle=1.36*sin(x*.21-z*.34)+.65*cos(z*.63+x*.45)+.31*cos(x*2.2+z*.31)
    const mouth=smooth(SPAN[0]-.1,SPAN[0]+8,s)*(1-smooth(SPAN[1]-8,SPAN[1]+.1,s))
    const depth=smooth(SPAN[0]-20,SPAN[0]+13,s)*(1-smooth(SPAN[1]-12,SPAN[1]+21,s))
    const slope=d-(u<0?78:gorgeWidth(s))+jiggle
    const bank=smooth(-7,13,slope)
    const rock=22+8*sin(x*.19+z*.073)+4.8*jiggle+8*cos(z*.043)
    const cut=GORGE_Y-7+jiggle+bank*(60+rock)
    const opening=mix(mouth,depth,smooth(4.5,22,d))
    h=mix(h,cut,opening*(1-smooth(41,90,slope)))
    if(s>=SPAN[0]&&s<=SPAN[1]&&d<4.2)h=min(h,r.h-.19)
  }
  if(byRiver(s)&&u< -r.w){
    const t=smooth(RIVER[0]-16,RIVER[0]+12,s)*(1-smooth(RIVER[1]-12,RIVER[1]+16,s))
    const jitter=sin(x*.6-z*.34)*.63+.39*cos(z*1.37+x*.29)+.15*cos(x*2.2+z*.91)
    const edge=d-r.w,far=d-riverWidth(s)
    const water=streamY(s)
    const shoal=water-2.95+.48*jitter+smooth(-4,1.4,far+jitter)*4.05
    const bank=shoal+smooth(-1,15,far)*(6.6+1.6*jitter+6*cos(s*.05)+.37*far)+smooth(14,62,far)*7
    h=mix(h,bank,t*smooth(.08,3.8,edge+jitter*.35)*(1-smooth(52,104,far)))
  }
  if(d>r.w&&d<112&&(inGorge(s)||byRiver(s)||abs(s-1037)<62)){
    for(const f of falls){
      if(f.u*u<0||abs(s-f.s)>62)continue
      h=ledge(f,r,d,x,z,h)
      if(isFreshet(f)&&abs(s-f.s)<12){
        const dist=abs(s-f.s)
        const channel=r.h+r.bank*r.w+.073*(d-r.w)+.055*sin(x+z*.77)
        h=mix(h,channel,smooth(r.w+.13,r.w+1.08,d)*(1-smooth(9.6,13,d))*(1-smooth(3.2,9,dist)))
      }
    }
  }
  return h
}
