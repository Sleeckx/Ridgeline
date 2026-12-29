import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Two vertical rail faces sit either side of the rider plate. Their centres
// share one light-space texel but project onto distinct pixels in the camera.
async function rail(){
  const {instance:{exports:r}}=await WebAssembly.instantiate(readFileSync(new URL('../dist/raster.wasm',import.meta.url)))
  const size=97,focal=160,eye=4
  r.memory.grow(2)
  let ptr=Number(r.__heap_base.value)
  const reserve=n=>{const p=ptr;ptr+=(n+15)&~15;return p}
  const memory=r.memory.buffer,pixels=reserve(4*size*size),depth=reserve(4*size*size)
  const image=new Uint32Array(memory,pixels,size*size)
  const verts=reserve(160),order=reserve(48),model=reserve(64),normal=reserve(48),tint=reserve(12)
  const env=new Float32Array(memory,r.environment(),625)
  env[7]=.8;env[18]=.91;env[19]=eye;env[22]=1140;env[27]=env[611]=env[613]=1
  new Float32Array(memory,r.camera(),16).set([1,0,0,0,0,1,0,0,0,0,1,0,0,-.91,-eye,1])
  new Float32Array(memory,model,16).set([1,0,0,0,0,1,0,0,0,0,1,0,0,.91,0,1])
  new Float32Array(memory,normal,12).set([0,0,1,0,0,1,0,0,1,0,0,1])
  new Float32Array(memory,tint,3).fill(1)
  new Uint32Array(memory,order,12).set([0,1,2,0,2,3,2,1,0,3,2,0])
  for(const type of [0,10,14])r.tex(type,0,1,1,0,0,0,type)
  function face(y,z){
    const data=new Float32Array(memory,verts,40)
    for(const [i,[x,h]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries())
      data.set([x*.34,y+h*.26,z,.5,.5,.75,.75,.75,0,0],i*10)
  }
  return (material,sun,side,cast)=>{
    image.fill(0)
    env[8]=sun*.6;env[615]=cast?2:0
    r.begin(size,size,pixels,depth,focal)
    if(cast){
      face(0,0)
      r.instances(verts,4,order,12,10,model,tint,normal,1,0,0,0)
    }
    return [-1,1].map(sign=>{
      const z=sign*side*.45,dy=sign*.6
      face(.91+dy,z)
      r.batch(verts,4,order,12,material)
      return image[48+size*Math.round(48-dy*focal/(eye-z))]&255
    })
  }
}

for(const material of [0,14])test(`bridge material ${material} receives the rider shadow only downsun`,async()=>{
  const draw=await rail()
  for(const side of [-1,1]){
    const lit=draw(material,side,side,false)
    const [below,above]=draw(material,side,side,true)
    assert.ok(lit.every(value=>value>120),'both rail faces must render')
    assert.ok(below<lit[0]-45,'missing shadow below the rider')
    assert.ok(Math.abs(above-lit[1])<2,'shadow projected towards the sun')
    assert.deepEqual(draw(material,-side,side,true),draw(material,-side,side,false),
      'reversing the sun must move the shadow off both faces')
  }
})
