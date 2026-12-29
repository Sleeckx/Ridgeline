import {steamVolume} from './steam.js'
import {GALLERY as gallery} from '../course.js'
// Use the runtime's own Three/TSL instance so all texture bindings, nodes
// and the main scene's shadow atlas belong to the same renderer.
import {
  QuadMesh, Loop, NodeMaterial, Ca as RenderTarget, Da as Matrix4,
  qa as HalfFloatType, pa as LinearFilter, za as ColorManagement,
  db as Fn, jb as uniform, Nb as texture, Fb as screenUV, Db as screenSize,
  fb as float, gb as vec2, hb as vec3, ib as vec4, vb as dot, rb as length,
  Ab as smoothstep, tb as max, sb as min, mb as fract,
  k as smooth, xa as Vector3, Ga as Color
} from './landscape.js'

// Integrate direct sunlight only through air between the lens and the
// first visible surface. The shadow map already contains the moving trees,
// gallery pillars, roof, braces and rider from this same frame.
export function lightShafts(renderer,camera,atmosphere,sceneDepth,coverage=0,extent){
  const target=new RenderTarget(1,1,{
    type:HalfFloatType,colorSpace:ColorManagement.workingColorSpace,
    minFilter:LinearFilter,magFilter:LinearFilter,generateMipmaps:false,
    depthBuffer:false
  })
  target.texture.name='Sunlit mist'
  const material=new NodeMaterial()
  material.depthTest=material.depthWrite=material.toneMapped=material.fog=false
  const quad=new QuadMesh(material)
  const inverseProjection=uniform(new Matrix4())
  const viewToShadow=uniform(new Matrix4())
  const sunView=uniform(new Vector3())
  const clearColor=new Color()
  const reach=uniform(42),density=uniform(0),bias=uniform(0)
  const steam=atmosphere.steam?.length?steamVolume(atmosphere.steam):null
  const samples=40
  let shadowTex,blank=false

  function makeShader(depth){
    shadowTex=texture(depth)
    const zeroToOne=renderer.backend.isWebGPUBackend||renderer.reversedDepthBuffer
    return Fn(()=>{
      // screenUV is top-left on both backends. Only WebGL needs to remap Z.
      // WebGL resolves depth on target switch. WebGPU stores depth per
      // sample. Stop shafts at the nearest occluder to avoid leaking light
      // around roof timbers, treetops and other narrow silhouettes.
      const depthUV=extent ? min(screenUV.mul(extent.xy),extent.xy.sub(extent.zw)) : screenUV
      let z
      if(coverage>1 && renderer.backend.isWebGPUBackend){
        const depthAt=texture(sceneDepth)
        const uv=depthUV.mul(depthAt.size()).floor()
        const sample=i=>depthAt.load(uv).level(i).x
        const closest=renderer.reversedDepthBuffer?max:min
        z=closest(closest(sample(0),sample(1)),closest(sample(2),sample(3)))
      }else z=texture(sceneDepth,depthUV).level(0).x
      const clip=vec4(screenUV.x.mul(2).sub(1),screenUV.y.mul(-2).add(1),
        zeroToOne?z:z.mul(2).sub(1),1)
      const point=inverseProjection.mul(clip).toVar()
      const magnitude=length(point.xyz).toVar()
      const ray=point.xyz.div(max(magnitude,1e-6)).toVar()
      const surface=magnitude.div(max(point.w,1e-6)).toVar()
      const distance=min(reach,surface).toVar()
      const step=distance.div(samples).toVar()

      // A stable substep offset breaks up slice bands without temporal noise.
      const pixel=screenUV.mul(screenSize).floor()
      const offset=fract(fract(dot(pixel,vec2(.06711056,.00583715))).mul(52.982))
      // The sun projection is orthographic. Compute the shadow-space ray
      // once and advance affinely rather than transforming every sample.
      const delta=viewToShadow.mul(vec4(ray.mul(step),0)).xyz.toVar()
      const pos=viewToShadow.mul(vec4(0,0,0,1)).xyz.add(delta.mul(offset)).toVar()
      const fog=float(0).toVar()
      const dr=step.mul(.025).toVar()
      const opticalDepth=offset.mul(dr).toVar()
      Loop(samples,()=>{
        const edge=pos.sub(.5).abs()
        const inside=smoothstep(.424,.498,max(max(edge.x,edge.y),edge.z)).oneMinus()
        // LightShadow.matrix already maps XYZ into [0,1]. Match ShadowNode's
        // Y convention and use the atlas comparison sampler (hardware PCF).
        const visible=shadowTex.sample(vec2(pos.x,pos.y.oneMinus())).compare(pos.z.add(bias))
        fog.addAssign(visible.mul(inside).div(opticalDepth.add(1)))
        pos.addAssign(delta)
        opticalDepth.addAssign(dr)
      })
      const cosine=dot(ray,sunView).clamp(0,1)
      const phase=cosine.mul(cosine).mul(cosine).mul(1.34).add(.68)
      const shafts=vec3(1,.713,.396).mul(fog.mul(step).mul(density).mul(phase))
      if(!steam)return vec4(shafts,0)
      const mist=steam.shade(ray,surface,offset,sunView,d=>{
        const uv=viewToShadow.mul(vec4(ray.mul(d),1)).xyz.toVar()
        const edge=uv.sub(.5).abs()
        const fade=smoothstep(.43,.495,max(max(edge.x,edge.y),edge.z))
        const lit=shadowTex.sample(vec2(uv.x,uv.y.oneMinus())).compare(uv.z.add(bias))
        return lit.mul(fade.oneMinus()).add(fade)
      })
      return vec4(shafts.add(mist.rgb),mist.a)
    })()
  }

  function update(width,height,quality,snapshot){
    const mask=atmosphere.sunMask
    const depth=mask.shadowMap?.depthTexture
    const enabled=depth&&quality!=='Speed'&&snapshot
    if(!enabled&&blank)return
    const previous=renderer.getRenderTarget()
    try{
      if(!enabled){
        // Do not retain the previous preset's contribution when disabled.
        target.setSize(1,1)
        renderer.setRenderTarget(target)
        renderer.getClearColor(clearColor)
        const alpha=renderer.getClearAlpha()
        renderer.setClearColor(0,0)
        try{renderer.clear()}finally{renderer.setClearColor(clearColor,alpha)}
        blank=true
        return
      }
      blank=false
      if(!shadowTex){
        material.fragmentNode=makeShader(depth)
        material.needsUpdate=true
      }else if(shadowTex.value!==depth)shadowTex.value=depth
      const [start,end]=gallery,s=snapshot.station
      const tunnel=smooth(start-22,start,s)*(1-smooth(end-5,end+11,s))
      const ultra=quality==='Ultra',divisor=ultra?2:3
      target.setSize(Math.ceil(width/divisor),Math.ceil(height/divisor))
      steam?.update(camera,snapshot)
      inverseProjection.value.copy(camera.projectionMatrixInverse)
      viewToShadow.value.multiplyMatrices(mask.shadow.matrix,camera.matrixWorld)
      sunView.value.copy(atmosphere.sun.value).transformDirection(camera.matrixWorldInverse)
      bias.value=mask.shadow.bias*(renderer.reversedDepthBuffer?-1:1)
      reach.value=ultra?42-18*tunnel:20
      density.value=(snapshot.track?.0011:.00023)+.0049*(snapshot.forest||0)+.0088*tunnel
      renderer.setRenderTarget(target)
      quad.render(renderer)
    }finally{
      renderer.setRenderTarget(previous)
    }
  }
  return {texture:target.texture,update,dispose(){steam?.dispose();material.dispose();target.dispose()}}
}
