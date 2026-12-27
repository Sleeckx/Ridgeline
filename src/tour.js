import {mix,clamp,smooth} from './course.js'
import {anchor} from './structures.js'
import {cascades,LAKE_Y} from './basin.js'
import {falls,impact,streamY} from './wildwater.js'
import {flyby} from './flight-path.js'
import {gondola} from './ropeway.js'
import {reset} from './physics.js'

// Each shot is a travelling camera in the race scene. The start of a
// practice ride is upstream so there is time to accelerate into the view.
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
const fallAt=(fall,h)=>lerp(impact(fall),[fall.x,fall.y,fall.z],h)
const glide=(s,u,height,ahead,target,aim,fov)=>({
  s,eye:anchor(s,u,height),at:anchor(s+ahead,target,aim),fov
})
export const vistas=[
  {name:'Skyline Ridge',entry:0,metres:0,duration:7,shot:t=>
    glide(1+18*t,-1.7+t,2.1+3.8*t,54,-9.6,13.2,78)},
  {name:'Cable Crossing',entry:441,metres:520,duration:6.5,shot:t=>
    glide(495+46*t,-1.7+t*2.7,1.3+2*t,66,.5,6.65,76)},
  {name:'Rescue Flight',entry:486,metres:563,duration:7,shot:(t,time)=>{
    const s=540+33.6*t,h=flyby(s,time)
    const eye=anchor(s,-1.62+1.93*t,2.3+1.31*t)
    const at=lerp(anchor(s+32,0,3.8),[h.x,h.y,h.z],.52+.37*t)
    return {s,eye,at,fov:66+4*t}
  }},
  {name:'Eagle Gorge',entry:502,metres:623,duration:8,shot:t=>({
    s:563+28*t,eye:lerp([-105,-102,-516],[-93,-97,-550],t),
    at:lerp([-61,-79,-569],[-43,-79,-584],t),fov:69+10*t
  })},
  {name:'Horsetail Bend',entry:973,metres:1037,duration:7,shot:t=>{
    const s=1009+16*t
    return {s,eye:anchor(s,-1.48,1.23+1.24*t),at:fallAt(falls[3],.24+.085*t),fov:74+7*t}
  }},
  {name:'Glacier Falls',entry:1237,metres:1305,duration:7.5,shot:t=>{
    const s=1274+22*t
    return {s,eye:anchor(s,-1.7,.74+t*1.67),at:fallAt(cascades[0],.28+.07*t),fov:68+12*t}
  }},
  {name:'Mirror Lake',entry:1283,metres:1338,duration:8.5,shot:t=>({
    s:1336+15*t,eye:lerp([-22,LAKE_Y+8.9,-1192],[-46,LAKE_Y+1.38,-1221],t),
    at:fallAt(cascades[1],.26),fov:56+3*t
  })},
  {name:'Echo Gallery',entry:1565,metres:1639,duration:8,shot:t=>
    glide(1610+57*t,1.03-1.6*t,1.4+.28*t,24,-.1,3.51,78)},
  {name:'Larch Valley',entry:1820,metres:1902,duration:7.5,shot:t=>{
    const s=1866+30*t
    return {s,eye:anchor(s,-2.62,3.9-2.37*t),
      at:lerp(anchor(s+27,0,4.4),fallAt(falls[4],.37),.64+.32*t),fov:73+5*t}
  }},
  {name:'Aerial Tramway',entry:1890,metres:1960,duration:8,shot:(t,time)=>{
    const s=1926+19*t
    const [x,,z]=anchor(s,-10.51,0)
    const target=gondola(time,-1,s,true).position
    target[1]-=4.4
    return {s,eye:[x,streamY(s)+1.2+5.1*t,z],at:lerp(anchor(1960,-1,9.12),target,.58+.28*t),fov:65}
  }},
  {name:'Glacial Run',entry:1951,metres:2013,duration:8,shot:t=>{
    const s=2046-19*t
    const [x,,z]=anchor(s,-6.8,0)
    return {s,eye:[x,streamY(s)+12.6-6.5*t,z],at:fallAt(falls[5],.38+.09*t),fov:82+7*t}
  }},
  {name:'Amber Rapids',entry:2124,metres:2188,duration:7,shot:t=>{
    const s=2158+14.5*t
    return {s,eye:anchor(s,1.3,4.27-2.2*t),at:fallAt(falls[7],.38),fov:74+5*t}
  }}
]

export function tourPose(index,progress,clock,yaw=0,pitch=0,zoom=1){
  const scene=vistas[index],p=reset()
  const t=mix(clamp(progress),smooth(0,1,progress),.39)
  const {s,eye,at,fov}=scene.shot(t,clock)
  const [dx,dy,dz]=at.map((v,i)=>v-eye[i])
  p.s=s;p.y=eye[1];p.time=clock
  p.heading=Math.atan2(dx,-dz)+yaw
  p.pitch=clamp(Math.atan2(dy,Math.hypot(dx,dz))+pitch,-1.37,1.37)
  p.tour={index,eye,fov:2*Math.atan(Math.tan(fov*Math.PI/360)/zoom)*180/Math.PI}
  p.grounded=false
  return p
}
