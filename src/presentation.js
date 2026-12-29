import {ultraPixels} from './pc-graphics.js'
// Set both dimensions together at the next draw so a resize never leaves
// a blank canvas between frames. The camera uses the actual CSS aspect.
export function presentation(renderer){
  let width=1,height=1,committedW=0,committedH=0
  return {
    request(w,h,scale,quality){
      if(!(w>0&&h>0&&scale>0))return
      // The software rasterizer owns fixed colour/depth and scanline buffers.
      // Let larger GPU displays use native HD and keep extra detail on High.
      const budget=renderer.software?660000:quality==='Ultra'?ultraPixels:Math.max(1230000,Math.min(w*h,scale>2?4194304:2359296))
      const side=renderer.software?4092:8192
      const ratio=Math.min(scale,Math.sqrt(budget/(w*h)),side/Math.max(w,h))
      width=Math.max(1,Math.round(w*ratio))
      height=Math.max(1,Math.round(h*ratio))
      if(width*height>budget)height=Math.max(1,Math.floor(budget/width))
      return ratio
    },
    get width(){return width},
    get height(){return height},
    commit(){
      if(width===committedW&&height===committedH)return false
      renderer.setSize(width,height,false)
      committedW=width;committedH=height
      return true
    }
  }
}
