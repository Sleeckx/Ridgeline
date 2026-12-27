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
// Triplanar gradient maps, in tile-space, for the exposed rock and bark.
for(const [file,size,depth] of [['gneiss',1024,408],['bark',512,287]]){
  const img=await loadImage('dist/assets/'+file+'.webp')
  const temp=createCanvas(size,size),context=temp.getContext('2d')
  context.drawImage(img,0,0,size,size)
  const map=context.getImageData(0,0,size,size),px=map.data
  const luminance=new Float32Array(size*size)
  for(let i=0;i<luminance.length;i++)luminance[i]=(px[i*4]+px[i*4+1]*2+px[i*4+2])/1020
  const mask=size-1,get=(x,y)=>luminance[(x&mask)+size*(y&mask)]
  const slope=(x,y,dx,dy)=>get(x-dx,y-dy)-get(x+dx,y+dy)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(x+y*size)
    px[i]=128+depth*(.53*slope(x,y,1,0)+.34*slope(x,y,3,0)+.19*slope(x,y,8,0))
    px[i+1]=128-depth*(.53*slope(x,y,0,1)+.34*slope(x,y,0,3)+.19*slope(x,y,0,8))
    px[i+2]=127+(get(x,y)-.38)*321
  }
  context.putImageData(map,0,0)
  write('dist/assets/'+file+'-xy.webp',temp.toBuffer('image/webp',89))
}
