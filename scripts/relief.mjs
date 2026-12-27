import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync as write} from 'node:fs'
// Derive compact XY gradients at tyre-block and gravel scales. B contains a
// local height estimate, so pools fill footprints before covering their lips.
const source=await loadImage('dist/assets/dirt.webp')
const w=1024,c=createCanvas(w,w),ctx=c.getContext('2d')
ctx.drawImage(source,0,0,w,w)
const img=ctx.getImageData(0,0,w,w),data=img.data
const heights=new Float32Array(w*w)
for(let i=0;i<heights.length;i++)heights[i]=(data[i*4]*.28+data[i*4+1]*.6+data[i*4+2]*.12)/255
function H(x,y){return heights[(x&1023)+(y&1023)*1024]}
function gradient(x,y,dx,dy){return (H(x-dx,y-dy)-H(x+dx,y+dy))*.73+(H(x-3*dx,y-3*dy)-H(x+3*dx,y+3*dy))*.42}
for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const i=(x+y*w)*4
  const dx=gradient(x,y,1,0),dy=gradient(x,y,0,1)
  data[i]=128+dx*385;data[i+1]=128+dy*385;data[i+2]=128+(H(x,y)-.39)*418
}
ctx.putImageData(img,0,0)
write('dist/assets/blocks.webp',c.toBuffer('image/webp',90))
