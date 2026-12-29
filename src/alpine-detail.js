// Near-field scenery for the PC renderer. Keep the RNG independent of the
// survey, the collision objects and the tree placements used to bake shadows.
const { abs, sin, cos, floor, PI } = Math
const slab = 80
const vertexLimit = 28672 // projected[] in the portable rasterizer
const tint = ([r,g,b], light) => [r * light, g * light, b * light]

function sequence(start, salt) {
  let state = Math.imul(start + 109, 0x9e3779b1) ^ salt
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}

// Each road cell is split along its upper-left to lower-right diagonal.
// Interpolate the actual drawn triangle, including the coarser portable grid,
// so even the little stones touch the ground on banked turns and jumps.
function makeSampler(road, start, line) {
  const { position, drain, chart } = road.attributes
  const stride = road.userData.columns
  const rows = position.count / stride - 1
  // The shoulder offsets are constant along a slab. At the final lookout
  // the trail's material fades out, so use the first row's unmixed UVs.
  const width = line(start).w
  return (s, side, offset, surveyed = false) => {
    if (s < start || s >= start + slab || s < -29 || s > 2538) return
    // Abutments, avalanche gallery, the four waterfall crossings and flume.
    if ((s >= 516 && s <= 652) || (s >= 1603 && s <= 1758)) return
    if (!surveyed && (abs(s - 1037) < 6 || abs(s - 1305) < 6 ||
        (s > 2073 && s < 2086) || abs(s - 2254) < 5)) return

    const r = line(s), row = (s - start) * rows / slab
    const u = side * (1 + offset / (offset < 0 ? r.w : width))
    let col = 0
    while (col < stride - 2 && drain.getX(col + 1) < u) col++
    const t = (u - drain.getX(col)) / (drain.getX(col + 1) - drain.getX(col))
    const a = floor(row) * stride + col
    const v = row - floor(row), b = a + (t > v ? 1 : stride), c = a + stride + 1
    const wa = 1 - Math.max(t, v), wb = abs(t - v), wc = Math.min(t, v)
    // chart.w stores the height over the lake/river, or 4 on dry ground.
    if (chart.getW(a)*wa + chart.getW(b)*wb + chart.getW(c)*wc < .38) return
    const p = position.array
    const at = i => p[3*a + i]*wa + p[3*b + i]*wb + p[3*c + i]*wc
    return { x:at(0), y:at(1), z:at(2), canopy:r.f }
  }
}

// The mesh needs no image UVs. Store the square of the height above
// each root there for a continuous wind bend, also in the shadow pass.
function flex(batch,start,y){
  for(let i=start;i<batch.st.length/2;i++){
    const height=Math.max(0,batch.xyz[i*3+1]-y)
    batch.st[i*2+1]=Math.min(height*height,1)
  }
}

function tuft(batch, {x,y,z,canopy}, height, dry, rand, count, seedHeads = 0) {
  const start = batch.st.length / 2
  const angle = rand() * 2 * PI
  const light = (.66 + rand() * .46) * (1 - .38 * canopy)
  const olive = [.076 + .268 * dry, .173 + .076 * dry, .016 + .029 * dry]
  const root = tint(olive, light * .105)
  const mid = tint(olive, light * .61), ridge = tint(olive, light * .91)
  const wind = .12 * sin(.63 * x + .24 * z)
  for (let j = 0; j < count; j++) {
    // Each blade has a folded V section and a tapered, outward-curling tip.
    const a = angle + j * 2.4 + rand() * .42, u = cos(a), v = sin(a)
    const seed = j < seedHeads
    const h = height * (.58 + .53 * rand()), reach = h * (.2 + (seed ? .21 : .76) * rand())
    const w = seed ? .009 : .012 + (rand() + .42) * height * .047
    const tip = tint(olive, light * (1.04 + .73 * rand()))
    const i = batch.point([x + .025*reach*u, y - .045, z + .025*reach*v], 0, 0, root)
    const mx = x + u*reach*.37 + wind*h*.4, mz = z + v*reach*.37, my = y + .51*h
    batch.point([mx - w*v, my, mz + w*u], 0, .5, mid)
    batch.point([mx - .38*w*u, my + .32*w, mz - .38*w*v], .5, .5, ridge)
    batch.point([mx + w*v, my, mz - w*u], 1, .5, mid)
    const X = x + u*reach + wind*h, Y = y+h, Z = z + v*reach
    const end = batch.point([X,Y,Z], .5, 1, tip)
    batch.idx.push(i,i+1,i+2, i,i+2,i+3, i+1,end,i+2, i+2,end,i+3)
    if (seed) {
      const gold = tint([.68,.46,.154],light), w = .012 + h*.027
      for (let k = 0; k < 3; k++) {
        const theta = a + k*2*PI/3
        batch.point([X + u*h*.06 + w*cos(theta), Y + h*.11, Z + v*h*.06 + w*sin(theta)],0,0,gold)
        const next = end + 1 + (k+1)%3
        batch.idx.push(end,end+1+k,next, next,end+1+k,end+4)
      }
      batch.point([X+u*h*.19,Y+h*.24,Z+v*h*.19],0,0,tint(gold,1.3))
    }
  }
  flex(batch,start,y)
}

