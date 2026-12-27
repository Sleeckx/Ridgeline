import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync as write} from 'node:fs'
import {SIZE,CENTER_X as X,CENTER_Z as Z,CELLS,MAP,SUN,clamp01,mix,ramp,gridXZ} from '../src/alps.js'
const {abs,floor,sqrt,min,max,cos,sin,exp,pow,round}=Math
let seed=237608
const table=Float32Array.from({length:65536},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1})
function noise(x,z){
  const i=floor(x),j=floor(z),a=i&255,b=(i+1)&255,c=(j&255)<<8,d=((j+1)&255)<<8
  const dx=x-i,dz=z-j,s=dx*dx*(3-2*dx),t=dz*dz*(3-2*dz)
  return mix(mix(table[c+a],table[c+b],s),mix(table[d+a],table[d+b],s),t)
}
function ridged(x,z){
  let sum=0,gain=1,w=1
  for(let j=0;j<8;j++){
    const u=1-abs(noise(x,z)),f=u*u*w
    sum+=gain*(f-.48);w=clamp01(f*1.65+.08)
    gain*=.499
    const ox=x
    x=x*1.58-z*1.32+35.5;z=ox*1.32+z*1.58-77.4
  }
  return sum
}
// A chain of glacial horns. Columns are east, north, elevation, long and cross slope, aspect.
const summits=[
  [530,5810,2630,1.08,1.41,.4],[1140,5740,2200,1.05,1.64,.29],[-290,5960,2120,1.15,1.65,-.65],
  [-690,4890,1520,.86,1.54,-.84],[1570,4690,1625,1.26,1.2,.39],[2370,5320,1880,.88,1.55,1.25],
  [3250,4980,1730,.86,1.42,.19],[4080,5440,2090,.96,1.43,.56],[-2720,6410,1930,.86,1.18,.32],
  [-3560,4800,1680,.97,1.57,-1.23],[-4610,5230,2240,.97,1.36,-1.11],[-5080,4140,1860,1.01,1.42,.79],
  [4020,3010,1550,.8,1.24,.93],[-3800,2710,1220,.8,1.26,.42],[2310,1680,860,.66,1.48,1.5],
  [-5200,1020,1890,.84,1.22,-.7],[5170,810,2250,1.08,1.31,-.57],
  [-5200,-2910,1980,.85,1.36,1.32],[2470,-6180,2090,.95,1.23,.81],
  [-840,-5620,1650,1.06,1.46,1.11],[-3740,-5200,2010,1.2,1.15,.85],[5300,-3500,1960,1.22,.84,-1.37]
].map(([x,n,h,k,l,angle])=>({x,n,h,k,l,c:cos(angle),s:sin(angle)}))
function massif(x,z){
  const n=-z,dist=sqrt(x*x+n*n)
  const valley=sqrt(x*x*.66+max(0,abs(n)-1220)**2)
  const dx=x+noise((x+120)/477,z/555)*86+noise(x/196,z/208)*36
  const dn=n+noise(x/388,z/320)*65+noise(x/229,z/278)*42
  let ridge=-1999,second=-2300
  for(const p of summits){
    const u=dx-p.x,v=dn-p.n
    if(abs(u)>3650||abs(v)>3500)continue
    const a=abs(u*p.c+v*p.s)*p.k,b=abs(u*p.s-v*p.c)*p.l
    const h=p.h-.87*(max(a,b)+.43*min(a,b))
    if(h>ridge){second=ridge;ridge=h}else if(h>second)second=h
  }
  const basin=ramp(490,3200,valley)
  const oct=ridged(x/750+10,z/804+29)
  const mountains=ramp(1980,5710,dist)
  const bed=-690+1450*basin-320*ramp(950,1740,valley)+mountains*420
  const shelf=bed+noise(dx/1485,dn/1436)*308
  const horn=max(shelf,ridge)
  // Scour lee-side bowls at the foot of the narrow ridgelines.
  const bowl=exp(-(((ridge-second)/272)**2))*ramp(390,1400,horn)
  const hollow=exp(-(((x+155)/675)**2+((n-5130)/519)**2))
  const flank=1-ramp(3500,5100,dist)
  let h=horn-312*bowl-272*hollow+(185+144*mountains)*oct+103*noise(x/335,z/415)
  h+=.58*noise(x/83,z/83)*95+noise(x/37,z/34)*22
  h-=(1-ramp(-.4,.4,noise(x/870,z/918)))*145*flank
  // The valley continues below the overlapping playable ridge skirts.
  const skirt=sqrt((x/185)**2+(n/1385)**2)
  return mix(-1240,h,ramp(1,1.27,skirt))
}
const step=SIZE/MAP,N=MAP*MAP,H=new Float32Array(N)
const byte=v=>round(255*clamp01(v))
const offset=(x,z)=>min(MAP-1,max(0,z))*MAP+min(MAP-1,max(0,x))
function pixel(x,z){return H[offset(x,z)]}
for(let j=0;j<MAP;j++)for(let i=0;i<MAP;i++){
  const x=(i+.5-MAP*.5)*step,z=(j+.5-MAP*.5)*step
  H[i+j*MAP]=massif(x,z)
}
const atlas=createCanvas(MAP,MAP),ctx=atlas.getContext('2d'),image=ctx.createImageData(MAP,MAP)
const px=image.data
function trace(x,z,h){
  let visibility=1
  // Column of light from the same sun used by atmosphere, cloud projection and props.
  for(let t=1.5;t<465;t=t*1.143+1.5){
    const i=round(x+SUN[0]*t),j=round(z+SUN[2]*t)
    if(i<0||j<0||i>=MAP||j>=MAP)break
    visibility=min(visibility,ramp(-.035,.051,(h+step*t*SUN[1]-pixel(i,j)+6)/(t*step)))
    if(!visibility)break
  }
  return visibility
}
for(let j=0;j<MAP;j++)for(let i=0;i<MAP;i++){
  const k=i+j*MAP,h=H[k]
  const x=(pixel(i-1,j)-pixel(i+1,j))/(2*step),z=(pixel(i,j-1)-pixel(i,j+1))/(2*step),a=1/sqrt(1+x*x+z*z)
  const curvature=(pixel(i+4,j)+pixel(i-4,j)+pixel(i,j+4)+pixel(i,j-4)-4*h)/237
  px[4*k]=byte(.5+.5*x*a);px[4*k+1]=byte(.5+.5*z*a);px[4*k+2]=byte(.5+curvature)
  px[4*k+3]=byte(.24+.76*trace(i,j,h))
}
ctx.putImageData(image,0,0)
// Lossless PNG preserves tangent signs and the horizon-occlusion channel.
write('dist/assets/massif.png',atlas.toBuffer('image/png'))
const vertices=Buffer.alloc((CELLS+1)**2*6)
for(let j=0;j<=CELLS;j++)for(let i=0;i<=CELLS;i++){
  const [u,v]=gridXZ(i,j),x=u-X,z=v-Z
  const slot=(j*(CELLS+1)+i)*6
  const index=4*offset(floor(x/step+MAP/2),floor(z/step+MAP/2))
  vertices.writeInt16LE(round(4*massif(x,z)),slot)
  for(let n=0;n<4;n++)vertices[slot+n+2]=px[index+n]
}
write('dist/assets/eagle.bin',vertices)
console.log('Massif baked',MAP,CELLS,vertices.length)
