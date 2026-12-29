// Bake the PC trail material. One repeat of the road chart is 7 m long.
// The software renderer reads only the albedo, so retain short-range
// occlusion there. The GPU also reads the slope and pool-fill height.
import {createCanvas, loadImage} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'

const {abs, cos, sin, sqrt, min, max, floor, PI} = Math
const size = 2048, mask = size - 1, turn = 2 * PI
const at = (x,y) => (x & mask) + size * (y & mask)
const layer = () => new Float32Array(size * size)
const mix = (a,b,t) => a + (b-a)*t
const clamp = t => max(0,min(1,t))
function smooth(t) {
  t = clamp(t)
  return t*t*(3-2*t)
}
let seed = 0x7d10a94b
function random() {
  seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

// All fields wrap in both directions, including gravel at the tile edges.
function noise(period) {
  const count = size / period
  const grid = Float32Array.from({length: count*count}, () => random()*2-1)
  const tap = (u,v) => grid[(u % count) + (v % count)*count]
  return (x,y) => {
    const u = floor(x/period), v = floor(y/period)
    const a = smooth(x/period-u), b = smooth(y/period-v)
    return mix(mix(tap(u,v),tap(u+1,v),a),mix(tap(u,v+1),tap(u+1,v+1),a),b)
  }
}
const mineral = noise(256), clumps = noise(64), grit = noise(8), sand = noise(2)

// Use the course's earth as the substrate. Overlap the outer margin so
// that the original broad tracks fade out rather than jumping at a repeat.
const pad = 84, width = size + pad*2
const base = createCanvas(width,width).getContext('2d')
base.imageSmoothingQuality = 'high'
base.drawImage(await loadImage('dist/assets/dirt.webp'),0,0,width,width)
const soil = base.getImageData(0,0,width,width).data
const fade = x => smooth((pad-min(x,size-x))/(2*pad))
const adjacent = x => x<pad ? size : x>size-pad ? -size : 0
function substrate(x,y,c) {
  const k = ((x+pad)+(y+pad)*width)*4+c
  const u = adjacent(x)*4, v = adjacent(y)*width*4
  const a = fade(x)
  return mix(mix(soil[k],soil[k+u],a),mix(soil[k+v],soil[k+v+u],a),fade(y))
}

const canvas = createCanvas(size,size), ctx = canvas.getContext('2d')
const image = ctx.createImageData(size,size), rgb = image.data
const bed = layer(), relief = layer(), wear = layer()
for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
  const i = at(x,y)
  const r = substrate(x,y,0), g = substrate(x,y,1), b = substrate(x,y,2)
  const tint = mineral(x,y), patch = clumps(x,y), grain = sand(x,y)
  const detail = grain*9 + (random()-.5)*17
  const tone = 3 + 10*patch + 7*tint + 4*grit(x,y) + detail
  rgb[4*i]   = r + tone + 3*tint
  rgb[4*i+1] = g + tone*.94
  rgb[4*i+2] = b + tone*.84 - 6*tint
  rgb[4*i+3] = 255
  bed[i] = (.28*r+.6*g+.12*b-99)/66
  relief[i] = detail/75 + .14*grit(x,y) + .36*patch
}

// Two different knobby tyre profiles. Vary pressure and side-slip along
// each path, scuff the shoulders and push loose material onto both lips.
function imprint(center,phase,rows,w) {
  for (let y=0;y<size;y++) {
    const t = y/size*turn + phase
    const lane = center + 94*sin(t) + 22*sin(2*t+.59) + 2.7*sin(6*t)
    const slope = (94*cos(t)+44*cos(2*t+.59)+16.2*cos(6*t))*turn/size
    const load = .25 + .75*smooth(.55+.51*sin(2*t+.3)+.26*cos(5*t))
    for (let x=floor(lane)-76;x<=lane+76;x++) {
      const i = at(x,y), d = x-lane, dirt = grit(x,y), fine = sand(x,y)
      const u = (d + 2.2*dirt + fine)/w
      const a = abs(u), band = 1-smooth((a-.76)/.55)
      const bank = 1-smooth(abs(a-1.24)/.54)
      const pressure = load*clamp(.92+.36*clumps(x,y)+.16*dirt)
      const v = (y + d*slope + dirt*1.6 + fine*.84)*rows/size
      const p = v-floor(v)
      const middle = abs(p-.5) + .04*a
      const side = min(p,1-p) + .15*(a-.65)
      const gap = max(middle-.22,a-.45)
      const lug = max(side-.24,abs(a-.7)-.22)
      const tread = 1-smooth((min(gap,lug)+.085)/.17)
      const lip = 1-smooth(abs(min(gap,lug)-.12)/.12)
      const cut = pressure * (1.13*band + 2.85*tread - .65*bank - .54*lip)
      relief[i] -= cut
      wear[i] = band*load
      for (let c=0;c<3;c++) rgb[4*i+c] -= cut*(c===0 ? 11 : 9)
    }
  }
}
imprint(864, .24, 73, 24)
imprint(1194, 3.45, 80, 21)