// Each frond follows a different arch, with a raised midrib and pairs of
// swept leaflets. The shorter broad-leaved variety fills the shaded banks.
function fern(batch, {x,y,z,canopy}, height, broad, rand, portable) {
  const start = batch.st.length / 2
  const angle = rand()*2*PI
  const light = (.61 + rand()*.59) * (1 - .28*canopy)
  const green = tint(broad ? [.105,.147,.019] : [.069,.136,.013], light)
  const root = batch.point([x,y-.045,z], 0, 0, tint(green,.15))
  const fronds = portable ? 3 : broad ? 8 : 7
  const pairs = portable ? 3 : broad ? 5 : 8
  for (let j = 0; j < fronds; j++) {
    const a = angle + j*2.4 + rand()*.49, u = cos(a), v = sin(a)
    const h = height * (.62 + .5 * rand()), length = height * (.44 + .91 * rand())
    const droop = .29 + rand()*.35, width = (.116 + .11*rand())*height
    let prev = root
    for (let k = 1; k <= pairs; k++) {
      const t = k/(pairs+1), w = width*sin(PI*t)**.66
      const X = x + u*length*t, Z = z + v*length*t
      const Y = y + h*t*(1 + droop*2.1 - t*droop*2.9)
      const next = batch.point([X,Y,Z], .5, t, tint(green,.34 + t*1.14))
      for (let side = -1; side <= 1; side += 2) {
        const tip = batch.point([X - v*w*side, Y - w*.57, Z + u*w*side],
          (side+1)/2, t, tint(green, (.42 + t*.67)*(.67 + .68*rand())))
        if (side > 0) batch.idx.push(prev,tip,next)
        else batch.idx.push(prev,next,tip)
        if (!broad && !portable) {
          // A narrow inner notch keeps pinnate leaves separate in silhouette.
          const inner = batch.point([X - v*w*side*.73 - u*length*.077,
            Y - w*.69 - h*.067, Z + u*w*side*.73 - v*length*.077],0,t,tint(green,.42 + .37*t))
          if (side > 0) batch.idx.push(prev,inner,tip)
          else batch.idx.push(prev,tip,inner)
        } else if (k > 1) {
          const last = prev + (side < 0 ? 1 : 2)
          if (side > 0) batch.idx.push(last,tip,prev)
          else batch.idx.push(last,prev,tip)
        }
      }
      prev = next
    }
    const tip = batch.point([x + length*u, y+h*(1-droop*.8), z + length*v],.5,1,tint(green,1.48))
    batch.idx.push(prev,tip,prev+1, prev,prev + (!broad && !portable ? 3 : 2),tip)
  }
  flex(batch,start,y)
}

