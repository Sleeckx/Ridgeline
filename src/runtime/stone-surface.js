import {world,attribute,texture,unit,vec2,vec3,vec4,mix,smooth,float} from './shader-lib.js'
import {Mb as normalWorld,Gb as cameraViewMatrix} from './landscape.js'

// Project in metres across fractures. Continuous strata meet on adjacent
// stones regardless of the scale, orientation or UV seams of the mesh.
export function stoneSurface(mat,assets){
  const n=unit(normalWorld),p=world.mul(.272)
  const w=n.abs().pow(5),axis=w.div(w.x.add(w.y).add(w.z).max(.001))
  const project=(map,v)=>texture(map,v.zy).rgb.mul(axis.x)
    .add(texture(map,v.xz).rgb.mul(axis.y)).add(texture(map,v.xy).rgb.mul(axis.z))
  const grain=project(mat.map,p)
  const seam=texture(assets.rock,vec2(world.x.add(world.z.mul(.71)),world.y.sub(world.z.mul(.19))).mul(.088)).rgb
  const patina=seam.r.mul(.84).add(.78)
  const wet=smooth(.04,1.3,world.y.add(grain.g.mul(.38))).oneMinus()
  const cap=smooth(.47,.91,n.y).mul(smooth(.13,.41,seam.g)).mul(wet.oneMinus())
  const hue=mix(vec3(.79,.91,1.08),vec3(.86,1.09,.73),cap)
  mat.vertexColors=false
  mat.colorNode=grain.mul(patina).mul(hue).mul(attribute('color','vec3')).mul(wet.mul(-.53).add(1))
  mat.roughnessNode=mix(float(.86),float(.31),wet)
  const normal=assets['gneiss-xy']
  if(normal){
    const slope=uv=>texture(normal,uv).rg.mul(2).sub(1)
    const a=slope(p.zy),b=slope(p.xz),c=slope(p.xy)
    const detail=vec3(0,a.y,a.x).mul(axis.x).add(vec3(b.x,0,b.y).mul(axis.y)).add(vec3(c,0).mul(axis.z))
    mat.normalNode=unit(cameraViewMatrix.mul(vec4(unit(n.add(detail.mul(.82))),0)).xyz)
  }
}