// Small angular chips. Intersect a tilted cap and fractured side planes,
// keeping the same geometry for the baked lighting and dynamic normals.
for (let n=0;n<38000;n++) {
  const x = random()*size, y = random()*size
  const edge = smooth((abs(x/size-.5)-.26)*5)
  const cluster = clumps(x,y)*.4 + mineral(x,y)*.6
  const rut = wear[at(floor(x),floor(y))]
  if (random() < .45 + rut*.81 - edge*.36 - cluster*.74) continue
  const r = .82 + (8 + 9*edge)*random()**5*(1+cluster*.3)
  const angle = turn*random(), sx = cos(angle), sy = sin(angle)
  const flatten = .52+.5*random(), peak = .32+.57*random()
  const tone = 105+random()*80 + 11*cluster
  const quartz = random()**4, dust = random()*.44
  const planes = Array.from({length:6}, (_,k) => {
    const a = (k+random()*.5)*turn/6, scale = .96+random()*.48
    return [cos(a)*scale,sin(a)*scale]
  })
  const reach = 1.55*r
  for (let v=floor(y-reach);v<y+reach;v++) for (let u=floor(x-reach);u<x+reach;u++) {
    const dx = (u-x)/r, dy = (v-y)/r
    if (dx*dx+dy*dy>2.36) continue
    const a = dx*sx + dy*sy, b = (dy*sx-dx*sy)/flatten
    let dist = -1
    for (const [px,py] of planes) dist = max(dist,a*px + b*py)
    if (dist>1.49) continue
    const i = at(u,v), grain = sand(u&mask,v&mask)
    dist += grain*.09
    const cover = smooth(.5+(1-dist)*r)
    const shade = (1-smooth((dist-.93)/.54))*.30
    const h = max(0,min(1-dist,.55-.16*a+.23*b))
    const color = tone + grain*22 + (random()-.5)*22
    const chip = [color, color-41+quartz*32, color-74+quartz*52]
    for (let c=0;c<3;c++) {
      const j = 4*i+c
      rgb[j] = mix(rgb[j]*(1-shade),mix(chip[c],rgb[j],dust),cover)
    }
    bed[i] *= 1-cover
    relief[i] += peak*r*h - shade*.35
  }
}

// Short shadows from the loose aggregate and the tread walls. Evaluate
// these before adding the underlying soil, which already carries shading.
const delta = (field,x,y,dx,dy) => field[at(x-dx,y-dy)]-field[at(x+dx,y+dy)]
for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
  const i = at(x,y), h = relief[i]
  const slope = delta(relief,x,y,1,0)*.46 + delta(relief,x,y,0,1)*.86
  let occlusion = 0
  for (const d of [1,3,7,13])
    occlusion = max(occlusion,(relief[at(x-(d>>1),y-d)]-h)/d-.18)
  const light = 1 - .27*Math.tanh(slope) - .42*clamp(occlusion)
  for (let c=0;c<3;c++) rgb[4*i+c] *= light
  bed[i] += h
}

function save(name,quality) {
  ctx.putImageData(image,0,0)
  const data = canvas.toBuffer('image/webp',quality)
  writeFileSync('dist/assets/'+name+'-ultra.webp',data)
  console.log(name,quality,data.length)
}
save('dirt',88)

function gradient(x,y,dx,dy) {
  return .34*delta(bed,x,y,dx,dy) + .24*delta(bed,x,y,dx*3,dy*3) +
    .13*delta(bed,x,y,dx*6,dy*6)
}
for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
  const i = at(x,y), dx = gradient(x,y,1,0), dy = gradient(x,y,0,1)
  const k = 127/sqrt(1+dx*dx+dy*dy)
  rgb[4*i] = 128+dx*k
  rgb[4*i+1] = 128+dy*k
  rgb[4*i+2] = 128+bed[i]*72-18*smooth((abs(x/size-.5)-.26)*5)
}
save('blocks',88)
