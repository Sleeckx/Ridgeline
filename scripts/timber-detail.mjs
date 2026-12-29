// PC bridge deck, eight 3.85 m by 32 cm sawn planks per repeat.
// Bake bevels, cavities and fasteners so the software and GPU paths agree.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync} from 'node:fs'
import {mix,random,smooth} from '../src/course.js'

const {abs,floor,sin,sqrt,min,max} = Math
const size = 2048, width = size/8, aspect = 3.85/.32, rand = random(0xb407d)
const canvas = createCanvas(size,size), ctx = canvas.getContext('2d')
const image = ctx.createImageData(size,size), data = image.data
const field = Float32Array.from({length:1024*1024},() => rand()*2-1)
function noise(u,v,nx,ny) {
  const x = u*nx, y = v*ny, i = floor(x), j = floor(y)
  const a = i&1023, b = (i+1)&1023, c = (j&1023)*1024, d = ((j+1)&1023)*1024
  const t = smooth(0,1,x-i)
  return mix(mix(field[a+c],field[b+c],t),mix(field[a+d],field[b+d],t),smooth(0,1,y-j))
}
const fixing = () => ({x:.036+rand()*.009,y:.47+rand()*.06,r:.058+rand()*.014,rust:rand()})
for (let board=0;board<8;board++) {
  const shade = .91+.18*rand(), age = .15+.55*rand()
  const pins = [fixing(),fixing()]
  const knots = [.08+rand()*.41, .5+rand()*.41].map((x,i) => ({
    x, y:.16+rand()*.7, scale: (i===board%2 ? 1 : .53)*(.67+rand()*.72), tilt:rand()-.5
  })).filter((k,i) => (board+i*2)%5!==0)
  const checks = Array.from({length:5}, (_,i) => ({
    y:rand(), length:.035+.23*rand(), side:i%2, thickness:.003+.006*rand()
  }))
  for (let j=0;j<width;j++) for (let i=0;i<size;i++) {
    const u = (i+.5)/size, v = (j+.5)/width, z = board + v
    const fiber = noise(u,z,128,64), pores = noise(u,z,512,128), grit = rand()-.5
    // Bend the growth lines around branch cores and expose latewood rings.
    let grain = z + .064*noise(u,z,3,2) + .008*noise(u,z,16,5)
    let knot = 0
    for (const {x,y,scale,tilt} of knots) {
      const dx = (u-x)*6.4/scale, dy = (v-y)/scale+dx*tilt
      const r = sqrt(dx*dx+dy*dy)
      grain -= .122*scale*dy/max(.075,r)*(1-smooth(.06,.68,r))
      const q = r+.005*pores+.011*fiber
      knot += (1-smooth(.044,.124,q))*(17*sin(251*q)-39)
      knot -= 37*(1-smooth(0,.022,abs(q-.088))) + 24*(1-smooth(.018,.04,q))
    }
    const phase = grain*64 + noise(u,grain,3,7)*2.1 + 1.5*sin(10*u+board)
    const ring = sin(phase), early = sin(phase-.69)
    const split = noise(u,grain,7,92), streak = noise(u,grain,11,36)
    const line = noise(u,grain,26,174)
    let value = 163 + 26*noise(u,grain,3,6) + 13*streak + 14*split + 10*line
    value += 6*fiber+6*pores+17*grit + 6*early - 17*smooth(.51,1,ring)
    value -= 37*smooth(.57,.85,split+.17*line) + 16*smooth(.63,.91,line)
    value = value*shade + knot

    // Checks taper from either sawn end. Foreground splinters catch light
    // along just one side of a split.
    const end = min(u,1-u), side = u>.5 ? 1 : 0, pin = pins[side]
    const saw = noise(u,z,32,14)*.007 + .002*pores
    for (const check of checks) {
      if (side!==check.side || end>=check.length) continue
      const d = v-check.y+saw + .02*noise(u,z,8,7)
      const w = check.thickness*(1-end/check.length)
      value += 19*(1-smooth(0,.006,abs(d-w-.003)))
      value -= 82*(1-smooth(0,.005,abs(d)-w))*(1-smooth(.46,1,end/check.length))
    }
    const seam = min(v,1-v)+.006*fiber+.004*pores
    const cut = end*aspect + .005*pores
    const edge = min(seam,cut)
    const lit = (seam<cut ? v<.5 : u<.5)
    value += (lit ? 44 : -16)*(1-smooth(.001,.021,abs(edge-.031)))
    value *= .22+.78*smooth(.005,.023,edge)
    value *= .81+.19*smooth(.011,.09,edge)

    const patina = age + .34*noise(u,z,5,4) + .21*streak
    let red = value*(1.105-.06*patina), green = value*.802, blue = value*(.54+.12*patina)
    // Recessed iron heads, a worn rim, oxide in the grain and a soft
    // contact shadow. Distances use the real deck aspect ratio.
    const dx = (end-pin.x)*aspect*(side ? -1 : 1), dy = v-pin.y
    const r = sqrt(dx*dx+dy*dy)/pin.r + .035*pores
    if (r<3) {
      const stain = (.23+.2*pin.rust)*(1-smooth(.98,2.4,r+.5*split+.2*fiber))
      const socket = 1-smooth(1.05,1.31,r)
      const scale = 1-.77*socket+.12*(1-smooth(0,.27,abs(r-1.42)))
      red *= scale*(1-stain*.44)
      green *= scale*(1-stain*.81)
      blue *= scale*(1-stain)
      const metal = 1-smooth(.81,.95,r)
      const shine = max(0,-(.55*dx+dy)/pin.r)
      const head = 88+40*grit+21*pores+50*shine-28*r+55*smooth(.59,.79,r)*shine
      const rust = smooth(.34,.91,pores*.49+fiber*.36+pin.rust*.54)
      red = mix(red,head+rust*26,metal)
      green = mix(green,head+3-rust*17,metal)
      blue = mix(blue,head+6-rust*42,metal)
    }
    const k = ((board*width+j)*size+i)*4
    data[k] = red
    data[k+1] = green
    data[k+2] = blue
    data[k+3] = 255
  }
}
ctx.putImageData(image,0,0)
const timber = canvas.toBuffer('image/webp',90)
writeFileSync('dist/assets/timber-ultra.webp',timber)
console.log('timber',timber.length)
