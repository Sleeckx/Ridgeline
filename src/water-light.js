import * as T from 'three/webgpu'
import {Fn,If,float,vec2,vec3,vec4,attribute,uv,normalize,positionWorld,positionGeometry,dot,reflect,sin,cos,max,mix,saturate,smoothstep,pow,texture,length,fract,abs} from 'three/tsl'
import {WATER_F0,WATER_IOR} from './climate.js'
import {channel,pools,shoreSize} from './current.js'

// On a steep bank, a ray that enters ankle-deep water can hit the bed
// several metres below the surface. The colour target already has a spare
// alpha channel. Record the optical path where the ray actually ends,
// after depth testing, without a depth copy or another render pass.
export function immersion(height,view,eye,field){
  const grazing=abs(view.y).oneMinus()
  // The river follows the grade. Limit the path at grazing angles and
  // leave unmarked terrain (positive clearance) at the opaque default.
  const metres=max(height.negate(),height.sub(.24)).mul(grazing.mul(grazing).mul(1.63).add(1))
  const t=saturate(float(1).sub(metres.mul(.5)))
  const pair=t.mul(t)
  const coverage=pair.mul(pair).oneMinus().toVar()
  // Looking downstream, the far bank can be above its local waterline
  // but several metres behind a nearer pool. Only probe these skimming
  // rays. The height strip shares the current map and has no mip chain.
  const p=positionWorld
  const {north,west,width,length:run,ppm,tile,datum,units}=channel
  If(coverage.lessThan(.999).and(p.z.lessThan(-north)).and(p.z.greaterThan(-north-run))
    .and(eye.z.sub(p.z).greaterThan(8)),()=>{
    const w=width*ppm,h=run*ppm
    const offset=vec2(tile+4,h+1),scale=vec2((w-tile-4)/width,tile/run)
    const elevation=vec2(255*256/units,255/units)
    const probe=t=>{
      const sample=mix(eye,p,t)
      const st=vec2(sample.x.sub(west),sample.z.negate().sub(north))
      const local=st.mul(scale).clamp(vec2(.5),vec2(w-tile-4.5,tile-.5))
      const texel=offset.add(local).div(vec2(w,h+tile+2))
      const code=texture(field,texel).level(0).gb
      return dot(code,elevation).add(datum).sub(sample.y)
    }
    const depth=max(probe(.31),max(probe(.53),probe(.75)))
    coverage.assign(max(coverage,smoothstep(.03,.34,depth)))
  })
  return coverage
}

