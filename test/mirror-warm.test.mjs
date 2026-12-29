import test from 'node:test'
import assert from 'node:assert/strict'
import {presentation} from '../src/presentation.js'
import {waterMirrors} from '../src/runtime/renderer.js'
import {$a as PerspectiveCamera, Ha as Scene, Aa as Texture, u as gorge} from '../src/runtime/landscape.js'

function setup(webGPU){
  const scene=new Scene(), camera=new PerspectiveCamera(65,16/9,.18,23000)
  camera.position.set(0,gorge+8,0)
  camera.lookAt(0,gorge,-40)
  const initial=[{},3,1]
  let state=initial
  const renderer={
    backend:{isWebGPUBackend:webGPU,isWebGLBackend:!webGPU},
    coordinateSystem:webGPU?2001:2000,
    getRenderTarget:()=>state[0],getActiveCubeFace:()=>state[1],getActiveMipmapLevel:()=>state[2],
    setRenderTarget(target,face=0,mip=0){state=[target,face,mip]}
  }
  const mirror=waterMirrors(renderer,scene,camera,{},new Texture())
  return {renderer,scene,camera,mirror,restored:()=>assert.deepEqual(state,initial)}
}

for(const gpu of [true,false])test('Ultra prepares the first bridge reflection before racing on '+(gpu?'WebGPU':'WebGL'),async()=>{
  const {renderer,scene,camera,mirror,restored}=setup(gpu)
  const viewport=presentation(renderer)
  viewport.request(1920,1080,2,'Ultra')
  let ready,view,disposed=0,draws=0
  renderer.initRenderTarget=target=>{
    ready=target
    assert.deepEqual([target.width,target.height,target.samples],[3840,2160,0])
    target.addEventListener('dispose',()=>disposed++)
  }
  renderer.compileAsync=async(world,c)=>{
    assert.equal(world,scene)
    assert.equal(renderer.getRenderTarget(),ready)
    assert.notEqual(c,camera)
    assert.equal(c.layers.mask,2)
    assert.equal(c.coordinateSystem,renderer.coordinateSystem)
    view=c
    await Promise.resolve()
    assert.equal(renderer.getRenderTarget(),ready)
  }
  renderer.render=(world,c)=>{
    assert.equal(world,scene)
    assert.equal(c,view)
    assert.equal(renderer.getRenderTarget(),ready)
    draws++
  }
  await mirror.warm(viewport.width,viewport.height,'Ultra')
  restored()
  assert.ok(ready&&view)
  assert.equal(camera.layers.mask,1)
  assert.equal(mirror.target,null)
  assert.equal(draws,0)
  renderer.setRenderTarget(null)
  const field=new Float32Array(192)
  const snap={eye:camera.position.toArray(),station:492,whitewater:true,quality:'Ultra',
    ridgeSlopes:field,silhouetteRidgeHeights:field,ridgeDistances:field}
  assert.equal(mirror.update(snap,viewport.width,viewport.height),true)
  assert.equal(mirror.target,ready)
  assert.equal(draws,1)
  assert.equal(disposed,0)
})

test('warm-up skips lower presets and restores the active cube face and mip after a compile failure',async()=>{
  const {renderer,mirror,restored}=setup(false)
  renderer.compileAsync=async()=>{throw Error('compiler unavailable')}
  for(const preset of ['Speed','Auto','High'])await mirror.warm(1920,1080,preset)
  await assert.rejects(mirror.warm(1920,1080,'Ultra'),/compiler unavailable/)
  restored()
  assert.equal(mirror.target,null)
})
