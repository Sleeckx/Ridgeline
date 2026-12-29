import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group} from 'three/webgpu'
import {flyingRig} from '../src/airshot.js'
import {reset} from '../src/physics.js'
import {machineSurface} from '../src/machine.js'

// Render a plate at the rider's centre, with an overhead camera looking
// down at the deck. At a 3:4 solar angle the centre of its shadow should
// be displaced 0.6825 m. Hold magnification fixed as the drone climbs.
async function setup(){
  const {instance:{exports:r}}=await WebAssembly.instantiate(readFileSync(new URL('../dist/raster.wasm',import.meta.url)))
  const w=168,h=62,ppm=48
  r.memory.grow(3)
  let ptr=Number(r.__heap_base.value)
  function reserve(bytes){
    const base=ptr
    ptr=(ptr+bytes+15)&~15
    return base
  }
  const memory=r.memory.buffer,pixels=reserve(4*w*h),depth=reserve(4*w*h)
  const output=new Uint32Array(memory,pixels,w*h)
  const vertices=reserve(160),order=reserve(48),model=reserve(64),normal=reserve(48),tint=reserve(12)
  const env=new Float32Array(memory,r.environment(),625),camera=new Float32Array(memory,r.camera(),16)
  env[6]=-.6;env[7]=.8;env[22]=1140;env[27]=1;env[611]=1;env[613]=1
  camera.set([1,0,0,0,0,0,1,0,0,-1,0,0,0,0,0,1])
  const transform=new Float32Array(memory,model,16)
  transform.set([1,0,0,0,0,1,0,0,0,0,1,0,0,.91,0,1])
  new Float32Array(memory,normal,12).set([0,1,0,0,1,0,0,1,0,0,1,0])
  new Float32Array(memory,tint,3).fill(1)
  new Uint32Array(memory,order,12).set([0,1,2,0,2,3,2,1,0,3,2,0])
  const texture=reserve(16)
  new Uint32Array(memory,texture,4).fill(0xffffffff)
  r.tex(0,0,1,1,0,0,0,10)
  r.tex(1,0,1,1,0,0,0,14)
  r.tex(2,0,2,2,texture,0,0,2)
  r.tex(15,0,2,2,texture,0,0,0)
  const dry=reserve(128*246)
  r.trail(dry,128,246)
  function square(width){
    const a=new Float32Array(memory,vertices,40)
    for(const [j,[x,z]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()){
      a.set([x*width,0,z*width,.5,.5,.66,.5,.5,0,0],j*10)
    }
  }
  return (distance,material,mode,offset=0)=>{
    output.fill(0)
    env[18]=distance;camera[14]=-distance;env[615]=mode;transform[12]=offset
    r.begin(w,h,pixels,depth,ppm*distance)
    square(.21)
    if(mode)r.instances(vertices,4,order,12,0,model,tint,normal,1,0,0,0)
    square(2)
    r.batch(vertices,4,order,6,material)
    return Array.from(output.subarray(w*h/2+w/2-40,w*h/2+w/2+74),p=>p&255)
  }
}
test('rider shadow follows its caster on wood and dirt across the full drone range',async()=>{
  const draw=await setup()
  for(const material of [1,2]){
    for(const distance of [5,17.99,18.01,18.99,19.01,25.6,32]){
      const lit=draw(distance,material,0)
      const shadow=draw(distance,material,2)
      const intensity=lit.map((x,j)=>x-shadow[j])
      const shift=draw(distance,material,2,.66)
      const chase=draw(distance,material,1)
      assert.ok(intensity[73]>90,'missing shadow at '+distance+' m')
      assert.ok(Math.abs(shadow[40]-lit[40])<2,'helmet cannot see own mesh')
      assert.ok(chase[40]>shadow[40]+20,'physical model visible to drone')
      assert.equal(chase[73],shadow[73])
      assert.ok(Math.abs(shift[73]-lit[73])<2&&shift[104]<lit[104]-90,'casting follows moving bike')
      const edge=intensity.slice(57,66)
      assert.ok(new Set(edge).size>=6 && edge.every((v,i)=>!i||v>=edge[i-1]),'soft monotone falloff')
      const center=intensity.reduce((sum,v,i)=>sum+(i-40)*v,0)/intensity.reduce((a,b)=>a+b,0)/48
      assert.ok(Math.abs(center-.6825)<.04,'projection follows solar angle')
    }
  }
})

test('switching in and out of helmet view keeps the same rider, fork and wheels in the sun pass',()=>{
  const rig=flyingRig(new Group(),machineSurface(null,true),null,true)
  const p=reset()
  const parts=rig.group.children
  const poses=()=>parts.map(m=>m.instanceMatrix.array.slice(0,16))
  rig.draw(p,true,1,false,false)
  const chase=poses()
  for(const helmet of [true,false,true]){
    if(helmet)rig.draw(p,false)
    rig.draw(p,true,1,false,helmet)
    assert.ok(rig.group.visible&&parts.length>5)
    assert.ok(parts.every(m=>m.castShadow&&m.layers.isEnabled(2)))
    assert.ok(parts.every(m=>m.layers.isEnabled(0)===!helmet))
    assert.deepEqual(poses(),chase)
  }
})
