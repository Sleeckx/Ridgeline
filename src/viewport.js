// Camera-space distances are measured in viewport heights. The wheel, the
// textured GPU plane and the software overlay must all use the same pose.
export function frameScale(aspect,home){
  const narrow=aspect<=.542
  const width=Math.min(aspect*(home?1.22:narrow?1.15:1.10),home?1.13:1.07)
  const height=width*977/1610
  // Once the grips fit, lower the bars so the sleeves exit the bottom edge.
  const visible=Math.min(height-(home?0:narrow?.04:.07),home?.378:.331)
  return {width,height,bottom:visible-height}
}

// Retain the portrait lens. On a wider display use a gentler vertical
// angle while still revealing more of the course on both sides.
export function fitCamera(camera,external){
  const wide=Math.max(1,camera.aspect/.78)
  const zoom=Math.min(external?1.12:1.55,Math.pow(wide,external?.10:.35))
  camera.fov=Math.atan(Math.tan(camera.fov*Math.PI/360)/zoom)*360/Math.PI
}

export function fitBike(element,viewport,home){
  const w=viewport.clientWidth,h=viewport.clientHeight
  if(!w||!h)return
  const frame=frameScale(w/h,home)
  element.style.width=frame.width*h+'px'
  element.style.bottom=frame.bottom*h+'px'
}
