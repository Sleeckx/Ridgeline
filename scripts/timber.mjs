// Offline, seamless sawn planks. Long grain follows a displaced growth
// field around each knot. Eight boards to a tile, with recessed fixings.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {clamp,mix,random,smooth} from '../src/course.js'
const {abs,sin,cos,floor,sqrt,PI}=Math
const n=1024,rand=random(0xed6763)
const c=createCanvas(n,n),ctx=c.getContext('2d'),image=ctx.createImageData(n,n)
const field=Float32Array.from({length:256*256},()=>rand()-.5)
function sample(x,y,nx,ny){
  const u=x*nx,v=y*ny,i=floor(u),j=floor(v)
  const a=i&(nx-1),b=(i+1)&(nx-1),k=256*(j&(ny-1)),l=256*((j+1)&(ny-1))
  const t=smooth(0,1,u-i)
  return mix(mix(field[a+k],field[b+k],t),mix(field[a+l],field[b+l],t),smooth(0,1,v-j))
}
for(let j=0;j<8;j++){
  const x0=.19+rand()*.63,y0=.24+rand()*.52,hue=.88+.27*rand()
  for(let y=0;y<128;y++)for(let i=0;i<n;i++){
    const u=i/n,v=y/128,dx=(u-x0)*4.1,dy=(v-y0)*.62
    const radius=sqrt(dx*dx+dy*dy)
    const arc=.114*dy/Math.max(.024,radius)*(1-smooth(0,.57,radius))
    const b=j*.125+v+arc+.044*sample(u,v+j/8,4,4)+.0036*sin(u*PI*8+23*v)
    const split=sample(u,b,8,128),fiber=sample(u,b,16,256),streak=sample(u,b,4,32)
    const grain=sin(97*b+sample(u,b,2,16)*5+3*cos(u*PI*4))
    const base=sample(u,b,4,8)*28+sample(u,v,32,128)*14+sample(u,v,128,64)*9
    const knot=(1-smooth(.012,.124,radius))*(sin(radius*210)*25-42)
    let color=(142+fiber*36+split*45+streak*31+grain*9+base+(rand()-.5)*24+knot)*hue
    color-=54*smooth(.28,.432,split)
    const edge=Math.min(v,1-v)+.014*sample(u,v,64,16)
    color*=.22+.78*smooth(.006,.032,edge)
    color+=39*(1-smooth(.002,.016,abs(v-.034)))
    let r=color*1.08,g=color*.805,b2=color*.59
    const pin=sqrt(((Math.min(u,1-u)-.039)*12.8)**2+(v-.5)**2)
    if(pin<.089){
      const metal=pin>.069?34:99+48*sin(45*pin)*sin(v*36)
      r=g=metal;b2=metal*1.08
    }
    const offset=((128*j+y)*n+i)*4
    image.data[offset]=r;image.data[offset+1]=g;image.data[offset+2]=b2;image.data[offset+3]=255
  }
}
ctx.putImageData(image,0,0)
writeFileSync('dist/assets/timber.webp',c.toBuffer('image/webp',90))

// Eight variants of rolled steel. The narrow border reads as a bevel
// at oblique angles. Pairs of domed fasteners sit inside each lap.
const plate=createCanvas(384,384),press=plate.getContext('2d')
const panels=press.createImageData(384,384)
for(let y=0;y<384;y++)for(let x=0;x<384;x++){
  const u=(x+.5)/384,v=((y%48)+.5)/48,course=floor(y/48)/8
  const scale=sample(u,v/8+course,64,256),grain=sample(u,v/8+course,16,32)
  const seam=Math.min(u,1-u),edge=Math.min(v,1-v)
  const flake=smooth(.19,.41,scale+.54*grain)*smooth(.32,.08,edge)
  const channel=1-smooth(.011,.043,abs(edge-.109))
  let paint=217+grain*43+scale*21+rand()*19-27*channel+45*flake
  paint+=v>.5?47*(1-smooth(.02,.10,edge)):-74*(1-smooth(.03,.13,edge))
  paint*=.62+.38*smooth(0,.01,seam)
  const dx=(seam-.035)*8,dy=abs(v-.5)-.228,t=sqrt(dx*dx+dy*dy)
  if(t<.119){
    const bolt=188+67*clamp((dy+.52*dx)*13,-1,1)
    paint=mix(bolt,89,smooth(.055,.081,t))
    paint=mix(paint,219,smooth(.082,.119,t))
  }
  const i=(384*y+x)*4
  panels.data[i]=paint;panels.data[i+1]=paint-grain*11;panels.data[i+2]=paint-grain*17;panels.data[i+3]=255
}
press.putImageData(panels,0,0)
writeFileSync('dist/assets/iron.webp',plate.toBuffer('image/webp',87))
