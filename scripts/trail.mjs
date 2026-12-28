import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync as write,readdirSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {line} from '../src/course.js'
import {SLAB,TILES_X,TILES_Y} from '../src/scenery.js'
import {drainage,surfaceAt} from '../src/water.js'
import {wetZone} from '../src/basin.js'

// Use the central 12 metres of the lighting chart. Carry the one-metre
// overlap through each bend so sampling across a tile join is continuous.
// One byte runs from dry gravel through soaked earth and clay to water.
// Three adjacent samples share an opaque PNG pixel for transport only.
const width=96,height=(SLAB+2)*12,W=width*TILES_X,H=height*TILES_Y
const surface=createCanvas(W/3,H),ctx=surface.getContext('2d')
const packed=ctx.createImageData(W/3,H)
for(let k=3;k<packed.data.length;k+=4)packed.data[k]=255
let pools=0
for(let tile=0;tile<TILES_X*TILES_Y;tile++){
  const first=(tile%TILES_X)*width+Math.floor(tile/TILES_X)*height*W
  for(let j=0;j<height;j++){
    const s=(tile-1)*SLAB-1+(j+.5)/12
    const r=line(s),channels=drainage(r),crossing=wetZone(s)>0
    if(!crossing&&Math.max(channels[0],channels[1])<.07)continue
    for(let i=0;i<width;i++){
      const lateral=(i+.5-width*.5)/(8*r.w)
      if(Math.abs(lateral)>(crossing?1.45:.99))continue
      const moisture=channels[lateral<0?0:1]
      const {damp,clay,puddle}=surfaceAt(lateral,moisture,.5,s)
      const k=first+j*W+i
      packed.data[4*Math.floor(k/3)+k%3]=Math.round(74*damp+80*clay+101*puddle)
      if(puddle>.5)pools++
    }
  }
}
ctx.putImageData(packed,0,0)
const bytes=surface.toBuffer('image/png')
const name='trail-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.png'
write('dist/assets/'+name,bytes)
write('src/trail-atlas.js',"export const trailAsset='"+name+"'\n")
for(const f of readdirSync('dist/assets'))if(/^trail-[0-9a-f]{16}\.png$/.test(f)&&f!==name)unlinkSync('dist/assets/'+f)
console.log(name,bytes.length,'bytes,',W,H,'R8,',pools,'pool samples')
