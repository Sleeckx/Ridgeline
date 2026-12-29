import {wetTrail} from '../runtime/trail-water.js'
import {sin,cos,smooth} from '../runtime/shader-lib.js'

// Wave number (X,Z), amplitude in metres, phase. Predominantly onshore,
// with a shorter wind chop riding across the primary Atlantic swell.
export const waves=[[.287,.092,.606,0],[.532,-.21,.288,1.3],[.77,.426,.173,-.7],[1.33,-.51,.086,1.2]]

export function wetRoad(mat,mesh,engine){
  return wetTrail(mat,mesh,engine,(s,t,rain)=>{
    const wet=smooth(675,760,s).mul(smooth(1900,2010,s).oneMinus())
    const swale=sin(s.mul(.216).add(t.mul(1.72))).add(cos(s.mul(.518).sub(t.mul(4.4))).mul(.53))
      .add(sin(s.mul(.72).add(t.mul(6))).mul(.43)).add(sin(t.mul(21).add(s.mul(.91))).mul(.13))
    const pool=smooth(wet.mul(-.72).add(1.12),wet.mul(-.55).add(1.56),swale.add(rain.x.mul(.52)))
    return {wet,pool}
  })
}
