// Interface between a course pack and the renderer. Packs contribute
// objects and frame updates only. They never own a camera or a render loop.
import {track,route} from '../tracks.js'
import {line} from '../course.js'
import {valleyWind,windSlope} from '../wind.js'
export function groundLight(s){
  return 1-.69*route.cover(s)
}
export function localWeather(){
  const env=route.weather
  const heights=new Float32Array(192),slopes=new Float32Array(192),range=new Float32Array(192).fill(4000)
  return (p,{x,y,z},time,quality)=>{
    const wet=route.moisture(p.s,p.u/line(p.s).w)
    const wind=valleyWind(time).map(n=>n*env.wind)
    const t=-time*.00114*env.wind
    return {
      track:track.id,forkAngle:p.fork,frontWheelAngle:p.spin,frontWheelSpeed:p.spinRate,
      rearWheelAngle:p.rearSpin,rearWheelSpeed:p.rearRate,
      time,station:p.s,quality,eye:[x,y,z],heading:p.heading,forest:0,
      offset:p.u,speed:p.v,mud:p.mud,airborne:!p.grounded,airTime:p.air,aboveGround:p.jump,offRidge:!!p.departure,
      zenithRGB:env.zenith,horizonRGB:env.horizon,sunVector:env.sun,valleyFogColor:env.haze,
      valleyFogDensity:env.fog,fogScaleHeight:810,puddleGlintTint:env.water,averageTrailWetness:wet.wetness,
      silhouetteRidgeHeights:heights,ridgeSlopes:slopes,ridgeDistances:range,
      skyAltitudeKm:.18+y*.001,localHaze:.00036+.0019*route.cover(p.s),wind,cloudOffset:[t,t*windSlope]
    }
  }
}
