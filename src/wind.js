// The valley wind travels along world +X, drifting 0.37 m along +Z for
// each metre east. Weather, vegetation and cloth share this reference,
// independent of the direction the road or camera happens to face.
export const windSlope=.37
export const windX=1/Math.hypot(1,windSlope),windZ=windSlope*windX
export function valleyWind(time){
  const speed=.68+.35*Math.sin(time*1.31)
  return [speed,speed*windSlope]
}

// Build the same vertex expression with the shipped or authoring TSL
// constructors. The shadow and reflection passes reuse the position node.
export function windPosition(pos,bend,weather,kind,sin,vec3){
  const {time,wind}=weather
  const phase=pos.x.add(pos.z.mul(windSlope)).mul(.28).sub(time.mul(1.87))
  const gust=sin(phase).add(sin(phase.mul(.57).sub(time.mul(1.3))).mul(.48))
  const amount=bend.mul(wind.x.add(.36))
  if(kind!=='flag'){
    const sway=gust.mul(amount).mul(.81*(kind==='bough'?.143:.062))
    return pos.add(vec3(sway,0,sway.mul(windSlope)))
  }
  // Propagate creases from the sewn edge to the hem. Separate the small
  // stretch along the breeze from the larger crosswind ripple.
  const wave=sin(bend.mul(8.7).sub(time.mul(5.4)).add(pos.y.mul(1.83)))
    .add(sin(bend.mul(17.1).sub(time.mul(8.2)).sub(pos.y.mul(2.4))).mul(.36)).mul(bend)
  const along=gust.mul(.035),cross=wave.mul(.078).add(gust.mul(.018))
  return pos.add(vec3(along.sub(cross.mul(windSlope)),wave.mul(.025),
    along.mul(windSlope).add(cross)).mul(amount))
}
