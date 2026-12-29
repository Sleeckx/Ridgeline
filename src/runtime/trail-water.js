import {Fn,float,world,attribute,sin,vec2,vec3,smooth,dot,unit,mix,texture} from './shader-lib.js'
import {DataTexture,LinearFilter} from './model-lib.js'

// The same non-repeating field drives lighting, tyre contacts and spray.
// Texel centres match the survey vertices, including both road margins.
const charts=new WeakMap()
export function poolMask(field,s,t){
  const {data,columns,rows,step}=field
  let map=charts.get(field)
  if(!map){
    map=new DataTexture(data,columns,rows)
    map.magFilter=map.minFilter=LinearFilter
    map.needsUpdate=true
    charts.set(field,map)
  }
  const u=t.mul((columns-1)/(2*columns)).add(.5)
  const v=s.div(step).add(.5).div(rows)
  return texture(map,vec2(u,v)).level(0).r
}

// The survey supplies the drainage pattern. Surface shading, animated
// water and the moving rider reflection are common to every wet trail.
export function wetTrail(mat,mesh,{light,mirrors,assets},sampleWater){
  if(mesh.name!=='race-surface')return
  const chart=attribute('uv1','vec2')
  const hard=mesh.userData.hardEdge
  if(!hard&&mesh.material.userData.tread){
    const trail=mesh.material.userData.tread
    mat.colorNode=Fn(()=>{
      const s=chart.y.mul(7),t=chart.x.mul(2).sub(1)
      const u=chart.x.add(sin(s.mul(.34)).mul(.014)).add(sin(s.mul(.8).add(t)).mul(.009))
      return texture(trail,vec2(u,chart.y)).rgb
    })()
    mat.roughnessNode=float(.79)
  }
  return base=>{
    const s=chart.y.mul(7),t=chart.x.mul(2).sub(1)
    const rain=texture(assets.ripples,world.xz.mul(.33).add(light.time.mul(.013))).rg.sub(.5)
    const {wet,pool}=sampleWater(s,t,rain)
    const V=unit(light.eye.sub(world))
    const impact=mirrors.wake.sample(world)
    const normal=unit(vec3(impact.x,1,impact.y))
    const reflected=normal.mul(dot(normal,V).mul(2)).sub(V)
    const sky=light.skyRadiance(reflected).mul(vec3(.84,.72,.68))
    const reflection=mirrors.rider.sample(sky,world,rain.mul(.018).add(impact.xy.mul(.14)),pool,light.eye)
    const glint=dot(light.sun,reflected).clamp().pow(285).mul(2.4)
    const cover=hard?smooth(.78,.97,t.abs()).oneMinus():float(1)
    // Resolve the last millimetres around a pool. Small ridges interrupt
    // the film at the margin. Keep them fixed to the ground, independent
    // of ripples, and preserve both dry ground and fully submerged areas.
    const grain=texture(assets.ripples,world.xz.mul(.79)).rg.sub(.5)
    const uneven=grain.x.mul(.91).add(grain.y.mul(.57))
    const margin=pool.mul(pool.oneMinus()).mul(4)
    const filled=smooth(.27,.66,pool.add(uneven.mul(margin)))
    const water=mix(pool,filled,.81).mul(cover)
    const film=water.mul(V.y.abs().oneMinus().pow(4).mul(.63).add(.18))
    const pressure=hard?float(0):impact.w.mul(pool.mul(-.86).add(1))
    // Submerged aggregate loses its dry specular lobe even when the
    // camera looks straight down and there is little sky reflection.
    const ground=base.mul(wet.mul(-.08).mul(cover).add(1)).mul(water.mul(-.58).add(1))
      .mul(mix(vec3(1),vec3(.17,.13,.11),pressure))
    const shining=reflection.add(vec3(1,.64,.31).mul(glint)).mul(light.daylight.mul(.79).add(.21))
    const white=vec3(.62,.79,.86).mul(light.daylight.mul(.62).add(.38))
    return mix(mix(ground,shining,film),white,impact.z.mul(pool).mul(cover).mul(.59))
  }
}
