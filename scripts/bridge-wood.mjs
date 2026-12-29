// Deck material, in millimetres. Each atlas tile is a separate tangential
// cut through a log. The bevels, ironwork and all lighting live in the scene.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {mix,random,smooth,clamp} from '../src/course.js'

const {abs,floor,max,min,sin,sqrt,PI}=Math
const width=2048,height=128,cols=2,rows=16,dx=3850/width,dy=310/height
const atlasWidth=cols*width,atlasHeight=rows*height
const canvas=createCanvas(atlasWidth,atlasHeight),ctx=canvas.getContext('2d')
const wood=ctx.createImageData(atlasWidth,atlasHeight)
const grain=ctx.createImageData(atlasWidth,atlasHeight)
const relief=new Float32Array(width*height)
const rng=random(0xe4c027)
const lattice=Float32Array.from({length:1<<21},()=>2*rng()-1)
const mask=lattice.length-1
function noise(x,y){
  const i=floor(x),j=floor(y),k=i+4093*j,u=x-i,v=y-j
  const t=u*u*(3-2*u)
  return mix(mix(lattice[k&mask],lattice[(k+1)&mask],t),
    mix(lattice[(k+4093)&mask],lattice[(k+4094)&mask],t),v*v*(3-2*v))
}

// Different growing seasons deposit narrow latewood bands of varying
// density. Integrate over a small footprint so fine rings do not alias.
function seasons(rand){
  const samples=new Float32Array(8192)
  let start=0,end=0,light,grain
  for(let i=0;i<samples.length;i++){
    if(i>=end){
      start=end
      end+=30+rand()*53
      light=rand()*11-5
      grain=10+rand()*18
    }
    const t=(i-start)/(end-start)
    samples[i]=light+6*sin(PI*t)-grain*smooth(.42,.88,t)*(1-smooth(.91,1,t))
  }
  const rings=new Float32Array(samples.length)
  for(let i=0;i<rings.length;i++){
    for(let j=-5;j<=5;j++)rings[i]+=(6-abs(j))*samples[clamp(i+j,0,samples.length-1)]/36
  }
  return rings
}

