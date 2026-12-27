import * as T from 'three/webgpu'
import {Fn,attribute,uv,texture,vec2,vec3,vec4,float,positionWorld,positionGeometry,cameraViewMatrix,normalWorldGeometry,output,normalize,pow,dot,sin,cos,abs,min,max,exp,clamp,saturate,smoothstep,mix,select,reflect,length} from 'three/tsl'
import {SIZE,CENTER_X,CENTER_Z} from './alps.js'
import {WATER_F0,WATER_IOR} from './climate.js'
import {DRY_ROUGHNESS,DAMP_ROUGHNESS,CLAY_ROUGHNESS,POOL_ROUGHNESS} from './water.js'
const viewNormal=Fn(([world])=>normalize(cameraViewMatrix.mul(vec4(world,0)).xyz))
const up=vec3(0,1,0)
const model=(parameters={})=>new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.88,...parameters})
const variation=attribute('color','vec3')
const texturedRock=tex=>Fn(([p,n,scale])=>{
  const w=pow(abs(n),vec3(4))
  const blend=w.div(max(.0001,w.x.add(w.y).add(w.z)))
  const coord=p.mul(scale)
  return texture(tex.rock,coord.zy).rgb.mul(blend.x)
    .add(texture(tex.rock,coord.xz).rgb.mul(blend.y))
    .add(texture(tex.rock,coord.xy).rgb.mul(blend.z))
})
const micro=Fn(([p])=>sin(p.x.mul(.08).add(p.z.mul(.37))).mul(.114)
  .add(cos(p.z.mul(.011).sub(p.x.mul(.026))).mul(.17)))
const facets=Fn(([p,n])=>n.add(vec3(sin(p.z.mul(1.1)),0,cos(p.x.mul(1.7))).mul(.023)).normalize())

