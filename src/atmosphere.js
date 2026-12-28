import * as T from 'three/webgpu'
import {Fn,Loop,uniform,vec2,vec3,vec4,float,screenUV,texture,exp,normalize,atan,asin,cos,sin,clamp,smoothstep,pow,max,min,mix,select,dot,positionLocal,abs,sqrt,length,saturate} from 'three/tsl'
import {SUN} from './alps.js'
import {RAYLEIGH,OZONE,MIE,MIE_EXT,EARTH,ATMOSPHERE,SOLAR,LUT_SIZES,FOG_SCALE_HEIGHT,FOG_COLOR,FOG_DENSITY} from './climate.js'
import {WEATHER_RES} from './weather.js'
import {cloudLighting} from './cloud-light.js'

const pi=Math.PI
const betaR=vec3(...RAYLEIGH),betaO=vec3(...OZONE)
const airColumn=Fn(([h])=>{
  const height=max(0,h)
  return vec3(exp(height.div(-8)),exp(height.div(-1.2)),saturate(float(1).sub(abs(h.sub(25)).div(15))))
})
const extinction=Fn(([density])=>betaR.mul(density.x).add(density.y.mul(MIE_EXT)).add(betaO.mul(density.z)))
const heightAt=Fn(([h,mu,d])=>{
  const r=h.add(EARTH)
  return sqrt(r.mul(r).add(d.mul(d.add(r.mul(mu).mul(2))))).sub(EARTH)
})
const topDistance=Fn(([h,mu])=>{
  const r=h.add(EARTH),b=r.mul(mu)
  return sqrt(max(0,b.mul(b).add((EARTH+ATMOSPHERE)**2).sub(r.mul(r)))).sub(b)
})
// Quadratic altitude parameterization resolves the dense first kilometre of air.
const opticalUV=Fn(([h,mu])=>vec2(mu.mul(.5).add(.5),sqrt(saturate(h.div(ATMOSPHERE)))))
const atmosphereUV=Fn(([ray])=>vec2(atan(ray.x,ray.z.negate()).div(pi*2).add(.5),float(.5).sub(asin(clamp(ray.y,-1,1)).div(pi))))
function fragmentPass(size,name,shade){
  const target=new T.RenderTarget(...size,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false})
  target.texture.name=name
  const mat=new T.MeshStandardNodeMaterial({depthWrite:false,depthTest:false,fog:false})
  mat.name=name
  mat.fragmentNode=Fn(()=>vec4(shade(),1))()
  const quad=new T.QuadMesh(mat)
  return {target,render(renderer){
    const previous=renderer.getRenderTarget()
    try{renderer.setRenderTarget(target);quad.render(renderer)}
    finally{renderer.setRenderTarget(previous)}
  }}
}
// Sky radiance changes smoothly over the 320 metre descent. Store both
// endpoints before the countdown instead of marching 20 atmospheric steps
// for every sky texel on the frame the rider crosses an altitude boundary.
// Below -10 degrees the table has reached its constant ground colour.
const SKY_LOW=1.55,SKY_HIGH=1.97
const [skyWidth,skyHeight]=LUT_SIZES.skyView
const skyRows=Math.ceil(skyHeight*.56)+1
export function skyBlend(altitude){
  return Math.min(1,Math.max(0,(altitude-SKY_LOW)/(SKY_HIGH-SKY_LOW)))
}
function buildLUTs(renderer,sun){
  // Pass 1. Optical depth to space, integrating ozone absorption and extinction.
  const trans=fragmentPass(LUT_SIZES.transmittance,'Air transmittance',Fn(()=>{
    const mu=screenUV.x.mul(2).sub(1),h=screenUV.y.mul(screenUV.y).mul(ATMOSPHERE)
    const L=topDistance(h,mu).toVar(),tau=vec3(0).toVar()
    Loop(28,({i})=>{
      const t=float(i).add(.5).div(28)
      const alt=heightAt(h,mu,L.mul(t).mul(t))
      tau.addAssign(extinction(airColumn(alt)).mul(L).mul(2/28).mul(t))
    })
    const ground=mu.lessThan(sqrt(max(0,float(1).sub(pow(float(EARTH).div(h.add(EARTH)),2)))).negate())
    return select(ground,vec3(0),exp(tau.negate()))
  }))
  trans.render(renderer)
  const air=Fn(([h,mu])=>texture(trans.target.texture,opticalUV(h,mu)).level(0).rgb)
  // Pass 2. Integrate the sphere in equal-solid-angle strata. Sum later bounces
  // as a converging geometric series, including Lambertian ground return.
  const multi=fragmentPass(LUT_SIZES.multiScatter,'Atmospheric multiple scattering',Fn(()=>{
    const muS=screenUV.x.mul(2).sub(1),h=screenUV.y.mul(screenUV.y).mul(ATMOSPHERE)
    const scattered=vec3(0).toVar(),escaped=vec3(0).toVar()
    Loop(12,({i})=>{
      const mu=float(i).add(.5).div(6).sub(1).toVar()
      const transmittance=air(h,mu)
      const probeHeight=clamp(h.add(mu.mul(5)),0,ATMOSPHERE)
      const direct=air(probeHeight,muS)
      const albedo=select(mu.lessThan(0),vec3(.18,.17,.15).mul(max(0,muS)),vec3(0))
      scattered.addAssign(transmittance.oneMinus().mul(direct).mul(albedo.add(.38)))
      escaped.addAssign(transmittance)
    })
    const fraction=clamp(escaped.div(12).oneMinus().mul(.68),0,.87)
    return scattered.div(12*4*pi).div(fraction.oneMinus())
  }))
  multi.render(renderer)
  // Pass 3. Two stacked strips preserve the original angular resolution.
  const view=fragmentPass([skyWidth,skyRows*2],'Eagle Pass sky radiance',Fn(()=>{
    const upper=screenUV.y.greaterThanEqual(.5)
    const altitude=select(upper,float(SKY_HIGH),float(SKY_LOW))
    const latitude=screenUV.y.sub(select(upper,.5,0)).mul(2*skyRows/skyHeight)
    const az=screenUV.x.sub(.5).mul(2*pi),el=float(.5).sub(latitude).mul(pi)
    const dir=vec3(sin(az).mul(cos(el)),sin(el),cos(az).negate().mul(cos(el)))
    const mu=max(.0,dir.y).toVar(),muS=clamp(dot(dir,sun),-1,1).toVar()
    const L=topDistance(altitude,mu).toVar()
    const rayleigh=muS.mul(muS).add(1).mul(.0596831)
    const g=.813,mie=float((1-g*g)*.0795775).div(pow(float(1+g*g).sub(muS.mul(2*g)),1.5))
    const color=vec3(0).toVar(),Tsun=vec3(1).toVar()
    Loop(20,({i})=>{
      const t=float(i).add(.5).div(20),d=L.mul(t).mul(t)
      const alt=heightAt(altitude,mu,d).toVar()
      const towardsSun=altitude.add(EARTH).mul(sun.y).add(d.mul(muS)).div(alt.add(EARTH))
      const op=airColumn(alt).toVar(),k=extinction(op).toVar()
      const dT=exp(k.mul(L).mul(t).mul(-2/20))
      const single=betaR.mul(op.x).mul(rayleigh).add(op.y.mul(MIE).mul(mie)).mul(air(alt,towardsSun))
      const multiple=texture(multi.target.texture,opticalUV(alt,towardsSun)).level(0).rgb.mul(betaR.mul(op.x).add(op.y.mul(MIE)))
      color.addAssign(Tsun.mul(single.add(multiple)).mul(SOLAR).mul(dT.oneMinus()).div(max(k,vec3(.0000001))))
      Tsun.mulAssign(dT)
    })
    const sky=color.mul(vec3(.81,.94,1.08)).add(vec3(.008,.014,.025))
    return mix(vec3(.055,.058,.061),sky,smoothstep(-.16,.014,dir.y))
  }))
  view.target.texture.wrapS=T.RepeatWrapping
  view.render(renderer)
  return {trans,multi,view}
}
export function createAtmosphere(renderer,scene,noise,volume){
  const sun=uniform(new T.Vector3(...SUN)),eye=uniform(new T.Vector3(0,1.52,0)),time=uniform(0)
  const skyWeight=uniform(skyBlend(1.92152)),fog=uniform(new T.Vector3(...FOG_COLOR)),density=uniform(FOG_DENSITY),localHaze=uniform(.00072)
  const wind=uniform(new T.Vector2(.68,.24)),cloudOffset=uniform(new T.Vector2())
  const bike=uniform(new T.Vector4()),boot=uniform(new T.Vector3()),contactWeight=uniform(0),machineLight=uniform(1)
  const tyreTrail=uniform(new T.Vector4())
  const contact=Fn(([point])=>{
    const offset=point.xz.sub(bike.xy)
    const along=abs(dot(offset,vec2(bike.z,bike.w.negate())))
    const across=dot(offset,bike.wz)
    const tyre=vec2(across.mul(5.85),along.sub(.718).mul(3.43))
    const chassis=vec2(across.mul(1.54),along.mul(.72))
    const toe=point.xz.sub(boot.xy).mul(5.65)
    const ao=saturate(dot(chassis,chassis)).oneMinus().mul(.408)
      .add(saturate(dot(tyre,tyre)).oneMinus().mul(.614))
      .add(saturate(dot(toe,toe)).oneMinus().mul(boot.z).mul(.59))
    return saturate(contactWeight.mul(ao)).oneMinus()
  })
  // Build the sky with the same renderer state used at the first altitude
  // update. Changing shadow mode afterwards invalidates Three's pipeline.
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const tables=buildLUTs(renderer,sun)
  const weather=new T.DataTexture(noise,WEATHER_RES,WEATHER_RES,T.RGBAFormat)
  weather.wrapS=weather.wrapT=T.RepeatWrapping
  weather.magFilter=weather.minFilter=T.LinearFilter
  weather.needsUpdate=true
  const clouds=cloudLighting(weather,eye,sun,cloudOffset,time,volume)
  const {cloudLight,cirrus,scatter}=clouds
  const skyRadiance=Fn(([ray])=>{
    const uv=atmosphereUV(ray)
    // Clamp to texel centres so hardware filtering cannot cross the seam.
    const v=clamp(uv.y.mul(skyHeight),.5,skyRows-.5).div(2*skyRows)
    const table=tables.view.target.texture
    const low=texture(table,vec2(uv.x,v)).level(0).rgb
    const high=texture(table,vec2(uv.x,v.add(.5))).level(0).rgb
    return mix(low,high,skyWeight)
  })
  const reflectedSky=Fn(([ray])=>clouds.cloudMirror(skyRadiance(ray),ray))
  const sky=Fn(([ray])=>{
    const mu=clamp(dot(ray,sun),0,1)
    const a=skyRadiance(ray)
    const veil=cirrus(eye,ray).mul(.24).mul(smoothstep(.03,.16,ray.y))
    const glow=pow(mu,28).mul(.58).add(pow(mu,380).mul(1.58)).add(pow(mu,1800).mul(1.8))
    const disk=smoothstep(.99993,.999983,mu).mul(41)
    const light=vec3(1,.71,.378)
    const clear=a.mul(vec3(.72,.79,.92)).add(vec3(.5,.2,.060).mul(smoothstep(.0,.42,ray.y).oneMinus()))
    const back=mix(clear,vec3(1.39,1.07,.886),veil).add(light.mul(glow.add(disk)).mul(veil.oneMinus()))
    return scatter(back,ray,float(20000))
  })
  // One shared optical-distance function for every world material. The local
  // term saturates past the tree line. Fog becomes thinner high on the peaks.
  const aerial=Fn(([rgb,pos])=>{
    const delta=pos.sub(eye),d=length(delta)
    const air=exp(clamp(pos.y.add(eye.y).mul(-.5/FOG_SCALE_HEIGHT),-2,1.8))
    const optical=d.mul(air).mul(density).add(min(d,180).mul(localHaze))
    const transmission=exp(optical.negate())
    const forward=pow(saturate(dot(normalize(delta),sun)),15)
    const inscatter=fog.add(vec3(.187,.114,.044).mul(forward))
    return mix(inscatter,rgb,transmission)
  })
  const domeMat=new T.MeshStandardNodeMaterial({side:T.BackSide,depthWrite:false,fog:false})
  domeMat.fragmentNode=Fn(()=>vec4(sky(normalize(positionLocal)),1))()
  const surface=new T.SphereGeometry(1,40,24)
  const dome=new T.Mesh(surface,domeMat)
  dome.scale.setScalar(18500);dome.renderOrder=980;dome.frustumCulled=false
  scene.add(dome)
  const skyScene=new T.Scene(),capture=new T.Mesh(surface,domeMat)
  capture.scale.setScalar(12);skyScene.add(capture)
  const pmrem=new T.PMREMGenerator(renderer)
  let env=null,lastEnv=-Infinity
  function captureSky(time){
    env=pmrem.fromScene(skyScene,0,.1,45,{size:256,renderTarget:env})
    scene.environment=env.texture
    lastEnv=time
  }
  captureSky(0)
  // A low west sun and a cooler, softer skylight. Keep light bouncing
  // into the shaded side of the rider and the cutting.
  scene.environmentIntensity=.374
  const key=new T.DirectionalLight(0xffc894,7.53)
  key.position.copy(sun.value).multiplyScalar(7000)
  const ambient=new T.HemisphereLight(0xabcfff,0x80644e,.425)
  key.castShadow=true
  const shadow=key.shadow
  Object.assign(shadow.camera,{left:-21,right:21,bottom:-12,top:12,near:.1,far:144})
  shadow.camera.layers.set(2)
  shadow.mapSize.set(960,640)
  shadow.filterNode=Fn(({depthTexture,shadowCoord})=>texture(depthTexture,shadowCoord.xy).compare(shadowCoord.z))
  shadow.autoUpdate=false
  shadow.normalBias=.017;shadow.bias=-.00011;shadow.radius=1.1
  shadow.intensity=.98
  const shadowPower=uniform(1),receiverPower=uniform(1)
  const nearShadow=Fn(([p])=>smoothstep(12,23,length(p.sub(eye))).oneMinus().mul(shadowPower))
  const receive=Fn(([p])=>smoothstep(12,23,length(p.sub(eye))).oneMinus().mul(receiverPower))
  const across=new T.Vector3(0,1,0).cross(sun.value).normalize()
  const upright=sun.value.clone().cross(across)
  const snapAxis=(point,axis,step)=>{
    const n=point.dot(axis)
    point.addScaledVector(axis,Math.round(n/step)*step-n)
  }
  scene.add(key,key.target,ambient)
  let lastShadow=-Infinity,lastPoint=new T.Vector3(1e6,0,0)
  const footprint={across,upright,center:key.target.position,camera:shadow.camera}
  // Select the light's view before packing the instances. On frames that
  // reuse the shadow map there is no need to build a caster list at all.
  function shadowPass(position,yaw,stamp,quality,rider){
    shadowPower.value=quality==='Speed'?0:1
    const riderShadow=rider&&!shadowPower.value
    receiverPower.value=shadowPower.value||Number(riderShadow)
    shadow.intensity=shadowPower.value?.98:riderShadow?.89:0
    if((shadowPower.value||riderShadow)&&(rider||position.distanceToSquared(lastPoint)>22||stamp-lastShadow>.35||stamp<lastShadow)){
      const target=key.target.position.set(position.x+Math.sin(yaw)*8.5,position.y-.6,position.z-Math.cos(yaw)*8.5)
      // Stabilize the shadow grid as the camera travels over the contact patch.
      snapAxis(target,across,42/960)
      snapAxis(target,upright,24/640)
      key.position.copy(target).addScaledVector(sun.value,72)
      shadow.needsUpdate=true
      lastShadow=stamp;lastPoint.copy(position)
    }
    return shadow.needsUpdate&&shadowPower.value?footprint:null
  }
  function update(snap,rest,pressure=0){
    clouds.samples.value=snap.quality==='High'?72:snap.quality==='Speed'?28:Math.round(44-16*pressure)
    bike.value.fromArray(snap.bikeContact)
    tyreTrail.value.fromArray(snap.tyreTrail)
    boot.value.fromArray(snap.bootContact)
    contactWeight.value=snap.contactWeight;machineLight.value=snap.machineLight
    time.value=snap.time;eye.value.fromArray(snap.eye);dome.position.copy(eye.value)
    wind.value.fromArray(snap.wind);cloudOffset.value.fromArray(snap.cloudOffset)
    density.value=snap.valleyFogDensity;localHaze.value=snap.localHaze
    skyWeight.value=skyBlend(snap.skyAltitudeKm)
    // Prefilter off the racing hot path. The live dome and direct wet reflections
    // animate every frame. Reuse the same cubemap and its mip storage.
    if(rest&&snap.time-lastEnv>24)captureSky(snap.time)
  }
  return {sun,eye,time,wind,bike,tyreTrail,contact,machineLight,nearShadow,receive,aerial,sky,skyRadiance,reflectedSky,cloudLight,scatter,weather,dome,shadowPass,update,tables,environment:env}
}