const blooms = [
  [.95, .76, .46], [.97, .44, .014], [.33, .18, .72], [.91, .21, .29]
]
function flower(batch, {x,y,z,canopy}, color, rand) {
  const start = batch.st.length / 2
  const a = rand()*2*PI, u = cos(a), v = sin(a)
  const h = .24 + rand() * .26, r = .031 + rand() * .031
  const X = x + u*h*.27, Y = y+h, Z = z + v*h*.27
  const stem = [.067,.115,.016]
  const base = batch.xyz.length/3
  for (let k = 0; k < 3; k++) {
    const theta = a + k*2*PI/3, dx = cos(theta), dz = sin(theta)
    batch.point([x + .009*dx, y-.022, z + .009*dz],0,0,[.017,.032,.01])
    batch.point([X + .006*dx, Y, Z + .006*dz],0,1,stem)
    const i = base + 2*k, next = base + (2*k+2)%6
    batch.idx.push(i, i+1, next, next, i+1, next+1)
  }
  // Shallow tilted cup with five lobes and a warm pollen centre.
  const light = (.81 + .29*rand()) * (1 - .37*canopy)
  const pollen = tint([1,.38,.016], light)
  const outer = tint(color, light), inner = tint(color, .53*light)
  const centre = batch.point([X,Y,Z], .5, .5, pollen)
  for (let j = 0; j < 10; j++) {
    const d = j % 2 ? .46*r : r, angle = j*PI/5
    const side = d*cos(angle), fwd = d*sin(angle)
    batch.point([X + u*fwd*.81 - v*side, Y + d*.38 - fwd*.59, Z + v*fwd*.81 + u*side],
      0, 0, j % 2 ? inner : outer)
    batch.idx.push(centre, centre + j + 1, centre + (j+1)%10 + 1)
  }
  flex(batch,start,y)
}

function pebble(batch, {x,y,z,canopy}, rand) {
  const a = 2*PI*rand(), u = cos(a), v = sin(a)
  const r = .027 + .076 * rand()**2, h = r * (.31 + .37*rand())
  const tone = (.055 + .19 * rand()) * (1 - .33*canopy)
  const base = tint(rand() < .61 ? [1,.84,.68] : [.79,.81,.82], tone)
  const top = batch.point([x + .21*r*u, y+h, z + .21*r*v], 0, 0, base)
  batch.point([x, y-r, z], 0, 0, tint(base,.18))
  for (let j = 0; j < 5; j++) {
    const angle = j*2*PI/5, d = r * (.76 + rand()*.39)
    const dx = cos(angle)*d, dz = sin(angle)*d*.71
    batch.point([x+u*dx-v*dz, y+h*(rand()*.41-.04), z+v*dx+u*dz],
      0, 0, tint(base, .26 + .54*rand()))
    const next = top + 2 + (j+1)%5
    batch.idx.push(top, next, top+2+j, top+1, top+2+j, next)
  }
}

