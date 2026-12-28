import {createCanvas} from '@napi-rs/canvas'
import {createHash} from 'node:crypto'
import {writeFileSync as write,unlinkSync,readdirSync} from 'node:fs'
import {random,clamp,mix} from '../src/course.js'

// A wrapping sheet in streamline coordinates. A metre across the lip
// and a second of falling time stretch to different physical lengths.
// R is a curtain of adjoining filaments, G its folds and shadow pockets,
// B the finer isotropic entrained air at an impact.
const N=512,canvas=createCanvas(N,N),ctx=canvas.getContext('2d')
const img=ctx.createImageData(N,N),next=random(7511168)
const lattice=Float32Array.from({length:N*N},()=>next()*2-1)
function noise(u,v,n,m,k){
  const x=u*n,y=v*m,i=Math.floor(x),j=Math.floor(y)
  let a=x-i,b=y-j
  a=a*a*(3-2*a);b=b*b*(3-2*b)
  const s=(i%n+n)%n,t=(j%m+m)%m
  const l=(s+k*43)&511,r=(((s+1)%n)+k*43)&511
  const h=((t+k*67)&511)*N,p=((((t+1)%m)+k*67)&511)*N
  return mix(mix(lattice[l+h],lattice[r+h],a),mix(lattice[l+p],lattice[r+p],a),b)
}
const encode=q=>Math.round(255*clamp(q))
const {abs}=Math
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=(x+.5)/N,v=(y+.5)/N,k=(y*N+x)*4
  const bend=noise(u,v,6,4,0),twist=noise(u,v,18,14,1)
  const dx=u+.017*bend+.0061*twist+.0019*noise(u,v,51,43,2)
  const dy=v+.082*noise(u,v,8,7,3)+.014*twist
  const vein=noise(dx,dy,27,6,4),lace=noise(dx,dy,57,15,5)
  const threads=noise(dx,dy,125,31,6),fine=noise(dx,dy,233,54,7)
  const jet=.5+.236*vein+.224*lace+.173*threads+.123*fine
  const pocket=noise(dx,dy,9,6,8),curl=noise(dx,dy,29,25,9)
  const fall=.5+.302*pocket+.196*curl+.15*twist+.12*noise(dx,dy,93,76,10)
  const eddies=noise(dx,dy,54,46,11)
  const air=.46+.227*eddies+.199*noise(dx,dy,123,128,12)+.23*noise(u,v,291,252,13)
    +.22*(.4-abs(noise(dx,dy,104,96,14)))+.075*(next()-.5)
  img.data[k]=encode(jet);img.data[k+1]=encode(fall);img.data[k+2]=encode(air);img.data[k+3]=255
}
ctx.putImageData(img,0,0)
const bytes=canvas.toBuffer('image/webp',94)
const name='cascade-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.webp'
write('dist/assets/'+name,bytes)
write('src/cascade-atlas.js',"export const cascadeAsset='"+name+"'\n")
for(const f of readdirSync('dist/assets'))if(/^cascade-[0-9a-f]{16}\.webp$/.test(f)&&f!==name)unlinkSync('dist/assets/'+f)
console.log(name,bytes.length,'bytes')
