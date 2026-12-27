import {GALLERY,SPAN,smooth,clamp,line} from './course.js'
import {bay} from './gallery-light.js'
import {flyby} from './flight-path.js'
import {gondola,terminal} from './ropeway.js'
import {archRow} from './arch.js'
import {landing} from './basin.js'
import {axle,millRow} from './riverside.js'

export const wallReturns=[
  // Seconds, high cut, feedback, pan, first-return amplitude. Short paths
  // correspond to the roof and the two walls. The left has open windows.
  [.0251,5380,.175,-.79,.39],
  [.0377,4510,.266,.78,.54],
  [.0793,3150,.465,-.48,.41],
  [.1181,2370,.418,.51,.36]
]
export function acoustics(s){
  const [a,b]=GALLERY,inside=smooth(a-4,a+8,s)*(1-smooth(b-4,b+5,s))
  const portal=1-smooth(0,14,Math.min(Math.abs(s-a),Math.abs(s-b)))
  const gap=Math.abs((s-a)-bay*Math.round((s-a)/bay))
  const window=inside*smooth(.28,2.4,gap)
  const deck=smooth(SPAN[0]-4,SPAN[0]+5,s)*(1-smooth(SPAN[1]-5,SPAN[1]+4,s))
  const arch=1-smooth(3,12,Math.abs(s-archRow.s))
  return {
    echo:clamp(.69*inside+.18*portal-.073*window+.13*deck+.24*arch),
    dry:1-.137*inside,woods:(1-.88*inside+.14*window)*(1-.78*deck),
    wind:1-.69*inside+.073*window+.39*deck-.29*arch,deck
  }
}
const dock=landing(3,.19,9)
export function bankSound(p){
  const wheel=Math.abs(p.s-millRow.s)<74
  if(!wheel&&Math.abs(p.s-1358)>93)return
  const [a,b,c]=wheel?axle:dock,r=line(p.s)
  const [x,y,z]=p.tour?.eye??[r.x+p.u*r.c,p.y+1.54,r.z+p.u*r.n]
  const d=Math.hypot(a-x,b-y,c-z)
  const pan=((a-x)*Math.cos(p.heading)+(c-z)*Math.sin(p.heading))/Math.max(3,d)
  const gain=(1-smooth(wheel?24:35,wheel?58:73,d))/Math.sqrt(1+(d/(wheel?18:32))**2)
  return {name:wheel?'timber-wheel':'landing',gain:gain*(wheel?.52:.32),pan:clamp(pan,-.88,.88)}
}
// Track the visible source in the listener's reference frame. Looking
// around in the tour rotates the stereo image while keeping distance.
export function overheadSound(p){
  const s=p.s
  const helicopter=s>=415&&s<=677
  if(!helicopter&&Math.abs(s-terminal)>103)return
  const r=line(s)
  const [x,y,z]=p.tour?.eye??[r.x+r.c*p.u,p.y+1.5,r.z+r.n*p.u]
  function spatial(u,h,v,range){
    const dx=u-x,dz=v-z
    const distance=Math.hypot(dx,dz,h-y)
    const pan=(dx*Math.cos(p.heading)+dz*Math.sin(p.heading))/Math.max(4,distance)
    const gain=(1-smooth(range*1.4,range*3.4,distance))/Math.sqrt(1+(distance/range)**2)
    return {gain,pan:clamp(pan,-.88,.88)}
  }
  if(helicopter){
    const body=flyby(s,p.time)
    const {gain,pan}=spatial(body.x,body.y,body.z,53)
    return {name:'rotor',pan,gain:gain*.54*smooth(415,496,s)*(1-smooth(613,677,s)),rate:1.10-.22*smooth(557,601,s)}
  }
  let power=0,moment=0
  for(const sign of [-1,1]){
    const {position}=gondola(p.time,sign,s,!!p.tour)
    const {gain,pan}=spatial(...position,23)
    const weight=gain*gain
    moment+=pan*weight;power+=weight
  }
  return {name:'sheave',gain:.31*Math.sqrt(power),pan:moment/Math.max(.00001,power),
    rate:1.06-.136*smooth(terminal-23,terminal+18,s)}
}

// Roller bearings riding the wire. A short filtered noise bed is
// amplitude-modulated by the wheel revolution and the cable strand lay.
export function rollerNoise(ctx){
  const length=ctx.sampleRate,buffer=ctx.createBuffer(1,length,length)
  const out=buffer.getChannelData(0)
  let seed=1057,band=0,low=0
  for(let i=0;i<length;i++){
    const t=i/length,phase=(17*t)%1
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    band+=(seed/2147483648-1-band)*.095
    low+=(band-low)*.027
    const tap=Math.max(0,1-7*phase)
    out[i]=((band-low)*(.36+.24*tap)+low*1.51+.067*Math.sin(2*Math.PI*157*t))*
      (.82+.18*Math.cos(2*Math.PI*4*t))*smooth(0,.01,Math.min(t,1-t))
  }
  return buffer
}
// Only the bike, its tyres and impacts feed these delays. Ambience and
// the rotor keep their world pan. Closing the send lets existing echoes
// decay after the exit. Every feedback path has a loss and a low-pass.
export function createAcoustics(ctx,output){
  const bus=ctx.createGain(),dry=ctx.createGain(),send=ctx.createGain()
  const clear=ctx.createBiquadFilter()
  clear.type='highpass';clear.frequency.value=104;clear.Q.value=-4
  send.gain.value=0
  bus.connect(dry).connect(output)
  bus.connect(clear).connect(send)
  for(const [seconds,cut,memory,pan,level] of wallReturns){
    const delay=ctx.createDelay(.16),filter=ctx.createBiquadFilter()
    const feedback=ctx.createGain(),bounce=ctx.createGain(),ear=ctx.createStereoPanner()
    delay.delayTime.value=seconds
    filter.type='lowpass';filter.frequency.value=cut;filter.Q.value=-4
    feedback.gain.value=memory;bounce.gain.value=level;ear.pan.value=pan
    send.connect(delay).connect(filter)
    filter.connect(feedback).connect(delay)
    filter.connect(bounce).connect(ear).connect(output)
  }
  let previous=-1
  function update(room,active,t=ctx.currentTime){
    const next=active?room.echo:0
    if(Math.abs(next-previous)<.003)return
    send.gain.setTargetAtTime(next,t,next>previous?.042:.069)
    dry.gain.setTargetAtTime(active?room.dry:1,t,.043)
    previous=next
  }
  return {bus,update}
}
// A tyre striking two coupled steel stringers beneath a wooden seam.
export function seamImpact(ctx){
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.156),ctx.sampleRate)
  const wave=buffer.getChannelData(0)
  let seed=503,damped=0
  for(let i=0;i<wave.length;i++){
    const t=i/ctx.sampleRate
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    damped+=(seed/2147483648-1-damped)*.31
    const crack=damped*Math.exp(-t*142)
    const ring=(.59*Math.sin(608*t)+.21*Math.sin(1197*t))*Math.exp(-t*34)
    wave[i]=clamp((crack+ring)*smooth(0,.0007,t),-1,1)
  }
  return buffer
}
