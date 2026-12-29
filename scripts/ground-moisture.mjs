// Retain the course wetness survey only. Sunlight and contact occlusion
// from the original scenery are obsolete as soon as the geometry moves.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
const src=await loadImage('assets/canopy-d9b447a0861998bc.webp')
const canvas=createCanvas(src.width,src.height),ctx=canvas.getContext('2d')
ctx.drawImage(src,0,0)
const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
for(let i=0;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i+1]=255
ctx.putImageData(pixels,0,0)
writeFileSync('dist/assets/ground-moisture.png',canvas.toBuffer('image/png'))
