import * as T from 'three/webgpu'
import {Fn,float,vec3,max,min,mix,clamp,dot} from 'three/tsl'

// Only request the extended presentation format when Chrome reports an
// HDR output. Linear half-float scene lighting is shared on both GPU paths.
export function hdrAvailable(forceWebGL,screen=globalThis){
  return !forceWebGL&&screen.matchMedia?.('(dynamic-range: high)')?.matches===true
}
export function configureDisplay(renderer,requested){
  const context=requested&&renderer.backend.isWebGPUBackend?renderer.backend.context:null
  const config=context?.getConfiguration?.()
  const extended=!!context&&config?.format==='rgba16float'&&config?.toneMapping?.mode==='extended'
  // Keep the soft toe above black and preserve hue, including orange
  // paint. A verified extended canvas has room for specular highlights
  // several times brighter than diffuse white.
  const daylight=Fn(([rgb,exposure])=>{
    const range=float(extended?4.5:1)
    const linear=max(vec3(0),rgb.mul(exposure))
    const light=dot(linear,vec3(.243,.661,.096))
    const c=linear.mul(light.div(light.add(.104)).mul(.50).add(.69))
    const peak=max(max(c.x,c.y),c.z)
    const knee=float(extended?.82:.61),capacity=range.sub(knee)
    const x=max(peak.sub(knee),0)
    const white=min(peak,knee).add(x.mul(capacity).div(capacity.add(x)))
    const hue=c.mul(white.div(max(.000001,peak)))
    const glow=x.div(x.add(extended?6.6:3.62)).mul(.36)
    return clamp(mix(hue,vec3(white),glow),vec3(0),vec3(range))
  },{color:'vec3',exposure:'float',return:'vec3'})
  renderer.library.addToneMapping(daylight,T.CustomToneMapping)
  renderer.toneMapping=T.CustomToneMapping
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.hdr=extended
}
// Meter a footprint on the trail rather than reading a GPU texture back to
// the CPU. Short gaps in the canopy and individual shadows do not pump gain.
export function exposureMeter(light){
  let at=-100,last=0,previous=-1,exposure=1,mean=1
  return (s,t,forest)=>{
    if(Math.abs(s-at)>2){
      at=s;mean=0
      for(let d=-7;d<=17;d+=2){
        const q=Math.min(2559,Math.max(0,s+d))
        mean+=(light(q,-1.47)+light(q,0)+light(q,1.47))/39
      }
    }
    const target=1.018+.345*forest*(1-mean)+.075*(1-mean)
    const jump=previous<0||Math.abs(s-previous)>45||s===0||t<last
    const dt=Math.min(.115,t-last)
    exposure=jump?target:exposure+(target-exposure)*(1-Math.exp(-dt*(target>exposure?1.77:3.71)))
    previous=s;last=t
    return exposure
  }
}
