import * as T from 'three/webgpu'
import {Fn,If,attribute,uv,positionGeometry,cameraWorldMatrix,cos,sin,vec2,vec3,vec4,texture,dot,mix,saturate,smoothstep,abs} from 'three/tsl'
import {STRIDE,DUST_LIMIT} from './dust.js'

// One depth-tested batch. Its centres remain in world space. Only the local
// scattering lobes face the lens, so clouds and grit move behind the rider.
export function airLight(scene,a,stage){
  const plane=new T.PlaneGeometry(2,2)
  const geometry=new T.InstancedBufferGeometry()
  geometry.index=plane.index
  Object.assign(geometry.attributes,plane.attributes)
  const packed=new T.InstancedInterleavedBuffer(stage.buffer,STRIDE)
  packed.setUsage(T.DynamicDrawUsage)
  for(const [name,index] of [['particle',0],['ellipse',4],['particleColor',8]]){
    geometry.setAttribute(name,new T.InterleavedBufferAttribute(packed,4,index))
  }
  const m=new T.MeshStandardNodeMaterial({depthTest:true,depthWrite:false,transparent:true,fog:false})
  const origin=attribute('particle','vec4'),ellipse=attribute('ellipse','vec4')
  const color=attribute('particleColor','vec4')
  m.positionNode=Fn(()=>{
    const c=cos(ellipse.z),s=sin(ellipse.z)
    const p=ellipse.xy.mul(positionGeometry.xy)
    const right=cameraWorldMatrix.element(0).xyz,up=cameraWorldMatrix.element(1).xyz
    return origin.xyz.add(right.mul(p.x.mul(c).sub(p.y.mul(s)))).add(up.mul(p.x.mul(s).add(p.y.mul(c))))
  })()
  m.fragmentNode=Fn(()=>{
    const q=uv().mul(2).sub(1),kind=ellipse.w,r2=dot(q,q)
    const t=saturate(r2.oneMinus()),opacity=color.a.toVar(),rgb=color.rgb.toVar()
    const seed=origin.w
    If(kind.lessThan(.5),()=>{
      const u=q.mul(.24).add(vec2(seed,seed.mul(3.47))).add(a.time.mul(.013))
      const noise=texture(a.weather,u).level(0)
      const density=noise.r.mul(.88).add(noise.g.mul(.47)).add(noise.b.mul(.12))
      opacity.mulAssign(saturate(density.mul(1.63).sub(.46)).mul(t).mul(t))
    }).ElseIf(kind.lessThan(1.5),()=>{
      opacity.mulAssign(t.mul(t).mul(.56).add(smoothstep(0,.29,r2).oneMinus().mul(.44)))
    }).ElseIf(kind.lessThan(2.5),()=>{
      const facet=q.x.mul(.53).add(q.y.mul(.82)).add(seed.sub(.5).mul(.31))
      const cut=smoothstep(.57,.72,abs(facet)).oneMinus()
      opacity.mulAssign(cut.mul(smoothstep(.61,.96,r2).oneMinus()))
      rgb.mulAssign(mix(vec3(.39,.48,.56),vec3(1.86,1.58,1.38),smoothstep(.07,.17,facet)))
    }).ElseIf(kind.lessThan(3.5),()=>{
      const edge=smoothstep(.37,.79,r2)
      opacity.mulAssign(t.mul(1.8).clamp())
      rgb.mulAssign(edge.mul(.55).add(.45))
      const glint=q.sub(vec2(-.26,.41))
      rgb.addAssign(smoothstep(0,.18,dot(glint,glint)).oneMinus().mul(1.69))
    }).ElseIf(kind.lessThan(4.5),()=>{
      const k=texture(a.weather,vec2(q.x.mul(.031).add(seed),q.y.mul(.42).add(a.time.mul(.012)))).level(0)
      const glimmer=saturate(k.r.mul(1.35).add(k.g.mul(.4)).sub(.22))
      opacity.mulAssign(t.mul(t).mul(glimmer))
    }).ElseIf(kind.lessThan(5.5),()=>{
      // Narrow blade, a slight bow and a single tapered tip.
      const axis=q.y.add(q.x.mul(q.x).mul(.26))
      const blade=abs(axis).add(smoothstep(-.35,1,q.x).mul(.63))
      opacity.mulAssign(smoothstep(.31,.79,blade).oneMinus().mul(t.mul(3).clamp()))
      rgb.mulAssign(smoothstep(-.27,.18,axis).mul(.55).add(.71))
    }).ElseIf(kind.lessThan(6.5),()=>{
      // Irregular clods with a wet facet and a broken, darker underside.
      const grain=texture(a.weather,q.mul(.021).add(vec2(seed,seed.mul(6.7)))).level(0).r.sub(.5)
      const edge=r2.add(abs(q.x.mul(.73).add(q.y).sub(seed.mul(.3))).mul(.39)).add(grain.mul(.91))
      opacity.mulAssign(smoothstep(.72,.89,edge).oneMinus())
      const lit=smoothstep(-.14,.28,q.y.sub(q.x.mul(.67)).add(grain.mul(1.64)))
      rgb.mulAssign(lit.mul(1.26).add(.34).add(grain.mul(.61)))
      const fleck=smoothstep(.49,.77,edge).mul(lit).mul(smoothstep(.07,.22,grain))
      rgb.addAssign(vec3(.29,.215,.142).mul(fleck))
    }).Else(()=>{
      // Transparent centre, a dark upper rim and a concentrated image
      // of the sky at the lower edge. No scene colour copy is needed.
      const v=q.sub(vec2(-.37,.46))
      const gleam=smoothstep(.002,.065,dot(v,v)).oneMinus()
      const rim=smoothstep(.36,.79,r2)
      const bright=smoothstep(.14,.73,q.y.negate().add(q.x.mul(.28)))
      rgb.assign(rgb.mul(bright.mul(1.79).add(.057)).add(gleam.mul(2.42)))
      opacity.mulAssign(saturate(rim.mul(.54).add(.045).add(gleam)).mul(smoothstep(.73,1,r2).oneMinus()))
    })
    return vec4(rgb,opacity)
  })()
  const mesh=new T.Mesh(geometry,m)
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=1800
  scene.add(mesh)
  return (warmup=false)=>{
    // Include this material in compileAsync even with no dust at the gate.
    mesh.visible=warmup||stage.count>0
    geometry.instanceCount=warmup?1:Math.min(stage.count,DUST_LIMIT)
    if(mesh.visible){
      packed.clearUpdateRanges()
      packed.addUpdateRange(0,geometry.instanceCount*STRIDE)
      packed.needsUpdate=true
    }
  }
}
