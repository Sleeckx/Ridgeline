import test from 'node:test'
import assert from 'node:assert/strict'
import {ultraBudget,sceneViewport} from '../src/ultra-budget.js'
import {Ca as RenderTarget,Ba as Vector4} from '../src/runtime/landscape.js'

test('only sustained pressure changes supersampling, with a native floor and slow recovery',()=>{
  const b=ultraBudget()
  const frames=(n,ms)=>{for(let i=0;i<n;i++)b.sample(ms)}
  frames(50,22)
  assert.equal(b.scale(2,1),1)
  b.configure(true)
  b.sample(28);frames(10,9)
  assert.equal(b.scale(2,1),1)
  frames(6,16)
  assert.equal(b.scale(2,1),.875)
  frames(15,18)
  assert.equal(b.scale(2,1),.875)
  frames(10,18)
  assert.equal(b.scale(2,1),.75)
  assert.equal(b.scale(2,1.75),.875)
  assert.equal(b.scale(1.3,2),1)
  frames(50,9)
  assert.equal(b.scale(2,1),.75)
  frames(130,9)
  assert.equal(b.scale(2,1),1)
  b.reset()
  b.sampleGPU(18);frames(6,10)
  assert.equal(b.scale(2,1),.875)
  frames(60,12)
  assert.equal(b.scale(2,1),.875)
  b.configure(false)
  assert.equal(b.scale(2,1),1)
})

test('changing viewport never reallocates the HDR target and restores full coverage',()=>{
  const t=new RenderTarget(3840,1890,{samples:4}),extent=new Vector4()
  let disposed=0
  t.addEventListener('dispose',()=>disposed++)
  for(const scale of [1,.875,.75,.875,1]){
    sceneViewport(t,scale,extent)
    assert.equal(t.scissorTest,scale!==1)
    assert.deepEqual(t.viewport.toArray(),[0,0,Math.round(3840*scale),Math.round(1890*scale)])
    assert.ok(t.scissor.equals(t.viewport))
    assert.equal(t.samples,4)
    assert.ok(Math.abs(extent.x*3840-t.viewport.width)<1e-8)
    assert.ok(Math.abs(extent.y*1890-t.viewport.height)<1e-8)
  }
  assert.equal(disposed,0)
})
