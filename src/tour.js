import {mix,clamp,smooth} from './course.js'
import {track} from './tracks.js'
import {anchor} from './structures.js'
import {glacier,landing,LAKE_Y} from './basin.js'
import {horsetail,millrace,brook,terraces,impact,streamY} from './wildwater.js'
import {flyby} from './flight-path.js'
import {gondola} from './ropeway.js'
import {reset} from './physics.js'
import {millracePoint} from './runtime/index.js'

// Each shot is a travelling camera in the race scene. The start of a
// practice ride is upstream so there is time to accelerate into the view.
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
const fallAt=(fall,h)=>lerp(impact(fall),[fall.x,fall.y,fall.z],h)
const glide=(s,u,height,ahead,target,aim,fov)=>({
  s,eye:anchor(s,u,height),at:anchor(s+ahead,target,aim),fov
})
export const vistas=track.vistas?.map(([name,entry,metres,duration,a,b,target,fov])=>({
  name,entry,metres,duration,shot(t){
    const eye=lerp(a,b,t)
    return {s:eye[0],eye:anchor(...eye),at:anchor(...target),fov}
  }
}))||[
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
    s:563+28*t,eye:lerp([-87,-104,-517],[-79,-96,-550],t),
    at:lerp([-61,-79,-569],[-43,-79,-584],t),fov:69+10*t
  })},
  {name:'Horsetail Bend',entry:973,metres:1037,duration:7,shot:t=>{
    const s=989+24*t
    return {s,eye:anchor(s,-1.48,1.23+1.24*t),at:fallAt(horsetail,.27+.13*t),fov:74+7*t}
  }},
  {name:'Glacier Falls',entry:1237,metres:1305,duration:7.5,shot:t=>{
    const s=1274+22*t
    return {s,eye:anchor(s,-1.7,.74+t*1.67),at:fallAt(glacier,.28+.07*t),fov:68+12*t}
  }},
  {name:'Mirror Lake',entry:1283,metres:1338,duration:8.5,shot:t=>({
    s:1336+15*t,eye:lerp(landing(29,6.54,34),landing(5,1.08,24),t),
    at:landing(-1.31+2.48*t,2.4,2.11),fov:50+8*t
  })},
  {name:'Echo Gallery',entry:1565,metres:1639,duration:8,shot:t=>
    glide(1610+57*t,1.03-1.6*t,1.4+.28*t,24,-.1,3.51,78)},
  {name:'Larch Valley',entry:1820,metres:1902,duration:7.5,shot:t=>{
    const s=1854+23*t
    const [x,,z]=anchor(s,-8.6,0)
    return {s,eye:[x,streamY(s)+13.8-8.6*t,z],
      at:anchor(s+33.6,-19.2,1.8-1.42*t),fov:66+4*t}
  }},
  {name:'Aerial Tramway',entry:1890,metres:1960,duration:8,shot:(t,time)=>{
    const s=1926+19*t
    const [x,,z]=anchor(s,-10.51,0)
    const target=gondola(time,-1,s,true).position
    target[1]-=4.4
    return {s,eye:[x,streamY(s)+1.2+5.1*t,z],at:lerp(anchor(1960,-1,9.12),target,.58+.28*t),fov:65}
  }},
  {name:'Glacial Run',entry:1951,metres:terraces.s,duration:8,shot:t=>{
    const s=1983+22*t
    return {s,eye:anchor(s,-1.34,6.4-5.01*t),at:fallAt(terraces,.38+.1*t),fov:69+18*t}
  }},
  {name:'Millrace Bend',entry:2021,metres:2082,duration:10.5,shot:t=>{
    const pan=smooth(.56,.96,t),s=2059+13*t+7.51*pan
    const eye=anchor(s,-1.46+1.6*t-13.15*pan,1.54+1.6*t+.34*pan)
    const at=lerp(anchor(millrace.s,9.23,3.54),millracePoint(-1.94),smooth(.595,.98,t))
    return {s,eye,at,fov:58+22*t+1.6*pan}
  }},
  {name:'Amber Rapids',entry:2124,metres:2188,duration:7,shot:t=>{
    const s=2175+14*t
    const [x,,z]=anchor(s,-7.3,0)
    return {s,eye:[x,streamY(s)+7.31-5.87*t,z],at:anchor(s+23,-12.56,-.44),fov:78-8*t}
  }},
  {name:'Stone Arch',entry:2186,metres:2254,duration:7,shot:t=>{
    const s=2223+21*t
    return {s,eye:anchor(s,-1.4+t*1.6,1.35+1.71*t),at:anchor(brook.s,1.93,5.1),fov:68+14*t}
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
