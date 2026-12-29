import {wetTrail,poolMask} from '../runtime/trail-water.js'
import {softGround} from './soil.js'
import {standingWater} from './survey.js'
import {smooth,world,texture,vec2,vec3,unit,dot,mix} from '../runtime/shader-lib.js'

// Wave number (X,Z), amplitude in metres, phase. Predominantly onshore,
// with a shorter wind chop riding across the primary Atlantic swell.
export const waves=[[.287,.092,.606,0],[.532,-.21,.288,1.3],[.77,.426,.173,-.7],[1.33,-.51,.086,1.2]]

export function wetRoad(mat,mesh,engine){
  if(mesh.name==='Hot spring'){
    const {assets,light}=engine
    return base=>{
      const flow=vec2(.031,.063).mul(light.time)
      const a=texture(assets.ripples,world.xz.mul(.76).add(flow)).rg
      const b=texture(assets.ripples,world.zx.mul(1.68).sub(flow.yx)).rg
      const slope=a.add(b.mul(.52)).sub(.76).mul(.29)
      const normal=unit(vec3(slope.x,1,slope.y))
      const eye=unit(light.eye.sub(world))
      const ray=normal.mul(dot(normal,eye).mul(2)).sub(eye)
      const glance=dot(normal,eye).clamp().oneMinus().pow(4).mul(.42).add(.095)
      const sparkle=dot(light.sun,ray).clamp().pow(320).mul(1.4)
      return mix(base,light.skyRadiance(ray),glance).add(vec3(1,.76,.53).mul(sparkle))
    }
  }
  const finish=wetTrail(mat,mesh,engine,(s,t)=>{
    const wet=smooth(675,760,s).mul(smooth(1900,2010,s).oneMinus())
    return {wet,pool:poolMask(standingWater(),s,t)}
  })
  if(finish&&!mesh.userData.hardEdge&&mesh.material.userData.tread)softGround(mat)
  return finish
}
