import {frameScale} from './viewport.js'

// Keep the view independent of the fixed-step simulation. Drag distances are
// CSS pixels, so supersampling and desktop display scaling have no effect.
export function mouseLook(area,enabled,onGrab){
  let pointer,prevX,prevY,yaw=0,pitch=0,targetYaw=0,targetPitch=0
  function release(){
    const id=pointer
    pointer=undefined
    targetYaw=targetPitch=0
    if(id!==undefined&&area.hasPointerCapture(id))area.releasePointerCapture(id)
  }
  area.addEventListener('pointerdown',e=>{
    if(!enabled()||pointer!==undefined||e.button!==0||e.isPrimary===false)return
    area.setPointerCapture(e.pointerId)
    pointer=e.pointerId
    prevX=e.clientX;prevY=e.clientY
    targetYaw=yaw;targetPitch=pitch
    onGrab()
  })
  area.addEventListener('pointermove',e=>{
    if(e.pointerId!==pointer)return
    if(!(e.buttons&1)){release();return}
    const dx=(e.clientX-prevX)/Math.max(1,area.clientWidth)
    const dy=(e.clientY-prevY)/Math.max(1,area.clientHeight)
    prevX=e.clientX;prevY=e.clientY
    targetYaw=Math.max(-Math.PI,Math.min(Math.PI,targetYaw+dx*2*Math.PI))
    targetPitch=Math.max(-.72,Math.min(.83,targetPitch-dy*2.08))
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    area.addEventListener(name,e=>{if(e.pointerId===pointer)release()})
  }
  function step(dt){
    if(yaw===targetYaw&&pitch===targetPitch)return false
    const follow=1-Math.exp(-dt*(pointer===undefined?19:44))
    yaw+=(targetYaw-yaw)*follow
    pitch+=(targetPitch-pitch)*follow
    if(Math.abs(yaw-targetYaw)<.0003)yaw=targetYaw
    if(Math.abs(pitch-targetPitch)<.0003)pitch=targetPitch
    return true
  }
  return {
    step,release,reset(){release();yaw=pitch=0},
    get dragging(){return pointer!==undefined},
    get yaw(){return yaw},get pitch(){return pitch}
  }
}

// Move the bars and front wheel together, using the current vertical field
// of view. Avoid projecting them back into the frame when looking behind.
export function helmetPose(pose,camera,yaw,pitch){
  if(!yaw&&!pitch)return pose
  const frame=frameScale(camera.aspect,false)
  const focal=.5/Math.tan(camera.fov*Math.PI/360)
  const pan=Math.tan(Math.max(-1.48,Math.min(1.48,yaw)))*focal/frame.width
  const lift=Math.max(frame.bottom/frame.height+.075,Math.tan(pitch)*focal/frame.height)
  return [pose[0]-pan,pose[1]+lift,pose[2]]
}
