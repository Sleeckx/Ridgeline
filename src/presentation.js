// Assigning either canvas dimension clears its pixels, even if the dimension
// is unchanged. Coalesce requests and commit only when the camera is ready
// to submit a new frame, never at the end of the last one.
export function presentation(renderer){
  let width=1,height=1,committedW=0,committedH=0
  const budget=renderer.software?660000:1230000
  return {
    request(w,h,scale){
      if(!(w>0&&h>0&&scale>0))return
      const ratio=Math.min(scale,Math.sqrt(budget/(w*h)))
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
