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
// Stream power changes along the course. Shallow gravel flats open out
// below the trees, then pinch to a much faster, boulder-strewn chute.
export const rapids=s=>smooth(2110,2162,s)*(1-smooth(2266,2308,s))
export const larches=s=>smooth(1802,1858,s)*(1-smooth(1920,1984,s))
export const riverWidth=s=>26+5.4*sin(.046*s)+2.6*sin(.11*s)+1.3*cos(.18*s)+larches(s)*10-rapids(s)*8
// The trail and the valley skirt normally sink into each other at
// 24–38 m. Keep the actual bank elevation where this seam crosses
// the channel. A small offset still separates the two overlapping grids.
export function bankInset(r,u,depth,skirt=false){
  if(!depth||u>=-13||!byRiver(r.s))return depth
  const far=-u-riverWidth(r.s)
  const reach=smooth(RIVER[0]-22,RIVER[0]-9,r.s)*(1-smooth(RIVER[1]+9,RIVER[1]+22,r.s))
  const bank=smooth(-6,-.45,far)*(1-smooth(4,14,far))
  return mix(depth,min(depth,skirt?.16:.025),reach*bank*smooth(13,20,-u))
}
// The same survey is used for river depth, exposed bars and bow waves.
export const shoals=[
  // centre, distance to bank, half-length, half-width, crest above water
  [1854,17,14,4.4,.51],[1886,20,20,6.1,1.52],[1900,25,11,4.7,.58],
  [1928,14,9,3.8,.73],[1968,24,12,4,.65],[2050,16,10,3.9,.34],
  [2152,13,6.8,3.9,.82],[2170,10.6,6.6,3.2,.39],[2198,14,10,5.2,.81],
  [2223,10,7,3.8,.63],[2244,18,8,2.7,.63],[2271,13,7.8,3.6,.38]
]
export function barHeight(s,d){
  let h=-3.6
  for(const [a,b,len,w,height] of shoals){
    if(abs(s-a)>len*1.52)continue
    const u=(s-a)/len,v=(d-b-u*1.8-.67*sin(.54*s))/w
    const q=v*v+u*u+.09*cos(s*3.1-d*.8)+.06*sin(d*2.7+s)
    h=max(h,height-(height+3.6)*smooth(.13,1.65,q))
  }
  return h
}
export const gorgeWidth=s=>25+4.4*cos(.052*s)+3*sin(.27*s)
function fall(s,u,floor,h,reach,width,group,form,steps){
  const r=line(s),[x,z]=bankXZ(r,u),side=sign(u)
  // Match the near bank's tangent. Further from the trail the offset grid
  // rotates towards the valley axis. Keep the impact point in the water.
  const a=r.a*(abs(u)>22?.58:1)
  return {s,u,x,y:floor+h,z,h,reach,width,nx:-side*cos(a),nz:-side*sin(a),group,form,steps}
}
// Shelf endpoints are [reach, vertical drop] as fractions of the total.
// Each crest is shared by the rock profile, moving water and impact mist.
export const plunge=fall(623,28,GORGE_Y-1.2,77,12,12.7,'gorge','plunge',[[1,1]])
export const horsetail=fall(1037,17,line(1037).h-.45,32,9.7,7.2,'veil','fork',[[.32,.24],[1,1]])
export const terraces=fall(2028,-riverWidth(2028)-10,streamY(2028)-1.21,13.8,15.2,18.3,'river','steps',
  [[.23,.17],[.48,.46],[.76,.63],[1,1]])
// At this bend the stream drops over a metre from one end of the
// cascade to the other. Invert the curved bank coordinates once, then
// reuse the same waterline for the lip, boiling foam and airborne spray.
const poolLine=Float32Array.from({length:33},(_,i)=>{
  const f=terraces,d=i-16
  const x=f.x+f.nx*f.reach+f.nz*d,z=f.z+f.nz*f.reach-f.nx*d
  let s=f.s+d
  for(let j=0;j<5;j++){
    const r=line(s)
    s+=bankXZ(r,x-r.x)[1]-z
  }
  return streamY(s)
})
export function terracePool(across){
  const q=clamp(across+16,0,poolLine.length-1.0001),i=q|0
  return mix(poolLine[i],poolLine[i+1],q-i)
}
export const millrace=fall(2082,10.72,line(2082).h+.13,6.67,3.89,1.22,'ford','wheel',[[1,1]])
// The wheel, timber trough, shallow road crossing and final drop share
// one centreline. Positive x is the mill side, negative x the river.
export const raceStation=x=>millrace.s-.71*smooth(0,3.64,x)*(1-smooth(3.64,6.84,x))
  +1.71*smooth(-.32,5.5,-x)+.065*sin(x*2.19)*(1-smooth(3,6.15,abs(x)))