// Slope, convex ridges and local height compete for the same surface. High
// stones interrupt the turf near the blend, and scree settles under the cliffs.
function hillside(tex,granite){
  return Fn(([p,n,curve])=>{
    const turf=texture(tex.floor,p.xz.mul(.25)).rgb
    const rock=granite(p,n,float(.182))
    const shale=texture(tex.rock,p.xz.mul(1.54)).rgb
    const soil=texture(tex.dirt,p.xz.mul(.71)).rgb
    const height=rock.r.mul(.68).add(shale.g.mul(.18)).sub(turf.g.mul(.89))
    const incline=float(1).sub(abs(n.y)).add(curve.mul(-.073)).add(height.mul(.34)).add(micro(p).mul(.17))
    const cliff=smoothstep(.22,.47,incline)
    const broken=smoothstep(.073,.25,incline.add(soil.g.mul(.21)))
    const slate=mix(shale.mul(vec3(.79,.81,.89)),soil.mul(.68),.31)
    const grass=turf.mul(vec3(.75,.99,.67)).mul(micro(p).add(.99))
    return mix(mix(grass,slate,broken),rock.mul(vec3(.83,.88,.97)),cliff)
  })
}
function massif(tex,a,granite){
  const m=model({roughness:.89})
  const p=positionWorld
  const chart=p.xz.sub(vec2(CENTER_X,CENTER_Z)).div(SIZE).add(.5)
  const atlas=texture(tex.massif,chart)
  const axis=atlas.rg.mul(2).sub(1)
  const high=vec3(axis.x,max(.0002,float(1).sub(dot(axis,axis))).sqrt(),axis.y)
  const n=normalize(mix(normalWorldGeometry,high,.91))
  const g=granite(p,n,float(1/305))
  const fine=texture(tex.rock,p.xz.mul(.023)).rgb
  const bowl=atlas.b.sub(.5),aspect=dot(n,a.sun),slope=n.y
  const altitude=p.y.add(bowl.mul(740)).sub(aspect.mul(186)).add(g.r.sub(.21).mul(516))
  const snow=smoothstep(730,1370,altitude).mul(smoothstep(.28,.65,slope.add(bowl.mul(.53))))
  const cliffs=smoothstep(.54,.89,slope).oneMinus()
  const glacier=mix(vec3(.46,.64,.83),vec3(.91,.957,1),smoothstep(.2,.82,n.y.add(bowl.mul(.44))))
  const graniteFace=g.mul(vec3(.35,.39,.5)).mul(fine.r.mul(.92).add(.77))
  const shale=mix(vec3(.16,.155,.16),fine.mul(vec3(.58,.58,.67)),.64)
  const turf=texture(tex.floor,p.xz.div(247)).rgb.mul(vec3(.23,.48,.42))
  const bare=smoothstep(-380,626,altitude.sub(slope.mul(273)))
  const scree=mix(turf,shale,bare)
  m.colorNode=mix(mix(scree,graniteFace,cliffs),glacier,snow)
  m.normalNode=viewNormal(n)
  m.roughnessNode=mix(float(.92),float(.53),snow)
  const visibility=atlas.a.sub(.24).div(.76).clamp()
  const shade=mix(vec3(.29,.47,.86),vec3(1),visibility)
  const blue=vec3(.018,.04,.083).add(glacier.mul(snow).mul(vec3(.15,.23,.37)))
  m.outputNode=Fn(()=>{
    const light=output.rgb.mul(shade).mul(a.cloudLight(p))
    const shadow=smoothstep(-.16,.22,aspect).mul(visibility).oneMinus()
    const cool=light.add(blue.mul(shadow))
    return vec4(a.aerial(cool,p),1)
  })()
  return m
}
const graduation=(range,grain)=>mix(float(range[0]),float(range[1]),grain)
export const rutMask=Fn(([lateral,water,grain,station])=>{
  const center=sin(station.mul(1.73).add(lateral.mul(3))).mul(.026)
    .add(cos(station.mul(4.7).add(lateral.mul(8))).mul(.014)).add(.44)
  const delta=abs(lateral).sub(center)
  const depression=exp(delta.mul(delta).mul(mix(float(-74),float(-38),smoothstep(.61,1,water))))
  const wet=saturate(depression.mul(water.mul(.94).add(.13)).add(grain.sub(.5).mul(.24)))
  const damp=smoothstep(.21,.45,wet).mul(smoothstep(.07,.25,water))
  const clay=smoothstep(.45,.69,wet).mul(smoothstep(.31,.53,water))
  const pool=smoothstep(.694,.824,water.add(grain.sub(.5).mul(.077))).mul(smoothstep(.565,.746,wet))
  const rough=mix(mix(mix(graduation(DRY_ROUGHNESS,grain),graduation(DAMP_ROUGHNESS,grain),damp),
    graduation(CLAY_ROUGHNESS,grain),clay),graduation(POOL_ROUGHNESS,grain),pool)
  return vec4(damp,clay,pool,rough)
})
function ground(tex,a,mirror,hill){
  const m=new T.MeshPhysicalNodeMaterial({side:T.DoubleSide,metalness:0,specularIntensity:1})
  const p=positionWorld,n=normalWorldGeometry,drain=attribute('drain','vec4'),chart=attribute('chart','vec3')
  const lateral=drain.x,x=lateral.abs(),moisture=select(lateral.lessThan(0),drain.z,drain.w)
  const soil=texture(tex.dirt,uv()).rgb
  const chips=texture(tex.dirt,uv().mul(vec2(3.21,3.54)).add(vec2(.12,1.31))).rgb
  const detail=texture(tex.blocks,uv()).rgb
  const packed=texture(tex.shadows,variation.gb).rgb
  const grain=detail.b.oneMinus().mul(.68).add(chips.g.mul(1.43)).clamp()
  const wet=rutMask(lateral,moisture,grain,drain.y)
  const damp=wet.x,clay=wet.y,puddle=wet.z
  const runoff=smoothstep(.57,.81,x).mul(smoothstep(1.04,1.37,x).oneMinus()).mul(moisture)
    .mul(smoothstep(.12,.37,chips.g.add(sin(p.z.mul(1.27).add(x.mul(17))).mul(.11))))
  const cover=hill(p,n,chart.z)
  const fringe=x.add(cover.r.sub(.1).mul(.52)).add(chips.g.mul(.63)).add(sin(drain.y.mul(1.67)).mul(.029))
  const edge=smoothstep(.889,1.184,fringe)
  const stain=packed.b.oneMinus()
  const crown=soil.mul(chips.mul(.9).add(vec3(.77,.87,.96)))
  const mud=crown.mul(float(1).sub(damp.mul(.4))).mul(mix(vec3(1),vec3(.49,.51,.56),clay))
  const substrate=mix(mud,vec3(.039,.021,.011),puddle.mul(.81))
  const albedo=mix(substrate,cover,edge)
  m.colorNode=albedo.mul(variation.r).mul(float(1).sub(stain.mul(.41)).sub(runoff.mul(.33)))
  m.roughnessNode=mix(wet.w,float(.94),edge)
  m.iorNode=mix(float(1.48),float(WATER_IOR),puddle)
  const ripple=vec2(sin(p.x.mul(39).add(p.z.mul(7)).add(a.time.mul(3.2))),
    cos(p.z.mul(31).sub(p.x.mul(11)).add(a.time.mul(2.7)))).mul(.007).mul(a.wind.x.add(.46))
  const grad=detail.rg.mul(2).sub(1)
  const grainNormal=vec3(chart.x.mul(grad.x).sub(chart.y.mul(grad.y)),0,chart.y.mul(grad.x).add(chart.x.mul(grad.y)))
  const bump=normalize(n.add(grainNormal.mul(float(.41).sub(clay.mul(.21)))))
  const puddleNormal=normalize(vec3(ripple.x,1,ripple.y))
  const normal=normalize(mix(mix(bump,puddleNormal,puddle),facets(p,n),edge))
  m.normalNode=viewNormal(normal)
  m.outputNode=Fn(()=>{
    const shadow=mix(vec3(.28,.45,.69),vec3(1),packed.r)
    const occlusion=float(.18).add(packed.g.mul(.82))
    const surface=output.rgb.mul(shadow).mul(occlusion).mul(a.cloudLight(p))
    const view=normalize(p.sub(a.eye))
    const ray=reflect(view,normal)
    const glint=mirror.reflected(p,ray,ripple)
    const fresnel=pow(saturate(dot(view.negate(),normal)).oneMinus(),5).mul(1-WATER_F0).add(WATER_F0)
    const weight=saturate(clay.mul(.13).add(puddle.mul(.82))).mul(fresnel)
    const lit=mix(surface,glint.mul(occlusion),weight)
    return vec4(a.aerial(lit,p),1)
  })()
  return m
}
function propMat(name,map,a){
  const pine=name==='pine'||name==='spruce',plants=name==='grass'||pine,cloth=name==='flag'
  const card=plants||cloth
  const m=model({alphaTest:card?.38:0})
  const tile=map?texture(map,uv()):vec4(1)
  const p=positionWorld
  const albedo=tile.rgb.mul(variation)
  m.colorNode=albedo
  if(card){
    m.opacityNode=tile.a
    const rise=attribute('bend','float')
    m.positionNode=Fn(()=>{
      const pos=positionGeometry
      const phase=pos.x.mul(.28).add(pos.z.mul(.207)).add(a.time.mul(1.87))
      const gust=sin(phase).add(sin(phase.mul(.57).add(a.time.mul(1.3))).mul(.48))
      const amt=rise.mul(pine?.143:cloth?.092:.062).mul(a.wind.x.add(.36))
      const wave=cloth?sin(uv().x.mul(8.7).add(a.time.mul(5.4)).add(pos.y.mul(1.83))).mul(uv().x):float(0)
      return pos.add(vec3(gust.mul(.81),wave.mul(.28),wave.add(gust.mul(.31))).mul(amt))
    })()
  }
  const scatter=plants?(pine?.61:.56):name==='rock'?.14:.78
  // Translucent needles and fabric remain legible on backlit portions.
  m.emissiveNode=albedo.mul(scatter)
  m.outputNode=Fn(()=>vec4(a.aerial(output.rgb.mul(a.cloudLight(p)),p),output.a))()
  return m
}
export function gpuMaterials(tex,a,reflections){
  const granite=texturedRock(tex),hill=hillside(tex,granite)
  const slope=model()
  slope.colorNode=hill(positionWorld,normalWorldGeometry,variation.g).mul(variation.r)
  slope.outputNode=Fn(()=>vec4(a.aerial(output.rgb.mul(a.cloudLight(positionWorld)),positionWorld),1))()
  const m={road:ground(tex,a,reflections,hill),massif:massif(tex,a,granite),slope}
  for(const name of ['rock','pine','spruce','grass','flag','board','post','gate','finish'])m[name]=propMat(name,tex[name==='grass'?'flora':name],a)
  for(const name in m)m[name].name=name
  return m
}
