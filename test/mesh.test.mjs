import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {conifer} from '../src/conifers.js'
import {granite} from '../src/granite.js'
import {unpackMassif,SUN,SIZE,CELLS,MAP} from '../src/alps.js'
import {snapshotFactory,LUT_SIZES} from '../src/climate.js'
import {reset} from '../src/physics.js'

test('all instanced detail levels have finite vertices, normals and indices',()=>{
  for(let shape=0;shape<4;shape++)for(let level=0;level<3;level++){
    const meshes={...conifer(shape,level),...granite(shape,level)}
    for(let g of Object.values(meshes)){
      const a=g.attributes,n=a.position.count
      assert.equal(a.normal.count,n);assert.equal(a.uv.count,n);assert.equal(a.color.count,n)
      assert.ok(g.index.array.every(v=>v<n))
      assert.ok(Object.values(a).every(attr=>attr.array.every(Number.isFinite)))
    }
  }
})
test('continuous 16 km outer ring, sky tables and serializable per-frame profile',()=>{
  const data=read('dist/assets/eagle.bin')
  const field=unpackMassif(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))
  assert.equal(SIZE,16000);assert.equal(MAP,1024);assert.equal(CELLS,160)
  assert.equal(field.indices.length,160*160*6)
  assert.equal(field.xyz.length,161*161*3)
  for(let j=0;j<=160;j++)for(let i=0;i<3;i++)assert.ok(Math.abs(field.xyz[3*j*161+i]-field.xyz[3*(j*161+160)+i])<.001)
  assert.deepEqual(LUT_SIZES,{transmittance:[256,64],multiScatter:[32,32],skyView:[192,108]})
  const get=snapshotFactory(field)
  const frame=get(reset(),{x:0,y:1.6,z:0},.2,'Auto')
  assert.deepEqual(frame,JSON.parse(JSON.stringify(frame)))
  assert.equal(frame.ridgeSlopes.length,192)
  assert.equal(frame.silhouetteRidgeHeights.length,192)
  assert.ok(Math.max(...frame.silhouetteRidgeHeights)>2150)
  assert.ok(Math.abs(Math.hypot(...SUN)-1)<1e-6&&SUN[0]<0)
})
