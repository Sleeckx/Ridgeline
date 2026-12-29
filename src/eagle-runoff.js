import {mix,smooth} from './course.js'

// Survey coordinates are station in metres and offset in road half-widths.
// Landings follow the individual curtains. The fords follow the same axes
// as the wet clay and tyre model, then spill out over the left bank.
export const channels=[
  {source:1037,branch:3.61,landing:[1035.52,1.95],crossing:[1037,.21],width:.97,
    end:-4.6,exit:1037.1,outlet:'plunge pool'},
  {source:1037,branch:-4.58,landing:[1043.26,1.98],crossing:[1040.18,.56],width:.65,
    end:-4.6,exit:1040,outlet:'plunge pool'},
  {source:1305,branch:0,landing:[1305.25,1.84],crossing:[1305,-.85],width:1.13,
    end:-2.34,exit:1306.85,outlet:'Mirror Lake'},
  {source:2254,branch:0,landing:[2252.86,1.79],crossing:[2254,-1.05],width:1.32,
    end:-1.74,exit:2255.57,outlet:'river'}
]

export const poolY=-145.75
export function shapeBank(s,d,y){
  // d is metres past the left shoulder. Open the gravel lip without
  // changing any riding surface or moving the survey under either tyre.
  if(d<=0)return y
  const horse=1-smooth(3,5.5,Math.abs(s-1038.5))
  const wash=Math.max(horse,1-smooth(3,5,Math.abs(s-1305)),1-smooth(3,5,Math.abs(s-2254)))
  if(d<3)return y-.165*wash*smooth(0,.62,d)*(1-smooth(1.65,3,d))
  if(d<8||d>23||Math.abs(s-1038.5)>10)return y
  // A hollow below the two arms of Horsetail, with a raised rock sill
  // on the downhill side. The entire water perimeter is inside the bank.
  const bowl=smooth(8.2,12,d)*(1-smooth(12,17,d))
  const sill=smooth(12,17,d)*(1-smooth(17,23,d))
  const reach=1-smooth(7.5,10,Math.abs(s-1038.5))
  return mix(y,poolY-1.82+.13*Math.sin(2*s),horse*bowl)
    +Math.max(0,poolY+.54-y)*sill*reach
}

export function plungePool(batch,ground,portable){
  batch.grid(portable?8:16,portable?15:30,(a,b)=>{
    const s=1032+13*b,[x,,z]=ground(s,-mix(8.2,17,a),true)
    const foam=(1-smooth(.09,.33,Math.abs(a-.33)))*
      (1-smooth(.44,1.85,Math.min(Math.abs(s-1037.1),Math.abs(s-1040))))
    return batch.write([x,poolY,z],x*.054,z*.054,.67,foam,0)
  },true)
}
