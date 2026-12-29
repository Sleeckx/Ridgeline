// Adapt only extra scene samples. Keep the display, water and both shadow
// targets at their selected resolution. No canvas resize, sleep or frame skip.
export function ultraBudget(){
  let enabled=false,level=0,pressure=0,relief=0,hold=0,gpu=0,age=0
  function reset(){
    level=pressure=relief=hold=gpu=age=0
  }
  function configure(on){
    enabled=on
    reset()
  }
  function sampleGPU(ms){
    // Expire sparse asynchronous results. In particular a late result
    // must not keep scaling down successive levels on its own.
    if(enabled&&ms>0&&ms<65){gpu=ms;age=12}
  }
  function sample(ms){
    if(!enabled || !(ms>0) || ms>65)return
    const cost=Math.max(ms,age>0?gpu:0)
    if(age>0)age--
    if(hold>0){hold--;return}
    // React before the 16.7 ms boundary. Ignore isolated compiles or
    // garbage collections. Recover slowly to keep edges stable in motion.
    pressure=cost>=14.7?pressure+1:Math.max(0,pressure-1)
    relief=cost<13.4?relief+1:cost<14.7?relief:Math.max(0,relief-3)
    if(pressure>=5 && level<2){
      level++
      pressure=relief=age=0
      hold=18
    }else if(relief>=60 && level>0){
      level--
      pressure=relief=age=0
      hold=30
    }
  }
  return {configure,sampleGPU,sample,reset,
    scale(selected,dpr){
      return Math.min(1,Math.max(1-level*.125,Math.max(1,dpr)/selected))
    }}
}

// The same texture is used at every level. Limit the raster area before
// drawing, then sample that exact subrectangle in the final AA resolve.
export function sceneViewport(target,scale,extent){
  const w=Math.round(target.width*scale),h=Math.round(target.height*scale)
  target.viewport.set(0,0,w,h)
  target.scissor.copy(target.viewport)
  target.scissorTest=w<target.width||h<target.height
  extent.set(w/target.width,h/target.height,.5/target.width,.5/target.height)
}