export function waterLights(a,mirror,flowMap,shoreMap,cascade){
  // Read the opaque surface's coverage with the fixed-function blender.
  // Restore alpha to one before mist, dust and the final display resolve.
  const surface={side:T.DoubleSide,roughness:.083,ior:WATER_IOR,transparent:true,depthWrite:true,forceSinglePass:true,
    blending:T.CustomBlending,blendSrc:T.DstAlphaFactor,blendDst:T.OneMinusDstAlphaFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.ZeroFactor}
  const lake=new T.MeshPhysicalNodeMaterial(surface),river=new T.MeshPhysicalNodeMaterial(surface)
  const spill=new T.MeshStandardNodeMaterial({side:T.DoubleSide,roughness:.32,
    transparent:true,depthWrite:true,forceSinglePass:true})
  const p=positionWorld,q=attribute('color','vec3'),clock=a.time
  const noise=st=>texture(a.weather,st).level(0)
  lake.fragmentNode=Fn(()=>{
    // Two bands of small blown wavelets ride over longer swells. Reflection
    // uses the same ridge profiles and radiance as the isolated trail pools.
    const ray=normalize(p.sub(a.eye))
    const wind=clock.mul(.009)
    const flowing=smoothstep(1.2,1.3,q.b),stream=uv()
    // Sample the opaque meshes at this fragment. Coarse water vertices
    // alone miss narrow spurs, submerged steps and individual stones.
    const [basin,gorge]=pools
    const atlas=vec2(...shoreSize)
    const origin=mix(vec2(basin.west,basin.north),vec2(gorge.west,gorge.north),flowing)
    const scale=mix(float(basin.ppm),float(gorge.ppm),flowing)
    const st=vec2(p.x,p.z.negate()).sub(origin).mul(scale).add(vec2(0,flowing.mul(gorge.offset)))
    const survey=texture(shoreMap,st.div(atlas)).level(0)
    const depth=survey.r,shore=survey.b.mul(20)
    const soften=smoothstep(10,104,length(p.sub(a.eye))).mul(-.63).add(1)
    const a1=noise(stream.mul(vec2(.38,1.71)).add(vec2(wind,wind.negate())))
    const a2=noise(stream.yx.mul(vec2(1.34,.83)).add(vec2(wind.mul(-1.6),wind.mul(2.2))))
    const swell=sin(p.x.mul(.62).add(p.z.mul(.83)).sub(clock.mul(.67)))
    // The lee of the lake is calm enough for reflected roof beams. The
    // river carries advected roughness and torn bands of white water.
    const rough=float(.44).add(flowing.mul(.56))
    const shallows=smoothstep(.03,2.4,shore).oneMinus()
    const ripple=sin(shore.mul(12).add(clock.mul(3.4)).add(a2.g.mul(6))).mul(shallows)
    const wave=a1.rg.add(a2.gr).sub(1).mul(vec2(.035,.064)).add(swell.mul(.0038)).mul(rough)
      .add(vec2(ripple.mul(.009),ripple.mul(.014)))
    const impact=q.g.mul(flowing)
    const rim=a2.r.mul(.39).add(a1.g)
    const n=normalize(vec3(wave.x.mul(soften),1,wave.y.add(impact.mul(rim).mul(.081)).mul(soften)))
    const out=reflect(ray,n)
    // A short, distance-guided ray into the relief catches the facing
    // bank even without a second camera on a phone under load.
    const direction=vec2(out.x,out.z.negate()).mul(scale)
    const probe=distance=>texture(shoreMap,st.add(direction.mul(distance)).div(atlas)).level(0)
    const t0=shore.add(.77).add(wave.y.mul(7)),first=probe(t0)
    const t1=t0.add(first.b.mul(20)).add(1.61),second=probe(t1)
    const bank=max(first.g.mul(15).sub(out.y.mul(t0)),second.g.mul(15).sub(out.y.mul(t1)))
    const block=smoothstep(-.19,.47,bank).mul(smoothstep(7,18,shore).oneMinus())
    const capture=mirror.reflected(p,out,wave.mul(.27).mul(soften),float(1))
    const shade=max(block,shallows.mul(.92))
    const reflected=mix(capture,vec3(.023,.042,.049).mul(a1.g.add(.54)),shade.mul(.89))
    const incidence=saturate(dot(ray.negate(),n))
    const fresnel=pow(incidence.oneMinus(),5).mul(1-WATER_F0).add(WATER_F0)
    const deep=smoothstep(.04,.96,depth.add(a2.g.sub(.5).mul(.14)))
    // Interference between two advected wave fields. Concentrate the
    // transmitted light on the shallow bed, below the reflection lobe.
    const line=smoothstep(.011,.069,a1.r.add(a2.g).sub(1).abs()).oneMinus()
    const caustic=line.mul(deep.oneMinus()).mul(fresnel.oneMinus()).mul(a1.b.add(.46)).mul(soften)
    const rimColor=mix(vec3(.045,.175,.133),vec3(.018,.138,.191),flowing)
    const depthColor=mix(vec3(.004,.069,.083),vec3(.004,.028,.072),flowing)
    const bed=mix(rimColor,depthColor,deep).add(vec3(.063,.19,.142).mul(caustic))
      .mul(float(1).sub(q.g.mul(flowing.oneMinus()).mul(.69)))
    const haze=bed.mul(a.cloudLight(p).toVarying('vWaterLight').mul(.84).add(.17))
    const sky=mix(haze.mul(shallows.mul(-.61).add(1)),reflected,fresnel.mul(.72).add(.113).add(flowing.oneMinus().mul(.099)))
    const sun=pow(saturate(dot(a.sun,out)),soften.mul(615).add(295)).mul(3.55).mul(soften)
    const foam=smoothstep(.63,1.136,rim.add(a2.b.mul(.51))).mul(impact)
    const lit=mix(sky.add(vec3(1,.73,.47).mul(sun.mul(shade.oneMinus()))),vec3(.72,.93,1.02),foam)
    return vec4(a.aerial(lit,p),1)
  })()
  const {width,length:run,ppm,tile}=channel
  const extent=vec2(width*ppm,run*ppm+tile+2)
  const chart=p=>vec2(p.x.sub(channel.west),p.z.negate().sub(channel.north))
  const flow=st=>texture(flowMap,st.mul(ppm).div(extent)).level(0)
  const wavelets=st=>texture(flowMap,fract(st).mul(tile).add(vec2(1,run*ppm+1)).div(extent)).level(0)
  const shoreLight=Fn(()=>{
    const coord=chart(positionGeometry).div(vec2(width,run))
    const offset=vec2(tile+4.5,run*ppm+1.5)
    const range=vec2(width*ppm-tile-5,tile-1)
    return texture(flowMap,offset.add(coord.mul(range)).div(extent)).level(0).r
  })().toVarying('vShoreLight')
  river.positionNode=Fn(()=>{
    const st=chart(positionGeometry)
    const field=flow(st)
    // Short, wind-ruffled standing waves rise where the current compresses.
    const surge=sin(st.x.mul(2.4).add(st.y.mul(2.1)).sub(clock.mul(3.21)))
    const rise=field.b.mul(.12).add(surge.mul(.054).mul(field.b.add(.12)))
      .mul(smoothstep(.25,.55,field.a))
    return positionGeometry.add(vec3(0,rise,0))
  })()
  river.fragmentNode=Fn(()=>{
    const st=chart(p),field=flow(st)
    const v=field.rg.mul(255).sub(128).mul(channel.speed/126)
    const speed=saturate(length(v).mul(.21))
    const depth=saturate(field.a.mul(255).sub(64).div(191))
    const flats=smoothstep(2.5,3.5,q.b).oneMinus(),rapid=smoothstep(3.5,4.5,q.b)
    const distance=length(p.sub(a.eye))
    const near=smoothstep(9,53,distance).oneMinus()
    // Stagger the restart of two moving patches. Each is invisible while
    // resetting so the vector field can distort them without an endless smear.
    const tick=clock.mul(.94).add(st.x.mul(.027)).add(st.y.mul(.018))
    const f=fract(tick).sub(.5),g=fract(tick.add(.5)).sub(.5),fade=abs(f).mul(2)
    const path=v.mul(1/.94),a0=st.sub(path.mul(f)),a1=st.sub(path.mul(g))
    const swell=mix(wavelets(a0.mul(.124)),wavelets(a1.mul(.124)),fade)
    const gust=vec2(clock.mul(.047),clock.mul(-.073))
    const detail=mix(wavelets(a0.yx.mul(.333).add(gust)),wavelets(a1.yx.mul(.333).add(gust)),fade)
    const rim=smoothstep(.015,.39,depth).oneMinus()
    const churn=max(field.b,q.g)
    const rough=float(.112).add(rapid.mul(.209)).add(churn.mul(.34)).add(speed.mul(.181)).mul(flats.mul(-.53).add(1))
    const wave=swell.rg.sub(.5).add(detail.gr.sub(.5).mul(.61).mul(near))
      .mul(rough).mul(near.mul(.79).add(.21))
    const n=normalize(vec3(wave.x,1,wave.y.add(speed.mul(.032))))
    const ray=normalize(p.sub(a.eye)),out=reflect(ray,n)
    const grazing=saturate(dot(ray.negate(),n)).oneMinus()
    const fresnel=pow(grazing,5).mul(1-WATER_F0).add(WATER_F0)
    // A short probe along the reflected ray catches the dark face of a
    // nearby rock. The high ridges take over beyond the bank.
    const probe=st.add(vec2(out.x,out.z.negate()).mul(float(.84).add(wave.x.mul(4.5))))
    const shelter=smoothstep(.26,.65,flow(probe).a).oneMinus().mul(near)
    const reflected=mirror.reflected(p,out,wave.mul(.41),float(1))
    const light=a.cloudLight(p).toVarying('vRiverSun').mul(shoreLight.mul(.57).add(.43))
    const sky=mix(reflected,vec3(.028,.046,.054),shelter.mul(.92))
    const glint=pow(saturate(dot(out,a.sun)),float(330).sub(churn.mul(181))).mul(5.1).mul(near)
    const shallow=mix(vec3(.041,.218,.193),vec3(.085,.18,.129),flats)
    const abyss=mix(vec3(.007,.085,.112),vec3(.016,.09,.093),flats)
    const caustic=smoothstep(.012,.097,abs(swell.r.add(detail.g).sub(1))).oneMinus()
      .mul(depth.oneMinus()).mul(near).mul(fresnel.oneMinus()).mul(rim.oneMinus())
    const body=mix(shallow,abyss,smoothstep(.025,.87,depth)).add(vec3(.045,.127,.106).mul(caustic))
      .mul(light.mul(.73).add(.26)).mul(rim.mul(-.53).add(1))
    const water=mix(body,sky,fresnel.mul(.76).add(.105).add(flats.mul(.078)))
      .add(vec3(1,.86,.63).mul(glint.mul(light)))
    // Aerated water survives in the lee. Fine lacy edges and individual
    // bright bubbles are carried by the same flow as the longer ripples.
    const lace=swell.b.mul(.64).add(detail.b.mul(.4)).sub(.32)
    const fold=swell.a.sub(.621).mul(1.52).add(detail.a.sub(.621).mul(.52))
    const streak=churn.mul(.879).add(lace.mul(near.mul(.9).add(.1))).add(fold.mul(near.mul(.47).add(.53)))
    const foam=smoothstep(.46,1.22,streak).mul(smoothstep(.068,.44,churn))
    const milk=vec3(.71,.86,.93).mul(light.mul(.68).add(.27)).mul(detail.g.mul(.59).add(.64))
      .mul(rim.mul(-.26).add(1))
    const lit=mix(water,milk,foam.mul(.87).add(churn.mul(.105)))
    return vec4(a.aerial(lit,p),1)
  })()
  // The flow coordinate is elapsed time, not height. Water accelerates
  // on the face, slows on a shelf and pulls away again at the next lip.
  // Keep the banks visible through thin areas at the edges of a sheet.
  spill.fragmentNode=Fn(()=>{
    const x=uv().x,t=uv().y.sub(clock)
    const sheet=texture(cascade,vec2(x.mul(.117),t.mul(.328))).bias(-.31).rgb
    const stripe=texture(cascade,vec2(x.mul(.31).add(sheet.g.mul(.056)),
      uv().y.mul(.687).sub(clock.mul(.604)).add(sheet.r.mul(.071)))).rgb
    const spray=texture(cascade,vec2(x.mul(.44).add(stripe.g.mul(.061)),
      t.mul(1.13).add(sheet.r.mul(.18)))).rgb
    const channel=smoothstep(1.4,1.9,q.b),mass=saturate(q.b),landing=smoothstep(2.6,3.2,q.b)
    const jet=sheet.r.mul(.61).add(stripe.r.mul(.39))
    const fold=sheet.g.mul(.71).add(stripe.g.mul(.29))
    const bubbles=spray.b.mul(.56).add(stripe.b.mul(.44))
    const veil=jet.sub(.5).mul(1.04).add(fold.sub(.5).mul(.73)).add(bubbles.sub(.5).mul(.64))
    const edge=saturate(q.r.mul(1.09).add(veil.mul(.54)).mul(smoothstep(0,.27,q.r)))
    const fill=smoothstep(.04,.77,edge.add(mass.mul(.15)).sub(.062))
    const agitation=q.g.mul(.36).add(mass.mul(.115))
    const flecks=smoothstep(.45,.765,bubbles.add(jet.sub(.48).mul(.57)))
    const air=smoothstep(.428,1.033,jet.mul(.88).add(fold.mul(.49)).add(agitation)
      .add(flecks.mul(.127)).sub(.127))
    const foam=air.mul(.66).add(flecks.mul(.24)).add(spray.r.mul(.17)).clamp()
    const rapids=jet.mul(.45).add(bubbles.mul(.55)).add(q.g.mul(.208))
    const field=smoothstep(.479,.757,rapids.add(landing.mul(.064)))
    const flicker=smoothstep(.61,.822,stripe.b.add(sheet.r.sub(.51).mul(.29)))
    const glaze=vec3(.023,.107,.116).add(vec3(.082,.143,.186).mul(sheet.g))
    const streams=mix(glaze,vec3(.79,.896,.954),field.mul(.87).add(flicker.mul(.57)).clamp())
    const body=mix(vec3(.013,.072,.089),vec3(.86,.981,1.048),foam)
    const recess=fold.mul(.74).add(.53).mul(jet.mul(.42).add(.74))
    const forward=pow(saturate(dot(normalize(p.sub(a.eye)),a.sun)),5).toVarying('vMistPhase')
    const scatter=vec3(.97,.82,.59).mul(forward.mul(.5)).mul(edge.oneMinus())
    const light=a.cloudLight(p).toVarying('vSprayLight').mul(.63).add(.37)
    const water=mix(body.mul(recess).add(scatter),streams,channel).mul(light)
    const density=saturate(mass.mul(.39).add(.18).add(foam.mul(.5)).add(veil.mul(.26)))
    const sheetAlpha=fill.mul(density)
    const raceAlpha=edge.mul(.088).add(field.mul(.65)).add(flicker.mul(.65))
      .add(q.g.mul(.47)).mul(smoothstep(.02,.72,edge)).clamp()
    const alpha=mix(sheetAlpha,raceAlpha,channel)
    alpha.lessThan(.036).discard()
    return vec4(a.aerial(water,p),alpha)
  })()
  lake.name='lake';river.name='river';spill.name='spill'
  return {lake,river,spill}
}
