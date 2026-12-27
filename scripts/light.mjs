import {solarMask} from './cast.mjs'
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync as write,readdirSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {setDress,SLAB,TILES_X,TILES_Y} from '../src/scenery.js'
import {random,clamp,verge} from '../src/course.js'
import {SUN_AZIMUTH as sun,SUN_ELEVATION} from '../src/alps.js'
import {archRow} from '../src/arch.js'
// Inverse unwrap of the road chart, 8 texels/m on the trail. Pack all three
// channels in one fetch. R direct visibility, G contact AO, B damp soil mask.
const ppm=8,w=192,h=656,H=TILES_X*TILES_Y*640+16
const mask=createCanvas(72*ppm,H),ctx=mask.getContext('2d')
const atlas=createCanvas(w*TILES_X,h*TILES_Y),out=atlas.getContext('2d')
const rand=random(995),slope=Math.tan(SUN_ELEVATION)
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
const shadows=solarMask(mask.width,H,ppm,project)
for(let slot=0;slot<TILES_X*TILES_Y;slot++){
  const start=(slot-1)*SLAB,{trees,stones,plants,signs}=setDress(start)
  shadows.cast(trees,stones)
  for(const {r,u,h,root} of trees)if(!root)contact(u,r.s,.53+h*.077,.51+h*.07)
  for(const {r,u,w,d} of stones)contact(u,r.s,w*1.54,d*1.4)
  for(const {r,u,w,h} of plants)shade(direct,u+.33*h*Math.sin(r.a-sun),r.s-.33*h*Math.cos(r.a-sun),r.a-sun,w*.57,h*1.26,.45)
  for(const {r,u,h,type,side} of signs){
    const arc=r.a-sun,k=project(r)
    if(type==='gate'){for(let n of [-1,1])contact(n*(r.w+.81),r.s,.68,.67)}
    else contact(u,r.s,type==='flag'?.46:.34,type==='flag'?.5:.36,.96)
    ctx.save();ctx.translate(u,r.s)
    ctx.transform(1,0,-Math.sin(arc)*k,Math.cos(arc)*k,0,0)
    ctx.globalAlpha=.95;ctx.fillStyle='#0ff'
    if(type==='timber'){
      ctx.fillRect(-.092,-h,.184,h)
      if(u<8)for(const y of [.28,.65])ctx.fillRect(0,-y-.055,1.72,.11)
    }else if(type==='flag'){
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
// Broad occlusion below the span. Direct sun is projected separately.
shade(ao,.23,archRow.s,.028,13.7,11.86,.81)
shadows.composite(ctx)
// 132 central samples resolve stake shadows. Each 30-sample shoulder reaches
// the last tree trunk, including the downhill half of a switchback.
for(let id=0;id<TILES_X*TILES_Y;id++){
  const x=id%TILES_X*w,y=Math.floor(id/TILES_X)*h
  for(const [a,b,c,d] of [[0,222,0,30],[222,132,30,132],[354,222,162,30]])
    out.drawImage(mask,a,id*640,b,h,x+c,y,d,h)
}
// Geometry and direct visibility must arrive as one version even on an
// installed client with a stale network cache.
const bytes=atlas.toBuffer('image/webp',92)
const name='canopy-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.webp'
write('dist/assets/'+name,bytes)
write('src/light-atlas.js',"export const lightingAsset='"+name+"'\n")
for(const f of readdirSync('dist/assets'))if(/^canopy-[0-9a-f]{16}\.webp$/.test(f)&&f!==name)unlinkSync('dist/assets/'+f)
