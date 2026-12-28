import * as T from 'three/webgpu'
import {Fn,If,uniform,texture,screenUV,screenSize,vec2,vec3,vec4,dot,max,min,abs,select,mix,saturate} from 'three/tsl'

// Measure an edge in RGB. A red bridge against blue sky can have almost
// identical luminance on both sides. A luma threshold misses that cable.
function coverage(image,reach){
  return Fn(()=>{
    const pixel=vec2(1).div(screenSize)
    const tap=offset=>texture(image,screenUV.add(offset.mul(pixel))).level(0).rgb.toVar()
    const c=texture(image,screenUV).level(0).rgb.toVar()
    const w=tap(vec2(-1,0)),e=tap(vec2(1,0)),n=tap(vec2(0,-1)),s=tap(vec2(0,1))
    const distance=q=>{const d=q.sub(c);return dot(d,d)}
    const left=distance(w),right=distance(e),up=distance(n),down=distance(s)
    const x=max(left,right),y=max(up,down),strength=max(x,y)
    const high=max(max(w,e),max(n,s)).max(c)
    const threshold=max(high.x,max(high.y,high.z)).mul(.152).add(.014)
    const result=c.toVar()
    If(strength.greaterThan(threshold.mul(threshold)),()=>{
      const vertical=x.greaterThanEqual(y)
      const normal=select(vertical,vec2(select(left.greaterThan(right),-1,1),0),
        vec2(0,select(up.greaterThan(down),-1,1)))
      const along=normal.yx
      const side=select(vertical,select(left.greaterThan(right),w,e),select(up.greaterThan(down),n,s))
      const delta=side.sub(c),mid=c.add(side).mul(.5)
      const axis=delta.div(max(strength,.00001))
      // Bilinear probes straddle the boundary. An aligned, straight edge
      // returns its midpoint on both sides and stays pixel sharp.
      const end=t=>dot(tap(normal.mul(.5).add(along.mul(t))).sub(mid),axis)
      const plus=end(1),minus=end(-1)
      const weight=saturate(max(plus,minus).mul(2)).mul(.345).toVar()
      If(reach.greaterThan(1),()=>{
        const extent=max(end(3).sub(abs(plus)),end(-3).sub(abs(minus)))
        weight.assign(max(weight,saturate(extent.mul(2)).mul(.224)))
        If(reach.greaterThan(3),()=>{
          const tail=max(end(6).sub(abs(plus)),end(-6).sub(abs(minus)))
          weight.assign(max(weight,saturate(tail.mul(2)).mul(.114)))
        })
      })
      // Preserve very thin geometry and subpixel highlights. Limit the
      // correction when both opposite neighbours disagree with the centre.
      const thin=saturate(max(min(left,right),min(up,down)).div(strength))
      const amount=mix(weight,min(.21,weight.add(.077)),thin)
        .mul(saturate(strength.div(threshold.mul(threshold)).sub(1).mul(.45)))
      const blended=mix(max(c,vec3(0)).sqrt(),max(side,vec3(0)).sqrt(),amount)
      result.assign(blended.mul(blended))
    })
    return vec4(result,1)
  })()
}

// Replace the normal HDR-to-display blit with one that also reconstructs
// edge coverage. No MSAA attachments, history buffers or extra scene pass.
export function sceneOutput(renderer,scene,camera,output){
  const target=new T.RenderTarget(1,1,{type:T.HalfFloatType,colorSpace:T.ColorManagement.workingColorSpace,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false})
  const reach=uniform(3)
  const display=new T.RenderPipeline(renderer,coverage(target.texture,reach))
  function bind(){
    target.setSize(output.width,output.height)
    renderer.setRenderTarget(target)
  }
  return {
    async compile(){
      bind()
      try{await renderer.compileAsync(scene,camera)}
      finally{renderer.setRenderTarget(null)}
    },
    draw(quality,pressure){
      reach.value=quality==='High'||quality==='Auto'&&pressure<.28?6:quality==='Speed'||pressure>.81?1:3
      bind()
      try{renderer.render(scene,camera)}
      finally{renderer.setRenderTarget(null)}
      display.render()
    }
  }
}