// One extra draw per visible section. The GPU uses vertex colours and
// wind weights. The portable renderer reuses an untextured material.
export function alpineDetail(group, Batch, Mesh, material, line, survey) {
  const start = group.userData.station
  const road = group.children.find(mesh => mesh.material.name === 'road').geometry
  const portable = road.attributes.position.count / road.userData.columns === slab + 1
  const sample = makeSampler(road, start, line)
  const batch = new Batch()
  const cover = sequence(start, 0x7f396ac9)
  const rock = sequence(start, 0x29b0ef13)
  const flowerRand = sequence(start, 0xf3a07e29)
  const grass = sequence(start, 0xb98c45ab)
  const patch = sequence(start, 0x14bd2836)
  // Preserve the landscape survey's species and distribution, including
  // clearings made for the mill, bridge, gallery and waterfall channels.
  for (const { r, u, h, type } of survey(start).plants) {
    const side = Math.sign(u), d = abs(u) - r.w
    const p = sample(r.s, side, d, true)
    if (!p) continue
    if (portable && batch.xyz.length / 3 > vertexLimit - 60) break
    if (!portable && h>.22){
      // A broken fringe of shorter stems fills the gaps at the base of
      // tall grasses and ferns. Each root follows the slope independently.
      for(let j=0;j<3;j++){
        const q=sample(r.s+.68*(patch()-.5),side,d+.55*(patch()-.5),true)
        if(q && abs(q.y-p.y)<.46)tuft(batch,q,h*(.26+.43*patch()),type===0?.81:.13,patch,6)
      }
    }
    if (type === 1 || type === 3) {
      fern(batch, p, h, type === 3, cover, portable)
    } else {
      const heads = type === 0 && h > .26 ? (portable ? 1 : 3) : 0
      tuft(batch, p, h, type === 0 ? .55 + cover()*.44 : .23, cover,
        portable ? 4 : 9 + floor(cover()*5), heads)
      if (type === 2) {
        const color = blooms[floor(cover()*2)]
        flower(batch, p, color, cover)
        if (!portable) for (let j = 0; j < 2; j++) {
          const root = sample(r.s + cover()*.46 - .23, side, d + cover()*.32 - .16)
          if (root) flower(batch, root, color, cover)
        }
      }
    }
  }
  // The rock arch has its own survey. Each lip root is shared by two
  // crossing quads with the same base colour, embedded 40% of their height.
  if (group.userData.archTufts) {
    const {position, color} = group.userData.archTufts
    for (let i = 0; i < position.count; i += 4) {
      if (abs(color.getX(i)-.17) > .0001 || abs(color.getY(i)-.19) > .0001) continue
      const x = (position.getX(i)+position.getX(i+1))*.5
      const z = (position.getZ(i)+position.getZ(i+1))*.5
      const h = (position.getY(i+2)-position.getY(i))/1.4
      const y = position.getY(i)+.4*h
      if (portable && batch.xyz.length/3 > vertexLimit - 50) break
      tuft(batch, {x,y,z,canopy:.31}, h, .66, cover, portable ? 4 : 9, 1)
      i += 4
    }
  }
  for (let j = 0; j < (portable ? 174 : 270); j++) {
    if (portable && batch.xyz.length / 3 + 7 > vertexLimit) break
    const p = sample(start + slab*rock(), j%2 ? 1 : -1, rock()*.71 - .33)
    if (p) pebble(batch, p, rock)
  }
  for (let j = 0; j < (portable ? 9 : 15); j++) {
    const s = start + slab*flowerRand(), edge = .48 + flowerRand()*1.34
    if (flowerRand() < .69*line(s).f) continue
    const color = blooms[floor(flowerRand()*blooms.length)]
    const n = 4 + floor(flowerRand()*6)
    for (let k = 0; k < n; k++) {
      if (portable && batch.xyz.length / 3 + 17 > vertexLimit) break
      const p = sample(s + flowerRand()*1.36 - .68, j%2 ? 1 : -1, edge + flowerRand()*.61 - .305)
      if (p) flower(batch, p, color, flowerRand)
    }
  }
  for (let j = 0; j < (portable ? 49 : 94); j++) {
    const s = start + slab*grass(), edge = .28 + grass()**1.65*1.93
    const dry = (.18 + .82*grass())*(1 - .46*line(s).f)
    const h = .13 + grass()*.25
    for (let k = 0; k < 5; k++) {
      if (portable && batch.xyz.length / 3 + 25 > vertexLimit) break
      const d = abs(edge + grass()*.57 - .285) + .064
      const p = sample(s + grass()*1.35 - .675, j%2 ? 1 : -1, d)
      if (p) tuft(batch, p, h * Math.min(1, .49 + d), dry, grass, portable ? 5 : 7)
    }
  }
  if (!batch.xyz.length) return null
  const mesh = new Mesh(batch.geometry('post'), material)
  mesh.name = 'Alpine verge'
  mesh.visible = false
  mesh.castShadow = mesh.receiveShadow = true
  mesh.layers.enable(2)
  // Reflect the verge along the water. Mirrored cameras use layer 1.
  if ((start >= 480 && start <= 640) || (start >= 1120 && start < 1440) ||
      (start >= 1760 && start < 2320)) mesh.layers.enable(1)
  group.add(mesh)
  return mesh
}
