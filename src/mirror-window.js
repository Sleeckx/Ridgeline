// The water shader reads only the reflection of visible surface patches.
// Reuse the water grid's 4x4-cell boxes (already inflated for displacement).
// Keep the full-size texture and its original projection for sampling.
export function focusWater(target,camera,surfaces,frustum,projection,plane,range){
  const {width,height}=target
  let left=1,top=1,right=0,bottom=0
  const p=projection.elements
  for(const {mesh,blocks} of surfaces){
    if(!mesh.visible)continue
    for(const {box} of blocks){
      if(!frustum.intersectsBox(box))continue
      const {min,max}=box
      // Outside this slab the shader uses only its distant environment.
      const x0=min.x*plane.x,x1=max.x*plane.x,z0=min.z*plane.z,z1=max.z*plane.z
      if(Math.min(x0,x1)+min.y*plane.y+Math.min(z0,z1)+plane.w>range ||
         Math.max(x0,x1)+max.y*plane.y+Math.max(z0,z1)+plane.w< -range)continue
      // A perspective projection attains both extrema at box corners
      // while w stays positive. Fall back to the full view at the eye.
      for(let j=0;j<8;j++){
        const x=j&1?max.x:min.x, y=j&2?max.y:min.y, z=j&4?max.z:min.z
        const w=p[3]*x+p[7]*y+p[11]*z+p[15]
        if(w<=.01)return true
        const u=.5+.5*(p[0]*x+p[4]*y+p[8]*z+p[12])/w
        const v=.5-.5*(p[1]*x+p[5]*y+p[9]*z+p[13])/w
        left=Math.min(left,u);right=Math.max(right,u)
        top=Math.min(top,v);bottom=Math.max(bottom,v)
      }
    }
  }
  if(left>right || top>bottom)return false

  // Maximum waterMaterials ripple offset (.61 times the normal distortion)
  // plus a border for filtering, sample coverage and rounding. Three's
  // unified WebGPU/WebGL renderer takes target rectangles from the top left.
  const pad=range>1 ? .11 : .025
  const x=Math.max(0,Math.floor((left-pad)*width)-3)
  const y=Math.max(0,Math.floor((top-pad)*height)-3)
  const w=Math.min(width,Math.ceil((right+pad)*width)+3)-x
  const h=Math.min(height,Math.ceil((bottom+pad)*height)+3)-y
  if(w<=0 || h<=0)return false
  if(w===width && h===height)return true

  // Fit the mirror's frustum to the pixel rectangle too. This lets scene
  // and terrain culling reject whole objects. Pixel positions and the
  // oblique near plane remain unchanged, including for sloping rivers.
  target.viewport.set(x,y,w,h)
  target.scissor.copy(target.viewport)
  target.scissorTest=true
  const clip=camera.projectionMatrix.elements
  for(let i=0;i<16;i+=4){
    clip[i]=(width*clip[i]+(width-2*x-w)*clip[i+3])/w
    clip[i+1]=(height*clip[i+1]+(2*y+h-height)*clip[i+3])/h
  }
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return true
}
