import {surveyDrainage} from '../drainage.js'

// Survey in metres above mean sea level. The long straight through the
// hull and the sea wall are tangent to the two landing ramps.
const {sin,cos,abs,exp,min,max}=Math
const blend=(a,b,t)=>a+(b-a)*t
function ease(a,b,x){
  const u=min(1,max(0,(x-a)/(b-a)))
  return u*u*(3-2*u)
}
const span=(s,a,b,c,d)=>ease(a,b,s)*(1-ease(c,d,s))
const turns=[
 [-55,0],[12,0],[77,-.36],[144,.42],[212,.42],[288,-.6],[352,.33],
 [412,-.08],[510,-.73],[595,.34],[670,-.22],[733,.51],[785,-.18],[847,-.43],
 [900,0],[1070,0],[1130,.51],[1192,-.18],[1260,-.55],[1332,.26],[1386,.04],
 [1440,-.22],[1506,.27],[1572,0],[1885,0],[1953,.66],[2014,-.23],[2078,-.52],
 [2153,.49],[2204,.49],[2280,-.51],[2346,0],[2600,0]
]
const jumps=[[159,1.44,12],[258,.78,15],[351,.56,14],[534,1.25,12],[742,.57,15],
 [956,2.38,13],[1110,.45,13],[1247,1.45,12],[1540,.52,14],[1960,.52,14],[2166,1.02,12],[2359,1.21,11]]
function shape(s){
  const swells=2.3*sin(s*.035)+.74*sin(.074*s)+.29*sin(.123*s)+.17*cos(.21*s)
  let height=swells*((1-ease(554,725,s))+.52*span(s,1895,2030,2240,2350))
  for(const [x,a,l] of jumps){
    const t=(s-x)/l
    if(abs(t)<=1)height+=a*.5*(1+cos(Math.PI*t))
  }
  return height
}
function elevation(s){
  return 98-18*ease(20,390,s)-78.5*ease(340,735,s)+shape(s)+
    (.15*sin(.05*s)+.067*cos(.11*s))*span(s,735,777,1500,1560)+
    2.48*span(s,1160,1290,1470,1576)-.78*ease(1510,1580,s)+38.28*ease(1880,2350,s)
}
function road(r,u){
  const t=u/r.w
  const hard=span(r.s,1570,1580,1880,1890)
  // Shallow oblique settlement crosses the deck joints. Finer scouring
  // varies the rim of each depression independently of the slab texture.
  const s=r.s
  let sink=0,dirt=0
  if(hard){
    const slump=earthNoise(s*.22-u*.14+29,u*.53+s*.057+17)
    const scour=earthNoise(s*.65+u*.44,u*1.35-s*.18)
    sink=max(0,.071*(slump-.39)+.021*(scour-.5))
  }
  if(hard<1){
    const wander=.029*sin(s*.34)+.018*sin(s*.8+t)
    const rut=exp(-((abs(t+wander)-.44)**2)*71)
    const wear=earthNoise(s*.39-u*.22+19,u*.68+s*.12)-.5
    const gravel=earthNoise(u*1.29-s*.25,s*.97+u*.22)-.5
    dirt=-.035*t*t-.051*rut+.054*wear+.031*gravel
  }
  return r.h+r.bank*u-.024*t*t-hard*sink+(1-hard)*dirt
}
function shoulder(r,u,edge){
  const d=abs(u)-r.w,s=r.s
  const rough=(.36*sin(.61*u+.18*s)+.23*sin(.46*s-.85*u)+.14*cos(.78*s+u*2.4)+.09*sin(2.17*s-u*.83))*ease(.14,3,d)
  const shelf=span(s,675,756,1150,1230)
  const wall=span(s,1562,1580,1880,1899)
  const cliff=ease(2280,2350,s)
  const cut=ease(0,3,d)
  let h
  if(u<0){
    const lip=blend(3.2+1.3*sin(s*.04),20.9,cliff)
    h=edge+rough+.07*d*cut-max(0,d-lip)*(1.36+.3*cos(.071*s)+cliff*1.4)*ease(lip,lip+4,d)
    h=blend(h,edge-.092*d*cut+rough*.19,shelf)
  }else{
    const rise=(.26+.2*cos(s*.027)+.55*span(s,400,620,670,700)+.55*span(s,1150,1260,1490,1550))
    h=edge+rough*(1+min(1,d/12))+rise*d*cut+.18*ease(0,1,d)
    h=blend(h,edge+.041*d*cut+rough*.42+max(0,d-35)*.54,shelf)
  }
  return blend(h,edge-3.1*ease(.24,1.05,d)-.08*d,wall)
}
const labels=[[0,'Steam Fields'],[286,'The Highlands'],[410,'The Descent'],[714,'Shipwreck Coast'],
  [927,'The Breach'],[1030,'Black Sands'],[1182,'Organ Pipes'],[1300,'The Cathedral'],
  [1560,'The Causeway'],[1880,'Storm Head'],[2190,'The Lighthouse']]
