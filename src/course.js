import {route} from './tracks.js'
export const LENGTH=route?.length??2400
export const LOOKOUT_END=LENGTH+160
// Station is in metres along the riding line. The bridge has a straight
// tangent between two rock abutments and a gentle catenary in elevation.
export const SPAN=route?.span||[520,648],GALLERY=route?.gallery||[1608,1752],RIVER=[1810,2296]
export const onSpan=s=>s>=SPAN[0]&&s<=SPAN[1]
export const underRoof=s=>s>=GALLERY[0]&&s<=GALLERY[1]
export const GATES=route?.gates||[0,800,1590,LENGTH]
export const NAMES=route?.sectors||['Skyline Ridge','The Switchbacks','Pine Hollow']
export function placeName(s,section){
  if(route)return route.place(s)
  if(s<225)return NAMES[0]
  if(s<470)return 'Upper Timber'
  if(s<662)return 'Eagle Gorge'
  if(s>=732&&s<800)return 'Fir Bend'
  if(s>=979&&s<1086)return 'Horsetail Bend'
  if(s>=1210&&s<1317)return 'Glacier Falls'
  if(s>=1317&&s<1406)return 'Mirror Lake'
  if(s>=1589&&s<1757)return 'Echo Gallery'
  if(s>=1810&&s<1918)return 'Larch Valley'
  if(s>=1918&&s<1978)return 'Aerial Tramway'
  if(s>=1978&&s<2054)return 'Glacial Run'
  if(s>=2054&&s<2144)return 'Millrace Bend'
  if(s>=2144&&s<2221)return 'Amber Rapids'
  if(s>=2221&&s<2302)return 'Stone Arch'
  return NAMES[section]
}
export const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const damp=(a,b,k,t)=>mix(a,b,1-Math.exp(-k*t))
export function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const {sin,cos,abs,exp}=Math
// Distances in metres along the trail. Alternating sweeps open up different views of the cirque.
const keys=route?.turns||[
 [-50,0],[4,0],[42,.42],[99,-.35],[170,.14],[228,-.72],[298,.21],[364,.34],[424,-.73],
 [496,-.112],[516,-.112],[652,-.112],[717,.46],[770,-.18],[832,-.34],[877,.78423],
 [938,-.90752],[1002,.88],[1080,.42],[1148,-.52],[1215,.16],[1263,.78],[1340,-.8],
 [1406,-.18],[1455,-.51],[1530,.31],[1610,-.08],[1673,.73],[1741,-.35],[1793,.04],
 [1845,-.54],[1909,.52],[1986,-.81],[2047,.37],[2109,.031],[2144,.71],[2199,-.15],
 [2242,-.63],[2315,.04],[2340,0],[2406,0],[2460,-.175],[2520,.028],[2650,.028]]
// Place the short takeoffs ahead of runouts, not steep drops turning away
// from a rider in mid-air. The broad second roller at Horsetail is a landing.
export const jumps=route?.jumps||[[216,1.15,9],[416,.94,8],[474,1.5,10],[1051,.52,7],[1068,1.33,15],
  [1427,2.3,10],[1445,1.08,8],[1572,1.15,9],[1780,.38,12],[1933,.34,14],
  [2121,1.25,9],[2280,1.8,11],[2318,.89,9]]
