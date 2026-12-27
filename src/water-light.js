import * as T from 'three/webgpu'
import {Fn,float,vec2,vec3,vec4,attribute,uv,normalize,positionWorld,dot,reflect,sin,cos,max,mix,saturate,smoothstep,pow,texture,length} from 'three/tsl'
import {WATER_F0,WATER_IOR} from './climate.js'

export function waterLights(a,mirror){
  const lake=new T.MeshPhysicalNodeMaterial({side:T.DoubleSide,roughness:.083,ior:WATER_IOR})
  const spill=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.32})
  const p=positionWorld,q=attribute('color','vec3'),clock=a.time
  const noise=st=>texture(a.weather,st).level(0)
  lake.fragmentNode=Fn(()=>{
    // Two bands of small blown wavelets ride over longer swells. Reflection
    // uses the same ridge profiles and radiance as the isolated trail pools.
    const ray=normalize(p.sub(a.eye))
    const wind=clock.mul(.009)
    const flowing=smoothstep(1.2,1.3,q.b),current=smoothstep(2,2.1,q.b)
    const flats=smoothstep(2.5,3.5,q.b).oneMinus().mul(current)
    const rapids=smoothstep(3.5,4.5,q.b)
    const speed=current.mul(float(.312).sub(flats.mul(.117)).add(rapids.mul(.369)))
    const stream=vec2(uv().x,uv().y.sub(clock.mul(speed)))
    const soften=smoothstep(10,104,length(p.sub(a.eye))).mul(-.63).add(1)
    const a1=noise(stream.mul(vec2(.38,1.71)).add(vec2(wind,wind.negate())))
    const a2=noise(stream.yx.mul(vec2(1.34,.83)).add(vec2(wind.mul(-1.6),wind.mul(2.2))))
    const swell=sin(p.x.mul(.62).add(p.z.mul(.83)).sub(clock.mul(.67)))
    // The lee of the lake is calm enough for reflected roof beams. The
    // river carries advected roughness and torn bands of white water.
    const rough=float(.44).add(flowing.mul(.56)).add(rapids.mul(.94))
    const wave=a1.rg.add(a2.gr).sub(1).mul(vec2(.035,.064)).add(swell.mul(.0038)).mul(rough)
    const impact=q.g.mul(flowing)
    const rim=a2.r.mul(.39).add(a1.g)
    const n=normalize(vec3(wave.x.mul(soften),1,wave.y.add(impact.mul(rim).mul(.081)).mul(soften)))
    const out=reflect(ray,n)
    const reflected=mirror.reflected(p,out,wave.mul(.27).mul(soften),float(1))
    const incidence=saturate(dot(ray.negate(),n))
    const fresnel=pow(incidence.oneMinus(),5).mul(1-WATER_F0).add(WATER_F0)
    const deep=smoothstep(.04,.9,q.r.add(a2.g.sub(.5).mul(.29)))
    // Interference between two advected wave fields. Concentrate the
    // transmitted light on the shallow bed, below the reflection lobe.
    const line=smoothstep(.011,.069,a1.r.add(a2.g).sub(1).abs()).oneMinus()
    const caustic=line.mul(deep.oneMinus()).mul(fresnel.oneMinus()).mul(a1.b.add(.46)).mul(soften)
    const rimColor=mix(mix(vec3(.073,.323,.202),vec3(.018,.138,.191),flowing),vec3(.046,.45,.39),current)
    const depthColor=mix(mix(vec3(.004,.069,.083),vec3(.004,.028,.072),flowing),vec3(.007,.113,.163),current)
    const bed=mix(rimColor,depthColor,deep).add(vec3(.16,.62,.49).mul(caustic))
      .add(vec3(.079,.033,-.057).mul(flats)).mul(float(1).sub(q.g.mul(flowing.oneMinus()).mul(.69)))
    const haze=bed.mul(a.cloudLight(p).toVarying('vWaterLight').mul(.84).add(.17))
    const sky=mix(haze,reflected,fresnel.mul(.72).add(.113).add(flowing.oneMinus().mul(.099)))
    const sun=pow(saturate(dot(a.sun,out)),soften.mul(615).add(295)).mul(3.55).mul(soften)
    const foam=smoothstep(.63,1.136,rim.add(a2.b.mul(.51))).mul(impact)
    const edge=smoothstep(.0,.29,q.r).oneMinus().mul(smoothstep(.5,.85,a2.r.add(a1.b.mul(.26)))).mul(.66)
    const lit=mix(sky.add(vec3(1,.73,.47).mul(sun)),vec3(.72,.93,1.02),max(foam,edge))
    return vec4(a.aerial(lit,p),1)
  })()
  spill.fragmentNode=Fn(()=>{
    const t=uv().y.sub(clock)
    const a1=noise(vec2(uv().x.mul(.119),t.mul(.53)))
    const a2=noise(vec2(uv().x.mul(.39).add(a1.r.mul(.09)),t.mul(1.37)))
    const a3=noise(vec2(uv().x.mul(.052),t.mul(.19)))
    const density=q.r.mul(.27).add(a1.r.mul(.51)).add(a2.g.mul(.23)).add(a3.r.mul(.36))
    density.lessThan(.612).discard()
    const fine=smoothstep(.57,1.036,density)
    const pulse=a1.g.mul(.67).add(a2.r.mul(.46)).add(a2.b.mul(.28)).add(a3.r.mul(.56)).sub(.19)
    const white=saturate(fine.mul(pulse).mul(.784).add(q.y.mul(.092)).add(q.b.mul(.071)))
    const thin=smoothstep(.62,1.04,density).oneMinus()
    const forward=pow(saturate(dot(normalize(p.sub(a.eye)),a.sun)),5).toVarying('vMistPhase')
    const light=vec3(.16,.42,.49).mul(thin.mul(.52)).add(vec3(1,.83,.57).mul(forward.mul(thin)))
    const body=mix(vec3(.012,.065,.096),vec3(.955,1.086,1.16),white).add(light)
    const flow=body.mul(a.cloudLight(p).toVarying('vSprayLight').mul(.67).add(.33))
    return vec4(a.aerial(flow,p),1)
  })()
  // Cut away spray voids in the opaque pass. Individual drifting droplets
  // and soft mist are composited by the shared particle pass.
  lake.name='lake';spill.name='spill'
  return {lake,spill}
}
