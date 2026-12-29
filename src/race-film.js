import {clamp,mix,smooth} from './course.js'
import {relaxed} from './balance.js'
import {dronePath} from './drone-path.js'

// Capture the actual race at the physics clock. A slow display, a different
// camera or a missed render never costs us a jump or changes the line taken.
// Fixed-size pages avoid a growing array of JS objects and long GC stalls.
const fields=['s','u','y','v','vy','velocity','heading','pitch','roll','fork','steer','spin','rearSpin',
  'spinRate','rearRate','travel','sv','throttle','brake','mud','treadSoil','rpm','shift','gear','rough',
  'air','jump','land','kick','turn','drift','time','filmTime','section','grounded','manual']
const body=Object.keys(relaxed()),flight=['x','z','age','station','vx','vz','startY']
const stride=2+fields.length+body.length+1+flight.length+8
const pageSize=512
const {abs,PI}=Math
function angular(a,b,t){
  const delta=b-a
  return a+t*(delta>PI?delta-2*PI:delta< -PI?delta+2*PI:delta)
}

// Ease into slow motion for airtime, the bridge orbit, lake reveal and
// finish. The bike, wheels, shadows and moving scenery share a single clock.
function rate(p){
  const pass=(s,r)=>1-smooth(.2*r,r,abs(p.s-s))
  const drama=Math.max(.56*pass(582,47),.39*pass(1293,65),.37*pass(1874,43),
    .44*pass(2217,32),.59*pass(2398,19),.68*smooth(.08,1.18,p.jump))
  return 1-drama*smooth(6,23,p.v)
}
export function raceFilm(){
  const pages=[],cuts=[]
  let length=0,duration=0,previousRate=1,previousS,hold=0,cut=false
  function frame(n){
    const j=n%pageSize*stride
    return pages[Math.floor(n/pageSize)].subarray(j,j+stride)
  }
  function record(p,dt){
    const lens=dronePath(p)
    // Never interpolate across a respawn, a missed escarpment, or a gap
    // in camera coverage. Remove long periods waiting at a standstill.
    if(!lens){cut=true;return}
    hold=p.v<.12?hold+dt:0
    if(hold>.6)return
    const speed=rate(p)
    if(length){
      if(cut||abs(p.s-previousS)>2){
        cuts.push(duration)
        duration+=.001
      }else duration+=dt*2/(speed+previousRate)
    }
    previousRate=speed
    previousS=p.s
    cut=false
    if(length%pageSize===0)pages.push(new Float32Array(pageSize*stride))
    const data=frame(length++)
    let i=0
    data[i++]=duration;data[i++]=speed
    for(const key of fields)data[i++]=p[key]??0
    for(const key of body)data[i++]=p.body[key]
    data[i++]=Number(!!p.flight)
    for(const key of flight)data[i++]=p.flight?.[key]??0
    data.set(lens.eye,i);data.set(lens.target,i+3)
    data[i+6]=lens.bank;data[i+7]=lens.fov
  }
  function read(time,out={}){
    if(!length)return null
    let l=0,r=length
    while(l+1<r){
      const m=(l+r)>>>1
      if(frame(m)[0]<=time)l=m
      else r=m
    }
    const a=frame(l),b=frame(Math.min(length-1,l+1))
    const span=b[0]-a[0]
    const t=span<.002?0:clamp((time-a[0])/span)
    const near=t<.5?a:b
    const number=i=>mix(a[i],b[i],t)
    let i=2
    for(const key of fields){
      out[key]=key==='spin'||key==='rearSpin'||key==='heading'?angular(a[i],b[i],t):number(i)
      i++
    }
    out.grounded=out.grounded>=.5
    out.manual=out.manual>=.5
    out.gear=Math.round(out.gear)
    out.section=Math.round(out.section)
    out.body??={}
    for(const key of body)out.body[key]=number(i++)
    const inAir=near[i],same=a[i]===b[i]
    out.flight=inAir?(out.flight||{}):null
    i++
    for(const key of flight){
      if(inAir)out.flight[key]=same?number(i):near[i]
      i++
    }
    const lens=out.replay??={eye:[],target:[]}
    for(let k=0;k<3;k++){
      lens.eye[k]=number(i+k)
      lens.target[k]=number(i+k+3)
    }
    lens.bank=number(i+6);lens.fov=number(i+7)
    out.chase=true
    out.resetTime=0
    out.rate=number(1)
    out.viewYaw=Math.atan2(lens.target[0]-lens.eye[0],lens.eye[2]-lens.target[2])-out.heading
    return out
  }
  function opacity(time){
    let value=smooth(0,.39,time)*smooth(0,.63,duration-time)
    for(const cut of cuts)value=Math.min(value,smooth(0,.15,abs(time-cut)))
    return value
  }
  return {record,read,opacity,get duration(){return duration},get length(){return length}}
}
