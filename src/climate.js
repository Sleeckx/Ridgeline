import {valleyWind,windSlope} from './wind.js'
import {SUN,ramp,mix,clamp01,createHorizon} from './alps.js'
import {line} from './course.js'
const {cos,sin,abs,max,min,sqrt,exp,PI}=Math
export const RAYLEIGH=[.005802,.013558,.0331],OZONE=[.00065,.001881,.000085]
export const MIE=.0042, MIE_EXT=.00467, EARTH=6360, ATMOSPHERE=100, SOLAR=17
export const LUT_SIZES={transmittance:[256,64],multiScatter:[32,32],skyView:[192,108]}
export const WATER_F0=.02,WATER_IOR=(1+sqrt(WATER_F0))/(1-sqrt(WATER_F0))
export const FOG_COLOR=[.135,.24,.397],FOG_DENSITY=.000085,FOG_SCALE_HEIGHT=1140
export const WATER_TINT=[.86,.94,1]
import {waterNear} from './water.js'
// Scalar counterpart of the GPU integration for the portable renderer. Distances
// inside the atmosphere are kilometres. Scene coordinates stay in metres.
function opticalHeight(h){
  const r=exp(-max(0,h)/8),m=exp(-max(0,h)/1.2),o=max(0,1-abs(h-25)/15)
  return [r,m,o]
}
const extinction=(i,[r,m,o])=>RAYLEIGH[i]*r+MIE_EXT*m+OZONE[i]*o
function top(h,mu){
  const r=EARTH+h,b=r*mu
  return sqrt(max(0,b*b+(EARTH+ATMOSPHERE)**2-r*r))-b
}
function altitude(h,mu,d){return sqrt((EARTH+h)**2+2*(EARTH+h)*mu*d+d*d)-EARTH}
function transmittance(h,mu){
  const optical=[0,0,0],L=top(h,mu)
  for(let i=0;i<28;i++){
    const t=(i+.5)/28,k=opticalHeight(altitude(h,mu,L*t*t)),dt=2*L*t/28
    for(let j=0;j<3;j++)optical[j]+=extinction(j,k)*dt
  }
  return optical.map(v=>exp(-v))
}
export function integrateSky(mu,sunAngle,h=1.92){
  const L=top(h,mu),out=[0,0,0],tr=[1,1,1]
  const ray=.0596831*(1+sunAngle*sunAngle),g=.813,mie=(1-g*g)*.0795775/(1+g*g-2*g*sunAngle)**1.5
  for(let i=0;i<20;i++){
    const f=(i+.5)/20,d=L*f*f,ds=2*L*f/20,alt=altitude(h,mu,d)
    const den=opticalHeight(alt),towardSun=transmittance(alt,((EARTH+h)*SUN[1]+d*sunAngle)/(EARTH+alt))
    for(let j=0;j<3;j++){
      const optical=extinction(j,den),step=exp(-optical*ds)
      const scatter=(den[0]*RAYLEIGH[j]*ray+den[1]*MIE*mie)*towardSun[j]
      out[j]+=tr[j]*scatter*SOLAR*(1-step)/max(.0000001,optical)
      tr[j]*=step
    }
  }
  return out.map((v,j)=>v*[.81,.94,1.08][j]+[.008,.014,.025][j])
}
const zenith=integrateSky(1,SUN[1]),horizon=integrateSky(.018,.58)
// All colour fields are linear sRGB. Azimuth zero on the 192-bin skyline faces -Z.
// This is the single per-frame interchange. It has no class or GPU object references.
export function snapshotFactory(field){
  const horizonAt=createHorizon(field)
  let water=null,last=-50
  return (p,position,time,quality)=>{
    const {x,y,z}=position,profile=horizonAt(x,y,z),forest=line(p.s).f
    if(abs(p.s-last)>.4||!water){water=waterNear(p.s);last=p.s}
    const h=(y+160)/1320,d=FOG_DENSITY*(1+.08*forest)
    const cloudTime=-time*.00114
    return {
      forkAngle:p.fork,frontWheelAngle:p.spin,frontWheelSpeed:p.spinRate,
      rearWheelAngle:p.rearSpin,rearWheelSpeed:p.rearRate,
      time,station:p.s,quality,eye:[x,y,z],heading:p.heading,forest,
      offset:p.u,speed:p.v,mud:p.mud,airborne:!p.grounded,airTime:p.air,aboveGround:p.jump,offRidge:!!p.departure,
      zenithRGB:zenith,horizonRGB:horizon,sunVector:SUN,
      valleyFogColor:FOG_COLOR,valleyFogDensity:d,fogScaleHeight:FOG_SCALE_HEIGHT,
      puddleGlintTint:WATER_TINT,...water,
      silhouetteRidgeHeights:profile.heights,ridgeSlopes:profile.elevation,ridgeDistances:profile.range,
      skyAltitudeKm:1.92+y*.001,localHaze:.00039+.00184*forest,
      wind:valleyWind(time),cloudOffset:[cloudTime,windSlope*cloudTime]
    }
  }
}
