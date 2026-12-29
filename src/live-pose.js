import {relaxed} from './balance.js'
import {mix} from './course.js'

const fields=['s','u','y','v','vy','velocity','pitch','roll','fork','steer','spinRate','rearRate',
  'travel','sv','throttle','brake','mud','treadSoil','rpm','shift','rough','air','jump','land','kick',
  'turn','drift','time','filmTime']
const angles=['spin','rearSpin','heading']
const bodyFields=Object.keys(relaxed())
const trajectory=['x','z','age','vx','vz']
const {PI}=Math

// Keep the last two solved poses. Drawing between them costs one physics
// tick of visual latency, independent of display rate. Input, lap timing,
// audio and the drone recording always use the current simulation.
export function livePose(){
  const old={},body={},air={},coast={}
  const oldBody={},oldAir={}
  let out={},source,flight,departure,rollout,progress,age
  function reset(){source=null;out={}}
  function capture(p){
    source=p
    for(const key of fields)old[key]=p[key]
    for(const key of angles)old[key]=p[key]
    for(const key of bodyFields)oldBody[key]=p.body[key]
    flight=p.flight
    departure=p.departure
    const path=flight||departure
    if(path)for(const key of trajectory)oldAir[key]=path[key]
    rollout=p.coast
    progress=rollout?.progress
    age=rollout?.age
  }
  function sample(p,fraction){
    // Respawns and the finish cut have no continuous pair.
    if(source!==p||p.resetTime>0||Math.abs(p.s-old.s)>2||p.coast!==rollout)return p
    const t=Math.max(0,Math.min(1,fraction))
    Object.assign(out,p)
    for(const key of fields){
      if(Number.isFinite(old[key])&&Number.isFinite(p[key]))out[key]=mix(old[key],p[key],t)
    }
    for(const key of angles){
      const delta=p[key]-old[key]
      out[key]=old[key]+t*(delta>PI?delta-2*PI:delta< -PI?delta+2*PI:delta)
    }
    for(const key of bodyFields)body[key]=mix(oldBody[key],p.body[key],t)
    out.body=body
    // The launch position belongs to the end of the last grounded
    // step. Render the approach up to that point, then interpolate
    // between world-space trajectory samples throughout the jump.
    const path=p.flight||p.departure
    if(path && path===(flight||departure)){
      Object.assign(air,path)
      for(const key of trajectory)air[key]=mix(oldAir[key],path[key],t)
      if(p.flight)out.flight=air
      else out.departure=air
    }else if(path && t<1){
      out.flight=out.departure=null
      out.grounded=true
    }
    if(rollout){
      Object.assign(coast,rollout)
      coast.progress=mix(progress,rollout.progress,t)
      coast.age=mix(age,rollout.age,t)
      out.coast=coast
    }
    return out
  }
  return {capture,reset,sample}
}
