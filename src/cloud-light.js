import * as T from 'three/webgpu'
import {Fn,If,Loop,Break,uniform,vec2,vec3,int,float,exp,texture,texture3D,pow,saturate,smoothstep,min,max,mix,dot} from 'three/tsl'
import {CLOUD_GRID,CLOUD_LAYERS,CLOUD_PERIOD,CLOUD_BASE,CLOUD_DEPTH,CLOUD_LIMIT,cloudVolume} from './cumulus.js'

// A three-dimensional density field in world space with a single sun.
// March only between the cloud base and the nearest solid surface. Ray
// samples composite front to back so nearby wisps can veil summit tips.
export function cloudLighting(weather,eye,sun,offset,time,field=cloudVolume()){
  const volume=new T.Data3DTexture(field,CLOUD_GRID,CLOUD_GRID,CLOUD_LAYERS)
  volume.name='Cumulus wet density, direct light, sky light and clear distance'
  volume.wrapS=volume.wrapT=T.RepeatWrapping
  volume.magFilter=volume.minFilter=T.LinearFilter
  volume.needsUpdate=true
  const samples=uniform(44,'int')
  const half=vec3(.5/CLOUD_GRID,.5/CLOUD_GRID,.5/CLOUD_LAYERS)
  const cell=Fn(([p])=>vec3(p.xz.div(CLOUD_PERIOD).add(offset),p.y.sub(CLOUD_BASE).div(CLOUD_DEPTH)).add(half))
  const cirrus=Fn(([origin,ray])=>{
    const uv=origin.xz.add(ray.xz.mul(float(4700).sub(origin.y).div(max(ray.y,.026))))
      .mul(.000057).add(offset.mul(.64)).add(.45)
    const a=texture(weather,uv).level(0)
    const b=texture(weather,uv.mul(vec2(3.21,4.87)).sub(offset.mul(.43))).level(0)
    const value=a.r.mul(.84).add(a.g.mul(.12)).add(b.g.mul(.155)).sub(b.r.mul(.1))
    return smoothstep(.552,.751,value)
  })
  const cloudLight=Fn(([pos])=>{
    const dist=max(float(CLOUD_BASE).sub(pos.y),0).div(sun.y)
    const light=texture3D(volume,cell(pos.add(sun.mul(dist)))).level(0).g
    return light.mul(.312).add(.688).sub(cirrus(pos,sun).mul(.051))
  })
  const scatter=Fn(([base,ray,limit])=>{
    const direction=max(.034,ray.y).toVar()
    const near=float(CLOUD_BASE).sub(eye.y).div(direction).toVar()
    const far=min(limit,min(near.add(float(CLOUD_DEPTH).div(direction)),CLOUD_LIMIT))
    const result=base.toVar()
    If(far.greaterThan(near),()=>{
      const mu=saturate(dot(ray,sun))
      const start=cell(eye.add(ray.mul(near))).toVar()
      const increment=vec3(ray.xz.div(CLOUD_PERIOD),ray.y.div(CLOUD_DEPTH)).toVar()
      const strength=exp(near.mul(-.000041)).mul(smoothstep(8300,CLOUD_LIMIT,near).oneMinus())
      const drift=vec2(time.mul(.0027),time.mul(-.0018))
      // Correlated turbulent displacement at the lifting level. Small
      // vortices drift through the larger, slower updrafts. Sampling in world
      // space keeps them attached to the bank when the rider turns.
      const sheet=start.xy.add(increment.xy.mul(506))
      const broad=texture(weather,sheet.mul(1.1).add(drift)).level(0).rgb
      const curl=texture(weather,sheet.yx.mul(3.47).sub(drift.mul(1.4))).level(0).rgb
      const jitter=broad.sub(vec3(.5,.5,.5)).mul(vec3(152,115,78))
        .add(curl.sub(vec3(.5,.5,.5)).mul(vec3(78,57,38)))
      const flow=jitter.mul(vec3(1/CLOUD_PERIOD,1/CLOUD_PERIOD,1/CLOUD_DEPTH))
      start.addAssign(flow)
      const distance=far.sub(near).toVar()
      const t=float(0).toVar()
      const step=float(2290).div(float(samples)).toVar()
      const phase=pow(mu,7).mul(.46).add(pow(mu,51).mul(1.47)).add(pow(mu,210).mul(3.25))
      const attenuation=float(1).toVar(),incident=vec3(0).toVar()
      Loop({start:int(0),end:samples,type:'int',condition:'<'},({i})=>{
        const left=distance.sub(t).toVar()
        If(left.lessThan(.1),()=>{Break()})
        // Use the narrowest steps at the visible front of the bank. Spend
        // unused steps deeper into the layer without truncating the horizon.
        const k=float(samples.sub(i)).toVar()
        const floor=max(step,left.div(k).mul(smoothstep(0,20,k).mul(-.55).add(1)))
        const uv=start.add(increment.mul(t.add(floor.mul(.5)))).toVar()
        const d=texture3D(volume,uv).level(0).toVar()
        const clear=d.a.mul(882).sub(65)
        const stride=min(left,max(floor,clear)).toVar()
        t.addAssign(stride)
        If(d.r.greaterThan(.003),()=>{
          const fine=texture(weather,uv.xy.mul(4.7).add(uv.z.mul(vec2(.73,.41))).add(drift)).level(0)
          const rho=smoothstep(.01,.835,d.r.mul(fine.b.mul(.69).add(fine.g.mul(.55)).add(.397)))
          const loss=exp(rho.mul(stride).mul(-.0061)).oneMinus()
          const absorbed=attenuation.mul(loss).toVar()
          const powder=exp(rho.mul(-2.8)).oneMinus()
          incident.addAssign(vec3(d.g.mul(powder.mul(.42).add(.68)),d.b,d.g.mul(rho.oneMinus())).mul(absorbed))
          attenuation.subAssign(absorbed)
          If(attenuation.lessThan(.008),()=>{Break()})
        })
      })
      const alpha=attenuation.oneMinus()
      const diffuse=vec3(.085,.116,.203).mul(alpha).add(vec3(.091,.123,.201).mul(incident.y))
      const direct=vec3(1.4,1.01,.651).mul(incident.x)
      const glow=vec3(1,.795,.546).mul(phase).mul(incident.x.add(incident.z.mul(1.8)))
      result.assign(mix(base,base.mul(attenuation).add(diffuse).add(direct).add(glow),strength))
    })
    return result
  })
  // Wet ground sees a rough, filtered cloud bank. Two strata from the
  // same drifting field replace a second full sky march for every puddle.
  const cloudMirror=Fn(([base,ray])=>{
    const rise=max(.06,ray.y)
    const h=float(CLOUD_BASE).sub(eye.y)
    const low=texture3D(volume,cell(eye.add(ray.mul(h.add(CLOUD_DEPTH*.22).div(rise))))).level(0)
    const high=texture3D(volume,cell(eye.add(ray.mul(h.add(CLOUD_DEPTH*.55).div(rise))))).level(0)
    const density=smoothstep(.04,.64,low.r.add(high.r.mul(.73))).mul(smoothstep(.055,.19,ray.y))
    const direct=low.g.mul(.68).add(high.g.mul(.32))
    const shine=pow(saturate(dot(ray,sun)),256).mul(1.75)
    const lit=vec3(.118,.17,.23).add(vec3(1.13,.86,.61).mul(direct))
    return mix(base.add(vec3(1,.73,.47).mul(shine)),lit,density)
  })
  return {scatter,cloudLight,cloudMirror,cirrus,volume,samples}
}
