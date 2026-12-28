import * as T from 'three/webgpu'
import {Fn,If,attribute,uv,texture,vec2,vec3,vec4,float,positionWorld,positionGeometry,positionLocal,cameraViewMatrix,normalWorldGeometry,output,normalize,pow,dot,sin,cos,abs,min,max,exp,clamp,saturate,smoothstep,mix,select,reflect,length,screenCoordinate,fract} from 'three/tsl'
import {SIZE,CENTER_X,CENTER_Z} from './alps.js'
import {WATER_F0,WATER_IOR} from './climate.js'
import {DRY_ROUGHNESS,DAMP_ROUGHNESS,CLAY_ROUGHNESS,POOL_ROUGHNESS} from './water.js'
import {FALLS,runoffProfiles} from './basin.js'
import {immersion} from './water-light.js'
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
function hillside(tex){
  const band=p=>vec2(p.z.mul(.88).add(p.x.mul(.62)),p.y.sub(p.x.mul(.24)).add(p.z.mul(.31))).mul(.0325)
  return Fn(([p,n,curve,dx,dy,clearance])=>{
    const sample=(map,axis,scale)=>texture(map,p[axis].mul(scale)).grad(dx[axis].mul(scale),dy[axis].mul(scale)).rgb
    const turf=sample(tex.floor,'xz',.25)
    const w=pow(abs(n),vec3(4))
    const weights=w.div(max(.0001,w.x.add(w.y).add(w.z)))
    const rock=sample(tex.rock,'zy',.079).mul(weights.x)
      .add(sample(tex.rock,'xz',.079).mul(weights.y))
      .add(sample(tex.rock,'xy',.079).mul(weights.z))
    const shale=sample(tex.rock,'xz',1.54)
    const soil=texture(tex.gneiss,band(p)).grad(band(dx).mul(.607),band(dy).mul(.607)).rgb
    const height=rock.r.mul(.68).add(shale.g.mul(.19)).add(soil.g.mul(1.25)).sub(turf.g.mul(.96)).sub(.17)
    const incline=float(1).sub(abs(n.y)).add(curve.mul(-.073)).add(height.mul(.34)).add(micro(p).mul(.17))
    const cliff=smoothstep(.138,.39,incline)
    const broken=smoothstep(.073,.25,incline.add(soil.g.mul(.21)))
    const slate=mix(shale.mul(vec3(.58,.68,.85)),soil.mul(vec3(.49,.54,.69)),.48)
    const grass=turf.mul(vec3(.75,.99,.67)).mul(micro(p).add(.99))
    const dry=mix(mix(grass,slate,broken),rock.mul(vec3(.66,.79,.92)).mul(soil.mul(3.24).add(.35)),cliff)
    // Grass gives way to mineral shingle, then a darker saturated toe.
    // Existing stone grains break up both transitions without extra taps.
    const h=clearance.add(shale.g.sub(.14).mul(1.02)).add(height.mul(.52))
    const wash=smoothstep(.04,.77,h).oneMinus()
    const soaked=smoothstep(-.06,.36,h).oneMinus()
    const gravel=mix(shale.mul(vec3(.62,.54,.48)),slate,cliff.mul(.64).add(.18))
    return mix(dry,gravel.mul(soil.mul(1.74).add(.62)),wash).mul(mix(vec3(1),vec3(.29,.38,.43),soaked))
  })
}
function massif(tex,a,granite){
  const m=model({roughness:.89})
  const p=positionWorld
  const chart=p.xz.sub(vec2(CENTER_X,CENTER_Z)).div(SIZE).add(.5)
  const atlas=texture(tex.massif,chart).bias(-.93)
  const axis=atlas.rg.mul(2).sub(1)
  const high=vec3(axis.x,max(.0002,float(1).sub(dot(axis,axis))).sqrt(),axis.y)
  const bed=normalize(mix(normalWorldGeometry,high,.89))
  const g=granite(p,bed,float(1/540))
  const detailCoord=vec2(p.x.add(p.z.mul(.82)),p.y.add(p.x.mul(.33)).sub(p.z.mul(.31))).div(vec2(565,395))
  const detail=texture(tex['gneiss-xy'],detailCoord).bias(-1.3).rgb
  const rough=detail.rg.mul(2).sub(1)
  const n=normalize(bed.add(vec3(rough.x,rough.y,rough.x.negate()).mul(.34)))
  const fine=texture(tex.gneiss,detailCoord).bias(-1.17).rgb
  const bowl=atlas.b.sub(.5),aspect=dot(n,a.sun),slope=n.y
  const grain=detail.b.sub(.58).add(g.r.sub(.17).mul(2.1))
  const altitude=p.y.add(bowl.mul(665)).sub(aspect.mul(93)).add(grain.mul(465))
  const ice=slope.add(bowl.mul(.57)).add(grain.mul(.35))
  const snow=smoothstep(782,1270,altitude).mul(smoothstep(.325,.515,ice))
  const cliffs=smoothstep(.54,.89,slope).oneMinus()
  const glacier=mix(vec3(.31,.52,.76),vec3(.85,.935,.96),smoothstep(.23,.82,ice))
  const graniteFace=g.mul(vec3(.57,.60,.69)).mul(fine.r.mul(1.45).add(.86))
  const shale=mix(vec3(.16,.155,.16),fine.mul(vec3(.58,.58,.67)),.64)
  const turf=texture(tex.floor,p.xz.div(247)).rgb.mul(vec3(.23,.48,.42))
  const bare=smoothstep(-380,626,altitude.sub(slope.mul(273)))
  const scree=mix(turf,shale,bare)
  m.colorNode=mix(mix(scree,graniteFace,cliffs),glacier,snow)
  m.normalNode=viewNormal(n)
  m.roughnessNode=mix(float(.92),float(.53),snow)
  const visibility=atlas.a.sub(.24).div(.76).clamp()
  const shade=mix(vec3(.22,.38,.77),vec3(1),visibility)
  const blue=vec3(.005,.011,.024).add(glacier.mul(snow).mul(vec3(.106,.182,.241)))
  m.outputNode=Fn(()=>{
    const light=output.rgb.mul(shade).mul(a.cloudLight(p))
    const shadow=smoothstep(-.16,.22,aspect).mul(visibility).oneMinus()
    const cool=light.add(blue.mul(shadow)).add(vec3(.075,.033,.015).mul(saturate(aspect)).mul(visibility))
    const ray=p.sub(a.eye)
    return vec4(a.scatter(a.aerial(cool,p),normalize(ray),length(ray)),1)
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
// Evaluate the local diagonal branches only near a crossing. Profiles
// come from the same survey as tyre contact in basin.js.
const fallMask=Fn(([u,station,grain])=>{
  const mask=vec3(0).toVar()
  const lip=select(station.lessThan(1171),float(1037),select(station.lessThan(1694),float(FALLS),
    select(station.lessThan(2168),float(2082),float(2254))))
  const distance=station.sub(lip)
  If(distance.greaterThan(-48).and(distance.lessThan(55)).and(abs(u).lessThan(1.45)),()=>{
    const [fork,glacier,mill,brook]=runoffProfiles.map(v=>vec4(...v))
    const profile=select(station.lessThan(1171),fork,select(station.lessThan(1694),glacier,
      select(station.lessThan(2168),mill,brook)))
    const along=distance.div(profile.x)
    const t=distance.add(profile.y.mul(u)).mul(profile.z)
    const shield=smoothstep(-48,-13,along).mul(smoothstep(16,55,along).oneMinus())
    const eddy=sin(u.mul(9).add(t.mul(1.57))).mul(.14).add(sin(u.mul(25).sub(t.mul(2.23))).mul(.063)).add(grain.sub(.5).mul(.49))
    const stream=abs(t.add(u.mul(.91)).add(eddy).add(sin(u.mul(4.2)).mul(.28)))
    const lobe=abs(t.sub(3.85).add(u.mul(.48)).sub(eddy.mul(1.44)).add(cos(u.mul(5.43)).mul(.33)))
    const trickle=abs(t.add(8.07).add(u.mul(.77)).add(eddy).add(cos(u.mul(11)).mul(.19)))
    const strand=select(lip.equal(FALLS),float(.66),float(0))
    const flow=max(smoothstep(.39,1.26,stream).oneMinus(),
      max(smoothstep(.23,.82,lobe).oneMinus().mul(profile.w),smoothstep(.13,.62,trickle).oneMinus().mul(strand)))
    const earth=shield.mul(smoothstep(.93,1.42,abs(u)).oneMinus())
    const low=sin(t.mul(1.71).add(u.mul(5))).mul(.22).add(cos(t.mul(.426).sub(u.mul(13))).mul(.19))
      .add(sin(t.mul(3.43).add(u.mul(21))).mul(.13)).add(grain.sub(.5).mul(.52))
    const clay=smoothstep(.04,.66,earth.mul(low.add(.63)).mul(profile.x))
    const damp=max(clay,earth.mul(.98))
    mask.assign(vec3(damp,clay,max(flow,smoothstep(.94,1.15,earth.mul(low.add(.57))).mul(.84))))
  })
  return mask
})
function ground(tex,a,mirror,hill){
  const m=new T.MeshPhysicalNodeMaterial({side:T.DoubleSide,metalness:0,specularIntensity:1})
  const p=positionWorld,n=normalWorldGeometry,drain=attribute('drain','vec4'),chart=attribute('chart','vec4')
  const lateral=drain.x,x=lateral.abs(),moisture=select(lateral.lessThan(0),drain.z,drain.w)
  const soil=texture(tex.dirt,uv()).rgb
  const chips=texture(tex.dirt,uv().mul(vec2(3.21,3.54)).add(vec2(.12,1.31))).rgb
  const detail=texture(tex.blocks,uv()).rgb
  const packed=texture(tex.shadows,variation.gb).rgb
  const grain=detail.b.oneMinus().mul(.68).add(chips.g.mul(1.43)).clamp()
  const hollow=sin(drain.y.mul(3.21).add(lateral.mul(22.7))).mul(.014)
    .add(cos(drain.y.mul(7.23).sub(lateral.mul(16.65))).mul(.017))
  const wet=rutMask(lateral.add(hollow.mul(smoothstep(.43,.88,moisture))),moisture,grain,drain.y)
  const sheet=fallMask(lateral,drain.y,grain)
  const damp=max(wet.x,sheet.x),clay=max(wet.y,sheet.y)
  const puddle=smoothstep(.23,.82,max(wet.z,sheet.z))
  // A knobby tyre compresses the crowns in two offset rows. Preserve
  // broken edges in the saturated rut and let deep water cover the marks.
  const near=smoothstep(4,23,length(p.sub(a.eye))).toVarying('vTrackFalloff').oneMinus()
  const center=sin(drain.y.mul(.79)).mul(.019).add(.435)
  const row=x.sub(center)
  const tread=smoothstep(.014,.057,abs(row)).oneMinus().mul(near).mul(damp).mul(puddle.oneMinus())
  const lug=cos(drain.y.mul(32.4).add(abs(row).mul(87)).add(grain.mul(2.1)))
  const groove=smoothstep(-.43,.31,lug).mul(tread)
  const runoff=smoothstep(.57,.81,x).mul(smoothstep(1.04,1.37,x).oneMinus()).mul(moisture)
    .mul(smoothstep(.12,.37,chips.g.add(sin(p.z.mul(1.27).add(x.mul(17))).mul(.11))))
  // Compute gradients uniformly before branching. The dry crown never needs
  // six cliff texture reads or the triplanar blend, including on WebGL 2.
  const cover=Fn(()=>{
    const dx=p.dFdx().toVar(),dy=p.dFdy().toVar()
    const out=vec3(0).toVar()
    If(x.greaterThan(.61),()=>{out.assign(hill(p,n,chart.z,dx,dy,chart.w))})
    return out
  })()
  const fringe=x.add(cover.r.sub(.1).mul(.52)).add(chips.g.mul(.63)).add(sin(drain.y.mul(1.67)).mul(.029))
  const edge=smoothstep(.889,1.184,fringe.sub(sheet.x.mul(.124)))
  const stain=packed.b.oneMinus()
  const crown=soil.mul(chips.mul(.9).add(vec3(.64,.91,1.03))).mul(detail.b.mul(.39).add(.83))
  const mud=crown.mul(float(1).sub(damp.mul(.4))).mul(mix(vec3(1),vec3(.52,.48,.46),clay))
    .mul(groove.mul(-.53).add(1))
  const substrate=mix(mud,vec3(.021,.016,.011),puddle.mul(.9))
  const albedo=mix(substrate,cover,edge)
  m.colorNode=albedo.mul(variation.r).mul(float(1).sub(stain.mul(.41)).sub(runoff.mul(.33)))
  const rough=mix(mix(mix(graduation(DRY_ROUGHNESS,grain),graduation(DAMP_ROUGHNESS,grain),damp),
    graduation(CLAY_ROUGHNESS,grain),clay),graduation(POOL_ROUGHNESS,grain),puddle)
  // Broaden distant specular lobes as ripples shrink below a pixel.
  const farWater=smoothstep(5,31,length(p.sub(a.eye))).toVarying('vWaterDistance')
  // Specular highlights belong on wet exposed grains and the moving
  // surface. A submerged bed has no second air-water interface.
  const gravelRough=max(smoothstep(-.03,.38,chart.w.add(grain.mul(.17))).mul(.51).add(.43),
    smoothstep(.01,.19,chart.w.negate()).mul(.86))
  m.roughnessNode=mix(rough.add(puddle.mul(farWater).mul(.086)).add(groove.mul(.146)),gravelRough,edge)
  m.iorNode=mix(float(1.48),float(WATER_IOR),puddle)
  const wave=sin(p.x.mul(11).add(p.z.mul(14)).sub(a.time.mul(1.6))).mul(.63)
  const ripple=vec2(sin(p.x.mul(31).add(p.z.mul(18)).add(a.time.mul(3))).add(wave),
    cos(p.z.mul(24).sub(p.x.mul(6)).add(a.time.mul(2.7))).sub(wave)).mul(.0032).mul(a.wind.x.add(.44)).mul(farWater.mul(-.69).add(1))
  const grad=detail.rg.mul(2).sub(1)
  const grainNormal=vec3(chart.x.mul(grad.x).sub(chart.y.mul(grad.y)),0,chart.y.mul(grad.x).add(chart.x.mul(grad.y)))
  const relief=vec3(chart.y,0,chart.x.negate()).mul(tread.mul(lug).mul(.15))
  const bump=normalize(n.add(grainNormal.mul(float(.41).sub(clay.mul(.21)))).add(relief))
  const puddleNormal=normalize(vec3(ripple.x,1,ripple.y))
  const normal=normalize(mix(mix(bump,puddleNormal,puddle),facets(p,n),edge))
  m.normalNode=viewNormal(normal)
  m.outputNode=Fn(()=>{
    // Keep fine canopy occlusion beneath the live, short-range shadow
    // map so the sun cannot leak in from a tree outside its footprint.
    const shadow=mix(vec3(.205,.336,.541),vec3(1),mix(packed.r,float(1),a.nearShadow(p).mul(.52)))
    const crevice=smoothstep(.15,.55,grain).mul(.22).add(.78)
    const occlusion=float(.115).add(packed.g.mul(.885)).mul(a.contact(p))
      .mul(mix(float(1),crevice,near.mul(puddle.oneMinus()).mul(edge.oneMinus())))
    const cloud=a.cloudLight(p).toVarying('vTrailCloud')
    const surface=output.rgb.mul(shadow).mul(occlusion).mul(cloud)
    const view=normalize(p.sub(a.eye))
    const ray=reflect(view,normal)
    const fresnel=pow(saturate(dot(view.negate(),normal)).oneMinus(),5).mul(1-WATER_F0).add(WATER_F0)
    const weight=saturate(clay.mul(.18).add(puddle.mul(.82))).mul(fresnel)
      .add(sheet.y.mul(.038)).add(sheet.z.mul(.096)).mul(edge.oneMinus()).clamp()
    // Thin wet edges catch the grazing sun. The core of a mud clump
    // remains opaque. Reuse the normal and light field of the clear film.
    const facing=saturate(dot(normal,a.sun))
    const rim=smoothstep(.19,.71,grain).mul(clay).mul(puddle.oneMinus()).mul(facing).mul(near)
    const lit=surface.add(vec3(.073,.027,.009).mul(rim).mul(shadow).mul(occlusion)).toVar()
    If(weight.greaterThan(.0008),()=>{
      const glint=mirror.reflected(p,ray,ripple)
      lit.assign(mix(lit,glint.mul(occlusion),weight.mul(groove.mul(-.42).add(1))))
    })
    // The contact patch squeezes water into two diverging ripples.
    // Keep the lug pitch anchored to the ground as the bike accelerates.
    If(a.tyreTrail.z.greaterThan(.001),()=>{
      const rear=p.xz.sub(a.bike.xy).add(vec2(a.bike.z,a.bike.w.negate()).mul(.718))
      const along=dot(rear,vec2(a.tyreTrail.x.negate(),a.tyreTrail.y))
      const side=abs(dot(rear,a.tyreTrail.yx))
      const strength=smoothstep(-.075,.064,along).mul(smoothstep(1.37,3.8,along).oneMinus()).mul(a.tyreTrail.z)
      const displaced=side.add(grain.sub(.5).mul(.046))
      const lugs=sin(drain.y.mul(61.5).add(side.mul(36)).add(grain.mul(2.4)))
      const print=smoothstep(.047,.095,displaced).oneMinus().mul(strength)
        .mul(lugs.mul(.215).add(.53)).mul(damp.mul(.57).add(.4))
      const ripple=abs(displaced.sub(.08).sub(along.mul(.203)))
      const foam=smoothstep(.014,.093,ripple).oneMinus().mul(strength).mul(puddle).mul(grain.mul(.58).add(.38))
      lit.assign(lit.mul(print.oneMinus()).add(vec3(.33,.51,.55).mul(foam)))
    })
    return vec4(a.aerial(lit,p),immersion(chart.w,view,a.eye,tex.river))
  })()
  return m
}
// Stable screen-door coverage for the entire tree at the fog limit.
// The same test covers trunk and foliage without scaling a single vertex.
function farTree(){
  const visibility=attribute('treeVisibility','float')
  const threshold=fract(fract(dot(screenCoordinate.xy,vec2(.06711056,.00583715))).mul(52.982))
  threshold.greaterThanEqual(visibility).discard()
}
function propMat(name,map,a){
  const pine=name==='bough',plants=name==='grass'||pine,cloth=name==='flag'
  const card=plants||cloth
  const m=model({alphaTest:pine?.356:plants?.29:card?.39:0})
  const tile=map?(plants?texture(map,uv()).bias(-.46):texture(map,uv())):vec4(1)
  const p=positionWorld
  const albedo=tile.rgb.mul(variation)
  m.colorNode=albedo
  if(card){
    m.colorNode=vec4(albedo,tile.a)
    const rise=attribute('bend','float')
    m.positionNode=Fn(()=>{
      const pos=pine?positionLocal:positionGeometry
      const phase=pos.x.mul(.28).add(pos.z.mul(.207)).add(a.time.mul(1.87))
      const gust=sin(phase).add(sin(phase.mul(.57).add(a.time.mul(1.3))).mul(.48))
      const amt=rise.mul(pine?.143:cloth?.092:.062).mul(a.wind.x.add(.36))
      const wave=cloth?sin(uv().x.mul(8.7).add(a.time.mul(5.4)).add(pos.y.mul(1.83))).mul(uv().x):float(0)
      return pos.add(vec3(gust.mul(.81),wave.mul(.28),wave.add(gust.mul(.31))).mul(amt))
    })()
  }
  const scatter=plants?(pine?.107:.148):.45
  // Translucent needles and fabric remain legible on backlit portions.
  m.emissiveNode=albedo.mul(scatter)
  m.outputNode=Fn(()=>{
    if(pine)farTree()
    const rgb=output.rgb.mul(a.cloudLight(p).toVarying('vCanopyLight'))
    if(!plants)return vec4(a.aerial(rgb,p),output.a)
    const forward=pow(saturate(dot(normalize(p.sub(a.eye)),a.sun)),4)
    const ex=attribute('bend','float')
    const scatter=smoothstep(.22,.91,ex).mul(smoothstep(.36,.86,tile.a).oneMinus().add(.42))
    const facing=dot(normalWorldGeometry,a.sun).abs()
    // Approximate light transmitted through thin blades and needle tips.
    // Opacity is the thickness proxy, and the base of a branch stays dark.
    const thin=saturate(tile.a.oneMinus().mul(1.67).add(.21)).mul(smoothstep(.07,.79,ex))
    const back=dot(normalWorldGeometry,a.sun).negate().mul(.48).add(.52)
    const warm=albedo.mul(vec3(1.76,1.27,.53)).mul(thin.mul(back).mul(forward.mul(1.4).add(.48)))
    if(!pine)return vec4(a.aerial(rgb.add(warm),p),output.a)
    const sunEdge=albedo.mul(vec3(1.56,1.37,.78)).mul(scatter.mul(facing.mul(.65).add(.39)).add(forward.mul(1.07))).add(warm)
    const needles=rgb.mul(vec3(.68,.82,1.02)).add(vec3(.002,.009,.014)).add(sunEdge)
    return vec4(a.aerial(needles,p),output.a)
  })()
  return m
}
function outcrop(tex,a){
  const m=model({roughness:.79})
  const parent=attribute('parentRock','vec4'),coarse=attribute('parentNormal','vec3')
  const basis=attribute('stoneBasis','vec4'),size=attribute('stoneScale','vec2')
  const weight=size.y
  m.positionNode=Fn(()=>{
    const offset=parent.xyz.sub(positionGeometry).mul(weight.oneMinus())
    return positionLocal.add(vec3(dot(offset.xz,basis.xz),offset.y.mul(size.x),dot(offset.xz,basis.yw)))
  })()
  const bed=normalize(Fn(()=>{
    const n=mix(coarse,attribute('normal','vec3'),weight)
    const x=basis.xy.div(dot(basis.xy,basis.xy)),z=basis.zw.div(dot(basis.zw,basis.zw))
    const horizontal=x.mul(n.x).add(z.mul(n.z))
    return vec3(horizontal.x,n.y.div(size.x),horizontal.y)
  })().toVarying('vRockNormal'))
  const occlusion=mix(vec3(1,.983,.974).mul(parent.w),variation,weight).toVarying('vRockAO')
  const p=positionWorld
  const face=normalize(p.dFdx().cross(p.dFdy()))
  const facet=select(dot(bed,face).lessThan(0),face.negate(),face)
  const n=normalize(mix(bed,facet,.35))
  const w=pow(abs(n),vec3(5)),f=w.div(max(.0001,w.x.add(w.y).add(w.z)))
  const coord=p.mul(.222)
  const tile=(map,st)=>texture(map,st).bias(-.86).rgb
  const g=tile(tex.gneiss,coord.zy).mul(f.x).add(tile(tex.gneiss,coord.xz).mul(f.y)).add(tile(tex.gneiss,coord.xy).mul(f.z))
  const grit=texturedRock(tex)(p,n,float(1.12))
  const cracks=tex['gneiss-xy']
  const grad=st=>tile(cracks,st).rg.mul(2).sub(1)
  const sx=grad(coord.zy),sy=grad(coord.xz),sz=grad(coord.xy)
  const dent=vec3(0,sx.y,sx.x).mul(f.x).add(vec3(sy.x,0,sy.y).mul(f.y)).add(vec3(sz.xy,0).mul(f.z))
  const stone=normalize(n.add(dent.mul(.92)))
  const moss=texture(tex.floor,p.xz.mul(.46)).rgb
  const mossLine=smoothstep(.59,.91,n.y).mul(smoothstep(.065,.19,moss.g.sub(g.r.mul(.11)))).mul(.83)
  const mineral=g.mul(grit.mul(1.89).add(.51)).mul(vec3(.73,.85,1.06))
  const fracture=smoothstep(.047,.23,g.g).mul(.47).add(.61)
  // Spray darkens the lower facets. A broken capillary fringe reaches up
  // the grain, while the saturated band next to the water catches glints.
  const plane=attribute('waterline','vec3')
  const height=p.y.sub(dot(p.xz,plane.xy).add(plane.z)).toVarying('vRockClearance')
  const damp=smoothstep(.04,.48,height.add(g.g.mul(.59)).sub(grit.r.mul(.42))).oneMinus()
  m.colorNode=mix(mineral.mul(fracture),moss.mul(.73),mossLine.mul(damp.oneMinus()))
    .mul(occlusion).mul(mix(vec3(1),vec3(.33,.39,.45),damp))
  m.roughnessNode=mix(clamp(grit.r.mul(.61).add(.609),.58,.95),float(.215).add(smoothstep(.01,.19,height.negate()).mul(.58)),damp)
  m.normalNode=viewNormal(stone)
  const ambient=vec3(.004,.007,.014).mul(occlusion)
  m.outputNode=Fn(()=>vec4(a.aerial(output.rgb.mul(a.cloudLight(p).toVarying('vStoneLight')).add(ambient),p),
    immersion(height,normalize(p.sub(a.eye)),a.eye,tex.river)))()
  return m
}
function barkMaterial(tex,a){
  const m=model({roughness:.925})
  const tile=texture(tex.bark,uv()).rgb,height=texture(tex['bark-xy'],uv()).rg.mul(2).sub(1)
  const n=normalWorldGeometry,bump=vec3(n.z.mul(height.x),height.y,n.x.negate().mul(height.x))
  const p=positionWorld
  m.colorNode=tile.mul(variation).mul(vec3(.85,.89,.92))
  m.normalNode=viewNormal(normalize(n.add(bump.mul(.41))))
  m.outputNode=Fn(()=>{
    farTree()
    return vec4(a.aerial(output.rgb.mul(a.cloudLight(p).toVarying('vTrunkLight')),p),1)
  })()
  return m
}
export function gpuMaterials(tex,a,reflections){
  const granite=texturedRock(tex),hill=hillside(tex)
  const slope=model()
  slope.colorNode=hill(positionWorld,normalWorldGeometry,variation.g,positionWorld.dFdx(),positionWorld.dFdy(),variation.b).mul(variation.r)
  slope.roughnessNode=max(smoothstep(-.04,.4,variation.b).mul(.45).add(.43),
    smoothstep(.01,.19,variation.b.negate()).mul(.86))
  slope.outputNode=Fn(()=>vec4(a.aerial(output.rgb.mul(a.cloudLight(positionWorld)),positionWorld),
    immersion(variation.b,normalize(positionWorld.sub(a.eye)),a.eye,tex.river)))()
  const m={road:ground(tex,a,reflections,hill),massif:massif(tex,a,granite),slope,
    rock:outcrop(tex,a),bark:barkMaterial(tex,a)}
  for(const name of ['bough','grass','flag','board','post','gate','finish'])m[name]=propMat(name,tex[name==='grass'?'flora':name],a)
  // These static meshes carry sun, sky, amber lamp pools and occlusion
  // in linear vertex colour. Cloud attenuation varies on a much larger scale.
  // The deck is a shadow receiver. Keep the plank texture in the same
  // physical lighting path as the rider so the rubber and boots touch it.
  const wood=m.timber=model()
  const boards=texture(tex.timber,uv()).rgb
  wood.colorNode=boards.mul(variation).mul(1.17)
  wood.roughnessNode=clamp(boards.r.mul(.46).add(.53),.53,.92)
  wood.outputNode=Fn(()=>{
    const light=a.cloudLight(positionWorld).toVarying('vTimberCloud')
    return vec4(a.aerial(output.rgb.mul(a.contact(positionWorld)).mul(light),positionWorld),1)
  })()
  // The rock bridge uses world-space gneiss at the same scale as the
  // boulders at its feet. Its baked occlusion stays in the vertex color.
  const arch=m.arch=model()
  arch.fragmentNode=Fn(()=>{
    const p=positionWorld,n=normalWorldGeometry
    const w=pow(abs(n),vec3(4)),f=w.div(max(.0001,w.x.add(w.y).add(w.z)))
    const q=p.mul(.222)
    const strata=texture(tex.gneiss,q.zy).rgb.mul(f.x).add(texture(tex.gneiss,q.xz).rgb.mul(f.y))
      .add(texture(tex.gneiss,q.xy).rgb.mul(f.z))
    const grain=texture(tex.rock,vec2(p.x.mul(1.12).add(p.z.mul(.82)),p.y.mul(1.12).sub(p.x.mul(.16)))).rgb
    const layer=strata.mul(grain.mul(1.79).add(.54)).mul(vec3(.81,.92,1.08))
    const moss=texture(tex.floor,p.xz.mul(.46)).rgb
    const cover=smoothstep(.57,.89,n.y).mul(smoothstep(.061,.18,moss.g.sub(strata.r.mul(.11))))
    const beam=a.cloudLight(p).toVarying('vArchShade')
    const shaded=mix(layer,moss,cover.mul(.84)).mul(variation).mul(beam)
    return vec4(a.aerial(shaded,p),1)
  })()
  for(const name of ['masonry','iron']){
    const material=m[name]=model()
    const map=name==='masonry'?tex.gneiss:tex.iron
    material.fragmentNode=Fn(()=>{
      const light=a.cloudLight(positionWorld).toVarying('vStructureCloud')
      const sample=texture(map,uv()).rgb
      const surface=sample.mul(variation)
      const shaded=surface.mul(light.mul(.66).add(.34)).mul(name==='masonry'?1.32:1.19).toVar()
      if(name==='iron'){
        const view=normalize(positionWorld.sub(a.eye))
        const r=reflect(view,normalWorldGeometry)
        const grazing=pow(abs(dot(normalWorldGeometry,view)).oneMinus().clamp(),4)
        const gloss=smoothstep(.35,.91,sample.r)
        const inSky=smoothstep(-.25,.48,r.y)
        const window=positionWorld.y.greaterThan(-185)
        const glint=pow(saturate(dot(r,a.sun)),54).mul(.81)
        const coat=vec3(.11,.18,.27).mul(inSky.mul(grazing.add(.047))).add(vec3(1,.66,.41).mul(glint))
        shaded.addAssign(coat.mul(gloss).mul(select(window,float(1),float(.19))))
      }
      return vec4(a.aerial(shaded,positionWorld),1)
    })()
  }
  for(const name in m){
    m[name].name=name
    if(!['massif','slope'].includes(name))m[name].receivedShadowNode=Fn(([shadow])=>mix(float(1),shadow,a.receive(positionWorld)))
  }
  return m
}
