// Measure completed frames, including asynchronous draws. Use the
// countdown to settle the opening resolution before handing control over.
const clip=(x,low,high)=>Math.max(low,Math.min(x,high))
export function openingScale(software,ceiling,remembered){
  const floor=Math.min(ceiling,software?.46:.78)
  const initial=Number.isFinite(remembered)&&remembered>0?remembered:software?.55:1.24
  return clip(initial,floor,ceiling)
}
export function paceControl(software,ceiling,remembered){
  const floor=Math.min(ceiling,software?.46:.78)
  // Resolution guidance only. Follow sustained faster frame delivery so
  // Auto doesn't trade a high-refresh display's smoothness for more pixels.
  let target=software?30:60
  const suitable=Number.isFinite(remembered)&&remembered>0
  let scale=openingScale(software,ceiling,remembered)
  let seconds=0,count=0,age=0,stable=0,settle=.12,bad=Infinity,good=0,launchTime=0,wasLaunch=false
  let probe=!suitable
  function reset(){
    seconds=0;count=0
  }
  function apply(next){
    const value=clip(Math.round(next*100)/100,floor,ceiling)
    reset()
    if(Math.abs(value-scale)<(value<scale?.015:.035))return
    scale=value;settle=.12;stable=0
    return scale
  }
  return {
    get scale(){return scale},
    resume(){settle=.14;reset()},
    sample(dt,frames,launch=false){
      if(!(dt>0)||dt>1){reset();return}
      if(settle>0){settle-=dt;return}
      if(launch!==wasLaunch){wasLaunch=launch;reset();good=0;stable=0}
      if(launch)launchTime+=dt
      age+=dt;seconds+=dt;count+=frames
      const window=launch?.33:age<4?.59:.88
      if(seconds<window)return
      const rate=count/seconds
      if(rate>target*1.1)target=rate
      const ratio=rate/target
      const length=seconds
      reset()
      if(ratio<.86){
        stable=0
        // Discard one large mismatch quickly. Avoid six small reallocations
        // over the first several seconds on a fill-rate limited phone.
        bad=scale
        if(good>=scale)good=0
        if(good>0&&(launch||ratio>.69)){
          if(launch)probe=false
          return apply(good)
        }
        return apply(scale*clip(Math.sqrt(ratio)*1.03,.72,.92))
      }
      if(ratio>.962){
        stable+=length
        good=scale
        const safe=Math.min(ceiling,bad*.965)
        if(launch&&probe&&launchTime<1.38&&stable>.32&&scale<safe){
          return apply(Math.min(scale*1.15,safe))
        }
        // Keep a known-good opening scale. Wait for prolonged spare capacity
        // before probing above it again on a different section of the course.
        if(!launch&&age>17&&stable>6){
          if(stable>15)bad=Infinity
          if(scale<Math.min(ceiling,bad*.955))return apply(Math.min(scale*1.05,bad*.955))
        }
      }else stable=0
    }
  }
}

// Worker submissions can outnumber finished images. Sample the difference
// on each animation tick, excluding work completed in menus or while paused.
export function frameCounter(renderer){
  let previous=renderer.completedFrames??0
  return ()=>{
    const total=renderer.completedFrames
    if(total==null)return 1
    const count=Math.max(0,total-previous)
    previous=total
    return count
  }
}
// Use a single measurement window for the race and the live tour. Count
// completed worker pictures even when a refresh presents an older frame.
export function fpsMeter(){
  let seconds=0,count=0,peak=0,peakMs=0,gap=0
  function reset(){seconds=count=peak=peakMs=gap=0}
  return {reset,get peakMs(){return peakMs},sample(dt,delivered){
    if(!Number.isFinite(dt)||dt<0||dt>3){reset();return}
    if(!dt)return
    gap+=dt
    if(delivered>0){peak=Math.max(peak,gap);gap=0}
    seconds+=dt;count+=delivered
    if(seconds<.65)return
    const fps=Math.round(count/seconds)
    peakMs=1000*Math.max(peak,gap)
    seconds=count=peak=0
    return fps
  }}
}
