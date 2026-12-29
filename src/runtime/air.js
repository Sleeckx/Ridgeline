import {windSlope} from '../wind.js'
// Atmosphere modifiers are selected once at shader construction. Returning
// the input unchanged gives the original course exactly its existing graph.
export function gradeSky(style,sky,ray,alignment,{vec3,pow,mix,smooth}){
  if(!style?.sky)return sky
  const {horizon,zenith,rim}=style.sky
  const warm=pow(alignment,8).add(smooth(.04,.44,ray.y).oneMinus().mul(.25))
  const grade=mix(vec3(...horizon),vec3(...zenith),smooth(.04,.53,ray.y))
  const bank=smooth(.19,.62,ray.y).mul(smooth(.61,.96,alignment).oneMinus())
  const lining=mix(vec3(.64,.76,.83),vec3(1),smooth(.27,.88,sky.b))
  return sky.mul(grade).mul(mix(vec3(1),lining,bank)).add(vec3(...rim).mul(warm))
}

// Integrate a low stratum of wind-carried coastal haze along the camera
// ray. Five quadrature points keep the density continuous at shorelines,
// cave portals and when the flight camera climbs out of the mist.
export function marineLayer(style,state,{vec3,vec2,mix,smooth,exp,texture}){
  const {color,point,eye,distance,time,weather,forward}=state
  if(!style?.marine)return color
  const uv=point.xz.sub(eye.xz),dy=point.y.sub(eye.y)
  const drift=vec2(1,windSlope).mul(time.mul(-.0058))
  const span=distance.min(166).div(distance.max(.001))
  const samples=5,step=span.mul(1/samples)
  let amount
  for(let i=0;i<samples;i++){
    const t=step.mul(i+.5),y=eye.y.add(dy.mul(t))
    const sample=eye.xz.add(uv.mul(t)).mul(.0038).add(drift)
    const noise=texture(weather,sample).level(0).r
    const density=smooth(.21,.76,noise).mul(smooth(.6,noise.mul(5.1).add(2.4),y).oneMinus())
    amount=amount?amount.add(density):density
  }
  const tau=amount.mul(distance.min(166)).mul(style.marine/samples)
  const fog=vec3(...style.haze).add(vec3(.39,.24,.1).mul(forward))
  return mix(color,fog,exp(tau.negate()).oneMinus())
}
