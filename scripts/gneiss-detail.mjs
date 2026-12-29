// Bake the PC gneiss at 2.2 mm per texel on the near boulders. Keep the
// course's large fracture patterns and add smaller mineral-scale structure.
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {random,mix,smooth} from '../src/course.js'

const {min,max,abs,sqrt,floor} = Math
const size = 2048, mask = size-1, rand = random(0x430447)
const index = (x,y) => (x&mask)+size*(y&mask)
const field = Float32Array.from({length:1024*1024},() => rand()*2-1)
const hash = (x,y,s,t) => (x&(s-1)) + 1024*(y&(t-1))
function noise(u,v,s,t) {
  const x = u*s/size, y = v*t/size, i = floor(x), j = floor(y)
  const a = smooth(0,1,x-i), b = smooth(0,1,y-j)
  const p = mix(field[hash(i,j,s,t)],field[hash(i+1,j,s,t)],a)
  const q = mix(field[hash(i,j+1,s,t)],field[hash(i+1,j+1,s,t)],a)
  return mix(p,q,b)
}

// Intersect adjoining crystal planes. Return distance to the nearest
// boundary, mineral type and the height on the exposed facet.
function facet(u,v,s,t) {
  const x = u*s/size, y = v*t/size, i = floor(x), j = floor(y)
  let d1 = 8, d2 = 8, kind = 0, plane = 0
  for (let b=j-1;b<=j+1;b++) for (let a=i-1;a<=i+1;a++) {
    const k = hash(a,b,s,t)
    const dx = x-a-.5-.43*field[k], dy = y-b-.5-.43*field[k^86291]
    const d = dx*dx+dy*dy
    if (d>=d2) continue
    if (d>=d1) { d2 = d; continue }
    d2 = d1
    d1 = d
    kind = field[k^153301]
    plane = dx*field[k^345232]+dy*field[k^64216]
  }
  return {edge:sqrt(d2)-sqrt(d1),kind,plane}
}

// Overlap a narrow border where the source strata meet across a tile.
const margin = 31, width = size+margin*2
const base = createCanvas(width,width).getContext('2d')
base.imageSmoothingQuality = 'high'
base.drawImage(await loadImage('dist/assets/gneiss.webp'),0,0,width,width)
const source = base.getImageData(0,0,width,width).data
const weight = x => smooth(-margin,margin,-min(x,size-x))
const wrap = x => x<margin ? size : x>size-margin ? -size : 0
function substrate(x,y,c) {
  const k = ((x+margin)+(y+margin)*width)*4+c, u = wrap(x)*4, v = wrap(y)*4*width
  const p = mix(source[k],source[k+u],weight(x))
  const q = mix(source[k+v],source[k+v+u],weight(x))
  return mix(p,q,weight(y))
}

const canvas = createCanvas(size,size), ctx = canvas.getContext('2d')
const image = ctx.createImageData(size,size), px = image.data
const height = new Float32Array(size*size)
for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
  const i = index(x,y)
  const r = substrate(x,y,0), g = substrate(x,y,1), b = substrate(x,y,2)
  const lum = (r+2*g+b)*.25
  // Integer transforms follow the bedding angle and wrap in both axes.
  const a = x*2-y, d = x+y*2
  const bend = 29*noise(a,d,8,8)+8*noise(a,d,32,32)
  const u = a + 15*noise(a,d,16,16)
  const v = d + bend + 3*noise(a,d,128,128)
  const patch = noise(u,v,16,32), band = noise(u,v,16,128)
  const grain = noise(u,v,128,512), dust = rand()-.5
  const plate = facet(u+grain*3,v+grain*2,8,16)
  const chip = facet(u,v,256,512)
  // Iron oxide and hairline intrusions of quartz between mineral bands.
  const oxide = smooth(.2,.8,patch+.23*band+(r-b)/83)
  const quartz = (1-smooth(.02,.19,abs(band+.11*grain)))*smooth(-.1,.83,-patch)
  const mica = smooth(.35,.8,-chip.kind-.22*band)
  const cleavage = (1-smooth(.004,.056,plate.edge))*smooth(-.18,.74,plate.kind+.4*band)
  const lip = (1-smooth(0,.046,abs(plate.edge-.059)))*max(0,plate.kind)
  const crystal = chip.kind*13 + chip.plane*24 + grain*9 - mica*8
  // Use only the short wavelengths of the aggregate at double density,
  // so its fine mineral inclusions do not repeat the large fracture pattern.
  const sx = (2*x+341)&mask, sy = (2*y+731)&mask
  const fine = (dx,dy) => substrate((sx+dx)&mask,(sy+dy)&mask,1)
  const flakes = fine(0,0)-.25*(fine(-4,0)+fine(4,0)+fine(0,4)+fine(0,-4))
  const mineral = quartz*33 + crystal - cleavage*47 + lip*17 + band*7 + flakes*.46
  const occlusion = smooth(10,107,lum)*.72+.28
  const tone = (mineral + dust*12 + 2.5)*occlusion
  px[4*i] = r+tone+oxide*8
  px[4*i+1] = g+tone+quartz*3
  px[4*i+2] = b+tone-oxide*12+mica*4
  px[4*i+3] = 255
  // Keep the response of the mountain snow mask. Fine crystalline colour
  // differences imply much less relief than an open split between plates.
  height[i] = lum + occlusion*(quartz*13+crystal*.44-cleavage*60+lip*20+band*6+flakes*.27)
}

function write(name,quality) {
  ctx.putImageData(image,0,0)
  const data = canvas.toBuffer('image/webp',quality)
  writeFileSync('dist/assets/'+name+'-ultra.webp',data)
  console.log(name,data.length)
}
write('gneiss',88)

// Central differences span multiple sizes of chip. A gentle saturation
// bounds slopes along narrow dark seams, including when projected sideways.
function slope(x,y,dx,dy) {
  const sample = s => height[index(x-dx*s,y-dy*s)]-height[index(x+dx*s,y+dy*s)]
  return .37*sample(1)+.49*sample(3)+.36*sample(7)+.21*sample(15)
}
for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
  const i = index(x,y), dx = slope(x,y,1,0), dy = slope(x,y,0,1)
  const scale = 116/sqrt(94*94+dx*dx+dy*dy)
  px[4*i] = 128+scale*dx
  px[4*i+1] = 128-scale*dy
  px[4*i+2] = 127+(height[i]/255-.38)*321
}
write('gneiss-xy',87)