function plank(board){
  const rand=random(0x24ee83 ^ Math.imul(board+1,0x68e31da4))
  const range=(a,b)=>a+(b-a)*rand()
  const left=(board%cols)*width,top=floor(board/cols)*height
  const age=range(.12,.77),oiled=[7,21,26].includes(board)
  const tone=range(.95,1.065)*(oiled?.74:1)
  const amber=range(-.025,.034)
  const rings=seasons(rand)
  const pith=rand()<.48?range(22,278):rand()<.5?range(-205,-6):range(330,516)
  const cut=range(83,235),taper=range(-.007,.007),slant=range(-.011,.011)
  const offset=range(58,831)
  const knots=[],checks=[]
  const count=floor(range(1,6))
  for(let j=0;j<count;j++){
    const x=3850*(j+range(.08,.92))/count,y=range(-10,320)
    const ry=7+rand()**1.5*29
    knots.push({x,y,ry,rx:ry*range(1.11,2.1),tilt:range(-.23,.23),age:rand()})
    if(ry>18&&rand()<.64){
      const direction=rand()<.5?-1:1
      checks.push({x,y,len:range(66,341)*direction,w:range(1,3.8),end:false})
    }
  }
  for(const end of [true,false]){
    const n=floor(range(3,10))
    for(let j=0;j<n;j++){
      const dir=rand()<.5?-1:1
      const len=(78+rand()**2*(end?693:365))*dir
      const x=end?(dir<0?3850:0):range(0,3850),y=range(4,306)
      const w=range(.68,2.36)*(end?1.48:1)
      checks.push({x,y,len,w,end})
      if(end&&abs(len)>348)checks.push({x:x+len*.34,y:y+range(-5,5),len:len*.54,w:w*.59,end:false})
    }
  }
  // A separate sawing operation per face. Fine kerf traces run across
  // the grain, interrupted by subsequent abrasion and silvering.
  const sawSlope=range(-.19,.19),sawCurve=range(-.0006,.0006)
  const localKnots=[],localChecks=[]
  for(let i=0;i<width;i++){
    const x=(i+.5)*dx
    localKnots.length=localChecks.length=0
    for(const k of knots)if(abs(k.x-x)<k.rx*5)localKnots.push(k)
    for(const seam of checks){
      const t=(x-seam.x)/seam.len
      if(t<0||t>=1)continue
      const width=seam.w*(seam.end?1-t*t:sin(t*PI)**.7)
      const y=seam.y+t*(7*noise(x/109,seam.y+offset)+1.4*noise(x/16,seam.y))
      localChecks.push({y,width})
    }
    const axis=pith+(x-1925)*slant+5*noise(x/624,offset+1)
    const depth=cut+(x-1925)*taper+7*noise(x/870,offset)+2*noise(x/408,offset+.51)
    const bend=4*noise(x/471,offset-6)+1.3*noise(x/153,offset-18)
    for(let j=0;j<height;j++){
      const y=(j+.5)*dy,z=y+offset*17
      const fibre=noise(x/46,z/2.87),pore=noise(x/6.4,z/2.28),dust=rand()-.5
      let flow=y+bend+2.25*noise(x/281,z/93)+.67*noise(x/72,z/47)
      let heart=0,knotHeight=0
      for(const k of localKnots){
        const px=(x-k.x)/k.rx,py=(y-k.y+(x-k.x)*k.tilt)/k.ry
        if(abs(py)>3.6)continue
        const r=sqrt(px*px+py*py)
        // Cambium wraps around each branch, stretching the grain for
        // several centimetres before and after the exposed knot.
        const arc=sqrt(px*px*.34+py*py)
        flow-=k.ry*.87*py/max(.83,arc)*(1-smooth(.45,3,arc))
        if(r>1.8)continue
        const q=r+.073*noise(x/11,z/13)+.046*fibre+.023*pore
        const core=1-smooth(.59,.87,q)
        const ring=1-smooth(.015,.102,abs(q-.81))
        heart+=core*(-42-39*k.age+13*sin(36*q+py*4))-ring*36+
          (1-smooth(.93,1.59,q))*sin(q*18+px)*9
        knotHeight-=core*(.41+k.age*.72)+ring*1.14
      }
      const radial=sqrt((flow-axis)**2+depth*depth)+.59*noise(x/157,z/38)+.19*fibre
      const season=rings[floor(radial*8)]
      const row=flow+offset*31
      const streak=noise(x/320,row/12.3)
      const late=noise(x/171,row/3.3),sliver=noise(x/83,row/2)
      const chip=smooth(.6,.95,sliver+.31*pore+.2*late)
      const broad=noise(x/454,z/128),frost=noise(x/169,row/34)
      const grey=clamp(age+.36*frost+.16*broad+.13*streak)
      const kerf=x+sawSlope*y+sawCurve*(y-155)**2+.81*noise(x/92,z/64)
      const tooth=noise(kerf/3.4,z/133)*smooth(-.52,.62,frost+.36*streak)
      const ends=1-smooth(5,174,min(x,3850-x)+26*noise(x/259,row/23))
      let crack=0
      for(const seam of localChecks){
        const d=abs(y-seam.y+.4*fibre+.3*pore)
        crack=max(crack,(1-smooth(seam.width*.29,seam.width+1.9,d))*min(1,seam.width))
      }
      const value=161+6*broad+7*frost+10*streak+season+11*late+8*sliver+
        6*fibre+5*pore+12*dust+6*tooth-29*chip-11*ends+heart-87*crack
      const light=max(32,value*tone)
      const idx=((top+j)*atlasWidth+left+i)*4
      wood.data[idx]=light*(1.09-.093*grey+amber)
      wood.data[idx+1]=light*(.765+.058*grey)
      wood.data[idx+2]=light*(.50+.225*grey-amber)
      wood.data[idx+3]=255
      relief[j*width+i]=-.016*season+.15*streak+.16*late+.096*sliver+.11*fibre+
        .091*pore+.105*tooth+.075*dust-.41*chip-1.42*crack+knotHeight
      grain.data[idx+2]=194+14*grey+8*sliver+6*fibre+3*pore+17*chip+22*crack-(oiled?31:0)
      grain.data[idx+3]=255
    }
  }
  // Three's default V runs up the source image, opposite the canvas rows.
  // Take derivatives in physical units, never across adjacent atlas cells.
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const idx=((top+j)*atlasWidth+left+i)*4
    const x0=max(0,i-1),x1=min(width-1,i+1),y0=max(0,j-1),y1=min(height-1,j+1)
    const nx=(relief[j*width+x0]-relief[j*width+x1])/((x1-x0)*dx)
    const ny=(relief[y1*width+i]-relief[y0*width+i])/((y1-y0)*dy)
    const scale=127.5/sqrt(1+nx*nx+ny*ny)
    grain.data[idx]=127.5+nx*scale
    grain.data[idx+1]=127.5+ny*scale
  }
}

for(let board=0;board<cols*rows;board++)plank(board)
for(const [name,image] of [['bridge-wood',wood],['bridge-grain',grain]]){
  ctx.putImageData(image,0,0)
  for(const quality of [95,92,90,88,85,82,79]){
    const file=canvas.toBuffer('image/webp',quality)
    if(file.length>2.6*1024**2&&quality>79)continue
    writeFileSync('dist/assets/'+name+'.webp',file)
    console.log(name,file.length,'bytes, quality',quality)
    break
  }
}