export const survey={
  length:2400,span:[1580,1880],gallery:[1310,1518],gates:[0,800,1590,2400],
  sectors:['The Highlands','Shipwreck Coast','The Lighthouse'],
  place:s=>labels.findLast(([at])=>s>=at)?.[1]||labels[0][1],
  turns,jumps,shape,elevation,road,shoulder,
  width:(s,k)=>blend(3.53+.22*sin(s*.034)+abs(k)*15+.47*span(s,700,780,1140,1200)+ease(2460,2510,s)*1.6,3.54,span(s,1550,1580,1880,1910)),
  forest:()=>0,openEdge:r=>r.s<665||r.s>1930&&r.s<2300
}

// A stationary field describes the sediment. The tyres and mesh sample
// it in metres along the trail and normalized half-widths.
function sediment(i,j){
  let n=Math.imul(i,0x297a2d39)^Math.imul(j,0x4973f715)
  n=Math.imul(n^(n>>>16),0x45d9f3b)
  return ((n^(n>>>16))>>>0)/4294967296
}

function earthNoise(x,y){
  const i=Math.floor(x),j=Math.floor(y)
  const u=x-i,v=y-j
  const left=blend(sediment(i,j),sediment(i+1,j),u*u*(3-2*u))
  const right=blend(sediment(i,j+1),sediment(i+1,j+1),u*u*(3-2*u))
  return blend(left,right,v*v*(3-2*v))
}

// Effective rainfall after infiltration. The exposed concrete also catches
// Atlantic spray from the seaward (-t) side. Roofs intercept the rain.
function supply({s},t){
  const rain=(.003+.013*span(s,675,760,1900,2010))*earthNoise(s*.014,3+.45*t)
  const spray=span(s,1576,1584,1876,1884)*(.013-.01*t)*earthNoise(s*.081+9,t+18)
  return (rain+spray)*(1-ease(.06,.52,survey.cover(s)))
}

let field
export function standingWater(){
  return field??=surveyDrainage(survey,supply)
}

export function moisture(s,t){
  const sand=span(s,655,745,1160,1300)
  const crossing=span(s,1577,1584,1876,1883)
  const wet=span(s,675,760,1900,2010)
  const puddle=standingWater().sample(s,t)
  const subsoil=.11+.43*wet+.25*sand+.16*cos(.056*s)**2
  // Leave the causeway clean even where waves flood the concrete.
  const earth=(1-span(s,1569,1580,1880,1891))*(1-ease(.69,.955,abs(t)))
  const wander=.029*sin(s*.34)+.018*sin(s*.8+t)
  const d=abs(abs(t+wander)-.44)
  const rut=1-ease(.032,.163,d)
  const seep=earthNoise(s*.047+71,t*1.78+21)
  const churn=earthNoise(s*.169-3,t*4.9+1.23*seep)
  const grit=earthNoise(s*.58,t*9.7)
  const patch=ease(.257,.743,.56*seep+.29*churn+.15*grit)
  const clay=earth*min(.98,.14+.58*patch+.137*rut+.092*wet+.096*sand+.185*puddle)
  const damp=min(.98,subsoil+.36*clay)
  return {damp,clay,rut,pool:puddle,puddle,wetness:min(1,damp+.54*puddle),grip:1-.087*sand-.105*crossing-.035*puddle}
}
const az=-.71,alt=.218
survey.weather={
  sun:[sin(az)*cos(alt),sin(alt),-cos(az)*cos(alt)],sunColor:0xffbd80,
  sky:{horizon:[.9,.76,.54],zenith:[.225,.395,.52],rim:[.57,.246,.05]},
  marine:.00215,sunIntensity:6.7,ambientIntensity:.783,environmentIntensity:.58,
  haze:[.226,.306,.371],fog:.00104,sea:0,wind:1.55,
  soil:[.137,.076,.044],water:[.16,.41,.42],zenith:[.113,.216,.318],horizon:[.858,.575,.361]
}
survey.moisture=moisture
survey.standingWater=standingWater
survey.surf=p=>[
  (.115+.46*span(p.s,325,729,1910,2290))*(.81+.16*sin(.77*p.time)+.09*sin(1.17*p.time)),
  -.62*cos(p.heading),.66+.055*cos(p.time*.61)
]
survey.cover=s=>Math.max(span(s,950,967,981,997),span(s,1313,1329,1498,1518))
