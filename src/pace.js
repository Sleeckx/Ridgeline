// Measure completed frames, including asynchronous draws. Use the
// countdown to settle the opening resolution before handing control over.
const clip=(x,low,high)=>Math.max(low,Math.min(x,high))
export function paceControl(software,ceiling,remembered){
  const floor=Math.min(ceiling,software?.46:.78)
  const target=software?30:60
  const suitable=Number.isFinite(remembered)&&remembered>0
  let scale=clip(suitable?remembered:software?.55:1.24,floor,ceiling)
  let seconds=0,count=0,age=0,stable=0,settle=.12,bad=Infinity,good=0,launchTime=0,wasLaunch=false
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
      if(!(dt>0)||dt>.32){reset();return}
      if(settle>0){settle-=dt;return}
      if(launch!==wasLaunch){wasLaunch=launch;reset();good=0;stable=0}
      if(launch)launchTime+=dt
      age+=dt;seconds+=dt;count+=frames
      const window=launch?.33:age<4?.59:.88
      if(seconds<window)return
      const ratio=count/(seconds*target)
      const length=seconds
      reset()
      if(ratio<.86){
        stable=0
        // Discard one large mismatch quickly. Avoid six small reallocations
        // over the first several seconds on a fill-rate limited phone.
        bad=scale
        if(good>=scale)good=0
        if(good>0&&(launch||ratio>.69))return apply(good)
        return apply(scale*clip(Math.sqrt(ratio)*1.03,.72,.92))
      }
      if(ratio>.962){
        stable+=length
        good=scale
        const safe=Math.min(ceiling,bad*.965)
        if(launch&&!suitable&&launchTime<1.38&&stable>.32&&scale<safe){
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