function heading(s){
  const k=keys.findIndex(x=>x[0]>s)
  const [a,u]=keys[k-1], [b,v]=keys[k]
  return mix(u,v,(1-cos(Math.PI*(s-a)/(b-a)))/2)
}
export function shape(s){
  if(route)return route.shape(s)
  let h=2.8*sin(.019*s)+1.55*sin(.043*s)-1.2*sin(.08*s)+.29*cos(.115*s)+.14*sin(.18*s)
  for(const [x,a,l] of jumps){
    const t=(s-x)/l
    if(abs(t)<=1)h+=a*.67*(.5+.5*cos(Math.PI*t))
  }
  return h
}
const base=shape(0),descent=(320+shape(LENGTH)-base)/LENGTH
// Beyond the timing beam the access road curves out onto a high, flat bench.
// Preserve the complete race profile, including the derivative at the line.
export function elevation(s){
  if(route)return route.elevation(s)
  const t=s-LENGTH
  let road=shape(s)-base-s*descent
  if(s>476&&s<700){
    const t=(s-SPAN[0])/(SPAN[1]-SPAN[0])
    // Continue the deck tangent down a 52 m runout. The old short dip
    // fed a steep lip at the apex, launching the bike across the bend.
    const deck=-73.9-12.5*t-4.9*t*(1-t)
    road=mix(road,deck,smooth(476,520,s)*(1-smooth(SPAN[1],700,s)))
  }
  if(t<=0)return road
  const ledge=-320-6.49*(1-exp(-t/28))+.21*sin(t*.097)
  return mix(road,ledge,smooth(.5,46,t))-smooth(138,170,t)*47
}
// Keep the surveyed trail profile independent from the new woodland. Moving
// the tree line must never change rut depths, the shoulder or lap distances.
const profile=s=>smooth(1435,1640,s)*(1-.83*smooth(2310,2370,s))
export function forest(s){
  if(route)return route.forest(s)
  const spur=smooth(587,647,s)*(1-smooth(695,749,s))
  const tarn=smooth(1210,1255,s)*(1-smooth(1385,1435,s))
  const density=.949+.047*cos(s*.018)-.053*sin(s*.041)
  return smooth(169,257,s)*(1-.92*spur)*(1-.49*tarn)*mix(Math.min(density,1),1,smooth(1450,1565,s))*(1-.83*smooth(2310,2370,s))
}
export const openRidge=r=>route?route.openEdge(r):!onSpan(r.s)&&r.f<.65&&(r.s<1170||r.s>1530)
export const sector=s=>s<GATES[1]?0:s<GATES[2]?1:2
const STEP=.5,OFFSET=35
const rows=[]
{
  let x=0,z=OFFSET
  for(let s=-OFFSET;s<=LOOKOUT_END+15;s+=STEP){
    const a=heading(s),c=cos(a),n=sin(a),h=elevation(s)
    const k=(heading(s+3)-heading(s-3))/6
    const gr=(elevation(s+.25)-elevation(s-.25))*2
    const width=3.36+.2*sin(s*.035)+.26*cos(s*.011)-.25*profile(s)+Math.abs(k)*12+smooth(64,106,s-LENGTH)*3.1
    const w=route?route.width(s,k):mix(width,3.54,smooth(500,520,s)*(1-smooth(648,662,s)))
    if(s>-OFFSET){
      let step=STEP*Math.sqrt(1-clamp(gr*gr,0,.7)),b=(a+rows.at(-1).a)*.5
      x+=step*sin(b);z-=step*cos(b)
    }
    rows.push({s,x,z,h,a,c,n,k,gr,w,bank:clamp(-k*5,-.195,.195),f:forest(s)})
  }
  // Earthworks change horizontal length. Ease each graded stretch back
  // onto its surveyed control point (entry, exit, world X and Z) so the
  // banks, flow charts and structures downstream keep their registration.
  const controls=[
    [406,426,-23.087022124285053,-396.55050108664784],
    [SPAN[1],700,-63.44708054396239,-657.5825342504528],
    [1040,1084,-10.869932554696382,-987.408431030248],
    [1436,1456,-54.280669089020336,-1317.3227681758863],
    [1767,1794,-29.017336690513673,-1633.6825554211136],
    [1918,1948,-31.57529474261637,-1775.3608223595313],
    [2308,2360,-61.0105141832703,-2150.2052068529383]
  ]
  for(const [a,b,x,z] of route?[]:controls){
    const tie=rows[(b+OFFSET)/STEP]
    const dx=x-tie.x,dz=z-tie.z
    for(let i=(a+OFFSET)/STEP+1;i<rows.length;i++){
      const r=rows[i],weight=smooth(a,b,r.s)
      r.x+=dx*weight;r.z+=dz*weight
    }
  }
}
export function line(s){
  const i=clamp((s+OFFSET)/STEP,0,rows.length-1.001),a=rows[Math.floor(i)],b=rows[Math.floor(i)+1],t=i%1
  if(!t)return a
  return {s,x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),h:mix(a.h,b.h,t),a:mix(a.a,b.a,t),
    c:mix(a.c,b.c,t),n:mix(a.n,b.n,t),k:mix(a.k,b.k,t),gr:mix(a.gr,b.gr,t),w:mix(a.w,b.w,t),bank:mix(a.bank,b.bank,t),f:mix(a.f,b.f,t)}
}
export function roadHeight(r,u){
  if(route)return route.road(r,u)
  const t=u/r.w
  const deck=smooth(517,520,r.s)*(1-smooth(648,651,r.s))
  if(deck===1)return r.h-.033*t*t
  const channel=exp(-((abs(t)-.44)**2)*74)
  return r.h+mix(r.bank*u-.064*t*t-.058*channel+.016*sin(r.s*1.63+u*.88)+.011*cos(r.s*2.9+u*1.2),-.033*t*t,deck)
}
export function verge(r,u){
  const d=abs(u)-r.w
  if(d<=0)return roadHeight(r,u)
  const right=u>0,s=r.s
  const edge=roadHeight(r,Math.sign(u)*r.w)
  if(route)return route.shoulder(r,u,edge)
  const slope=mix(mix(right?.71+.37*cos(s*.034):-.79+.34*sin(s*.037),.17+.18*cos(s*.06+u*.34),profile(s)),-.25-.46*smooth(0,22,d),smooth(38,106,s-LENGTH))
  const rough=.44*sin(u*1.24+s*.36)+.24*sin(s*.73-u*.8)+.22*cos(s*.15+u*3)+.09*sin(2.17*s-u*.83)
  return edge + d*slope*smooth(0,4,d) + rough*smooth(.25,4,d) + (right?.5:.23)*smooth(0,1.15,d)
}
export function pos(r,u,h=verge(r,u)){return [r.x+u*r.c,h,r.z+u*r.n]}
