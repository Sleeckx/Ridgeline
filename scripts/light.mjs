import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync as write} from 'node:fs'
import {setDress,SLAB} from '../src/scenery.js'
import {random,clamp,verge} from '../src/course.js'
import {SUN_AZIMUTH as sun,SUN_ELEVATION} from '../src/alps.js'
// Inverse unwrap of the road chart, 8 texels/m on the trail. Pack all three
// channels in one fetch. R direct visibility, G contact AO, B damp soil mask.
const ppm=8,w=192,h=656,H=32*640+16
const mask=createCanvas(72*ppm,H),ctx=mask.getContext('2d')
const atlas=createCanvas(w*8,h*4),out=atlas.getContext('2d')
const rand=random(995),slope=Math.tan(SUN_ELEVATION)
const [pine,spruce]=await Promise.all(['pine','spruce'].map(k=>loadImage('dist/assets/'+k+'.webp')))
const species=[[pine,0,.525],[pine,.535,.462],[spruce,.008,.496],[spruce,.512,.486]].map(([img,x,d])=>{
  const c=createCanvas(165,512),cx=c.getContext('2d')
  cx.drawImage(img,x*img.width,0,d*img.width,img.height,0,0,c.width,c.height)
  cx.globalCompositeOperation='source-in';cx.fillStyle='#0ff';cx.fillRect(0,0,c.width,c.height)
  return c
})
function soft(color,core){
  const disk=createCanvas(96,96),dx=disk.getContext('2d')
  const grad=dx.createRadialGradient(48,48,0,48,48,47)
  grad.addColorStop(0,color+'f');grad.addColorStop(core,color+'c');grad.addColorStop(1,color+'0')
  dx.fillStyle=grad;dx.fillRect(0,0,96,96)
  return disk
}
const direct=soft('#0ff',.31),ao=soft('#f0f',.28),mud=soft('#ff0',.18)
ctx.fillStyle='#fff';ctx.fillRect(0,0,mask.width,H)
ctx.scale(ppm,ppm);ctx.translate(36,81)
ctx.globalCompositeOperation='multiply'
function shade(channel,x,s,angle,width,length,opacity){
  ctx.save();ctx.translate(x,s);ctx.rotate(angle);ctx.globalAlpha=opacity
  ctx.drawImage(channel,-width,-length,width*2,length*2);ctx.restore()
}
function contact(u,s,x,z,strength=.86){
  shade(ao,u,s,0,x,z,strength)
  shade(mud,u,s,.08,x*1.63,z*1.65,.94)
  for(let i=0;i<6;i++)shade(mud,u+x*(rand()-.5)*2.9,s+z*(rand()-.5)*2.9,rand()*3,x*.38,z*.39,.56)
}
function project(r){
  // Intersection along -sun with the local banked tangent plane.
  const a=r.a-sun
  return 1/clamp(slope+Math.sin(a)*r.bank-Math.cos(a)*r.gr,.203,.85)
}
for(let slot=0;slot<32;slot++){
  const start=(slot-1)*SLAB,{trees,stones,plants,signs}=setDress(start)
  for(const {r,u,w,h,species:sp} of trees){
    const dh=verge(r,u)-r.h-u*r.bank
    const scale=project(r),length=h*scale,angle=r.a-sun,shift=dh*scale
    ctx.save()
    ctx.translate(u,r.s);ctx.rotate(angle)
    ctx.globalAlpha=(.83+.17*rand())*(r.f>.5&&rand()<.52?.07:1)
    ctx.drawImage(species[sp],-w*.56,-length-shift,w*1.12,length)
    ctx.restore()
    contact(u,r.s,.53+h*.077,.51+h*.07)
  }
  for(const {r,u,w,h,d} of stones){
    const arc=r.a-sun
    const reach=project(r)*h*.77
    contact(u,r.s,w*1.54,d*1.4)
    shade(direct,u+.49*reach*Math.sin(arc),r.s-.49*reach*Math.cos(arc),arc,w*1.38,d+reach*.67,.98)
  }
  for(const {r,u,w,h} of plants)shade(direct,u+.33*h*Math.sin(r.a-sun),r.s-.33*h*Math.cos(r.a-sun),r.a-sun,w*.57,h*1.26,.45)
  for(const {r,u,h,type,side} of signs){
    const arc=r.a-sun,k=project(r)
    if(type==='gate'){for(let n of [-1,1])contact(n*(r.w+.81),r.s,.68,.67)}
    else contact(u,r.s,type==='flag'?.46:.34,type==='flag'?.5:.36,.96)
    ctx.save();ctx.translate(u,r.s)
    ctx.transform(1,0,-Math.sin(arc)*k,Math.cos(arc)*k,0,0)
    ctx.globalAlpha=.95;ctx.fillStyle='#0ff'
    if(type==='flag'){
      ctx.fillRect(-.054,-h,.108,h)
      ctx.globalAlpha=.81;ctx.fillRect(0,-h,.82*side,h*.77)
    }else if(type==='gate'){
      ctx.fillRect(-5,-5.22,10,1.58)
      for(let n of [-1,1])ctx.fillRect(n*(r.w+.81)-.32,-4.2,.64,4.2)
    }else if(type==='board'){
      ctx.fillRect(-.058,-1.05,.116,1.05);ctx.fillRect(-.6,-1.59,1.2,.93)
    }else ctx.fillRect(-.058,-.82,.116,.82)
    ctx.restore()
  }
}
// 132 central samples resolve stake shadows. Each 30-sample shoulder reaches
// the last tree trunk, including the downhill half of a switchback.
for(let id=0;id<32;id++){
  const x=id%8*w,y=Math.floor(id/8)*h
  for(const [a,b,c,d] of [[0,222,0,30],[222,132,30,132],[354,222,162,30]])
    out.drawImage(mask,a,id*640,b,h,x+c,y,d,h)
}
write('dist/assets/shadows.webp',atlas.toBuffer('image/webp',92))
