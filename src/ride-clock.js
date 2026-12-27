// A foreground browser can deliver very sparse animation callbacks, even
// when an OffscreenCanvas worker is free. Keep input and physics moving in
// those gaps. Normal refresh rates and synchronous renderers use rAF alone.
export function rideClock(tick,host=window){
  const gap=90,period=1000/30
  let animation,timer,active=false,threaded=false,refresh,last
  function stop(){
    active=false
    if(animation!=null)host.cancelAnimationFrame(animation)
    if(timer!=null)host.clearTimeout(timer)
    timer=animation=null
  }
  function display(stamp){
    if(!active||host.document.hidden){stop();return}
    animation=host.requestAnimationFrame(display)
    // Both paths must use the same monotonic time source. An animation
    // timestamp can predate a timer which already advanced the simulation.
    refresh=threaded?host.performance.now():stamp
    // Let the game count even a refresh that coincides with a gap tick.
    last=refresh
    tick(last,true)
  }
  function check(){
    timer=null
    if(!active||host.document.hidden){stop();return}
    const now=host.performance.now()
    const due=Math.max(refresh+gap,last+period)
    timer=host.setTimeout(check,Math.ceil(due>now?due-now:period))
    if(now>=due){
      last=now
      tick(now,false)
    }
  }
  function start(worker){
    stop()
    active=true
    threaded=worker
    last=refresh=host.performance.now()
    animation=host.requestAnimationFrame(display)
    if(threaded)timer=host.setTimeout(check,gap)
    return last
  }
  return {start,stop}
}
