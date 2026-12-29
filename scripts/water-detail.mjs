// The portable atlas packs waves into a 320px strip under the flow map.
// Keep the GPU normal field separate so the sampler can use hardware
// trilinear filtering all the way down to a single averaged texel.
import {createCanvas, ImageData} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {wavelets} from './wavelets.mjs'
const size=1024, stride=size+2
const canvas=createCanvas(size,size)
const field=new Uint8ClampedArray(stride*stride*4)
wavelets(field,stride,0,size)
const pixels=new Uint8ClampedArray(size*size*4)
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=((y+1)*stride+x+1)*4, k=(y*size+x)*4
  pixels[k]=field[i]
  pixels[k+1]=field[i+1]
  pixels[k+2]=Math.min(255, Math.round(field[i+2]*.74+field[i+3]*.26))
  pixels[k+3]=255
}
canvas.getContext('2d').putImageData(new ImageData(pixels,size,size),0,0)
writeFileSync('dist/assets/ripples.webp',canvas.toBuffer('image/webp',97))