export const raceWidth=x=>.51+.105*cos(x*1.26)+.052*sin(x*2.54)+.28*smooth(3.6,6.8,x)
const sill=line(millrace.s).h
export function raceLevel(x,ds=0){
  const ledge=max(0,-x-3.27)
  // The wheel sits on a stone sill. Below the spillway the film follows
  // the existing camber of the road before falling over the opposite lip.
  return sill+.044+.041*x+.0022*max(0,x)**2-.0185*min(0,x)**2
    +.044*max(0,x-3)-.31*ledge*ledge-.089*ds
}
export function racePoint(x,side=0){
  const z=side*raceWidth(x)
  const [a,b]=bankXZ(line(raceStation(x)+z),x)
  return [a,raceLevel(x,z),b]
}
export const brook=fall(2254,15.45,line(2254).h-.26,3.36,9.1,4.6,'ford','brook',
  [[.34,.32],[.71,.69],[1,1]])
export const falls=[plunge,horsetail,terraces,millrace,brook]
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
  // Rock falls away faster than the water at each lip. The terraces
  // have staggered bedrock seams and a dark wet apron at every landing.
  let wall=0,from=0,base=0
  for(const [into,depth] of f.steps){
    const seam=f===terraces?.017*sin(across*2+base*17)+.008*rough:0
    const t=(cut-from+seam)/(into-from)
    wall+=(depth-base)*smooth(-.09,f===plunge?.48:.76,t)
    from=into;base=depth
  }
  if(f===horsetail){
    // Leave a basalt fin between the two branches of the stream.
    const fin=1-smooth(.09,.33,abs(runnel(f,x,z)/f.width-.035*sin(cut*6)))
    wall-=fin*smooth(.28,.61,cut)*(1-smooth(.62,.95,cut))*.42
  }
  if(f===millrace)wall=smooth(-1.88,-.75,cut) // the flume crosses an open wheel pit
  const face=mix(wall,smooth(-1.28,1.3,cut),edge*(f===plunge?.2:.5))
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
    // Three isolated rock needles on the far bank frame the open span.
    if(u< -24&&s>538&&s<655){
      const peak=(a,b,r,top)=>{
        const q=((s-a)/r)**2+((d-b)/(r*.76))**2+.081*jiggle
        return GORGE_Y-3+(1-smooth(.04,1.51,q))*(top+1.94*jiggle)
      }
      h=max(h,peak(582,53,21,52),peak(614,60,15.5,72),peak(629,47,12,43))
    }
    // Close both ends of the pool underneath the abutments. The far
    // valley floor can continue below water beyond the bridge survey.
    const tip=min(s-SPAN[0],SPAN[1]-s)
    if(u< -8&&tip<15&&tip> -18){
      const ridge=GORGE_Y+4.8+.86*jiggle+1.23*sin(x*.31)-.94*max(0,tip)
      const reach=smooth(-18,-5,tip)*(1-smooth(8,15,tip))*smooth(8,16,d)*(1-smooth(77,98,d))
      h=mix(h,max(h,ridge),reach)
    }
    if(s>=SPAN[0]&&s<=SPAN[1]&&d<4.2)h=min(h,r.h-.19)
  }
  if(byRiver(s)&&u< -r.w){
    const t=smooth(RIVER[0]-16,RIVER[0]+12,s)*(1-smooth(RIVER[1]-12,RIVER[1]+16,s))
    const jitter=sin(x*.6-z*.34)*.63+.39*cos(z*1.37+x*.29)+.15*cos(x*2.2+z*.91)
    const edge=d-r.w,far=d-riverWidth(s)
    const water=streamY(s)
    const shoal=water+max(-2.95+.48*jitter+smooth(-4,1.4,far+jitter)*4.05,barHeight(s,d))
    const bank=shoal+smooth(-1,15,far)*(6.6+1.6*jitter+6*cos(s*.05)+.37*far)+smooth(14,62,far)*7
    h=mix(h,bank,t*smooth(.08,3.8,edge+jitter*.35)*(1-smooth(52,104,far)))
    // Let the first pool emerge gradually from a gravel shelf. Close its
    // upstream end even where a low spot aligns with the first water row.
    const head=s-(RIVER[0]-8)
    if(head<17){
      const shoulder=smooth(-6,1,far)
      const sill=smooth(-11,-1,head)*(1-smooth(1+shoulder*9,8+shoulder*9,head))*smooth(.08,1.9,edge)*(1-smooth(5,12,far))
      h+=max(0,water+.82+.29*jitter-h)*sill
    }
  }
  if(abs(s-millrace.s)<15&&u>r.w){
    const hollow=smooth(r.w+.26,5.5,d)*(1-smooth(12.8,19,d))*(1-smooth(5.1,15,abs(s-millrace.s)))
    h=mix(h,r.h+.18+.11*sin(x-z),hollow)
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
  if(s>2077&&s<2088&&d>r.w&&d<8.24){
    const ds=s-raceStation(u)
    const bed=raceLevel(u,ds)
    const slot=(1-smooth(.61,1.94,abs(ds)/raceWidth(u)))*smooth(0,.39,d-r.w)
    // Incise the stony verge only. The riding surface keeps its grade.
    h=mix(h,min(h,bed-.16),slot*(1-smooth(7.7,8.24,d)))
  }
  return h
}
