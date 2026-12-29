import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,Vector4} from 'three'
import {waterMirrors} from '../src/runtime/renderer.js'
import {$a as PerspectiveCamera, U as lake, q as line, w as pointAt, x as riverHeight, Aa as Texture, Ha as Scene} from '../src/runtime/landscape.js'

function setup(webGPU){
  const scene=new Scene(),camera=new PerspectiveCamera(65,1920/945,.18,23000)
  camera.coordinateSystem=webGPU?2001:2000
  camera.position.set(0,lake+6,0)
  camera.lookAt(0,lake,-40)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  let target=null
  const renderer={
    backend:{isWebGPUBackend:webGPU,isWebGLBackend:!webGPU},
    coordinateSystem:camera.coordinateSystem,getRenderTarget:()=>target,setRenderTarget:t=>target=t,
    render(){}
  }
  const mirror=waterMirrors(renderer,scene,camera,{},new Texture())
  const map=new Float32Array(192)
  const frame={eye:camera.position.toArray(),station:1322,quality:'Ultra',basinVisible:true,
    ridgeSlopes:map,silhouetteRidgeHeights:map,ridgeDistances:map}
  const box=new Box3(new Vector3(-21,lake-.25,-48),new Vector3(-9,lake+.25,-27))
  const mesh={visible:true}
  return {renderer,camera,frame,mirror,surface:{mesh,blocks:[{box}]},box}
}

for(const webGPU of [true,false]){
  test('cropping preserves reflected pixel positions, ripple margin and clip depth on '+(webGPU?'WebGPU':'WebGL'),()=>{
    const {renderer,frame,mirror,surface,box}=setup(webGPU)
    const capture=()=>{
      let view
      renderer.render=(world,cam)=>{view=cam.clone()}
      assert.equal(mirror.update(frame,3840,1890),true)
      const {viewport,scissorTest,scissor}=mirror.target
      if(scissorTest)assert.ok(scissor.equals(viewport))
      const {x,y,width,height}=viewport
      return point=>{
        const ndc=point.clone().project(view)
        return new Vector3(x+(.5+.5*ndc.x)*width,y+(.5-.5*ndc.y)*height,ndc.z)
      }
    }
    const original=capture()
    mirror.surfaces.push(surface)
    const crop=capture()
    const {viewport,scissorTest}=mirror.target
    assert.ok(scissorTest&&viewport.width*viewport.height<3840*1890*.25)
    for(let i=0;i<8;i++){
      const point=new Vector3(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z)
      const pixel=crop(point)
      assert.ok(pixel.distanceTo(original(point))<1e-6)
      assert.ok(pixel.x-viewport.x>3840*.025 && viewport.x+viewport.width-pixel.x>3840*.025)
      assert.ok(pixel.y-viewport.y>1890*.025 && viewport.y+viewport.height-pixel.y>1890*.025)
    }
    frame.quality='High'
    capture()
    assert.equal(mirror.target.scissorTest,false)
    assert.equal(mirror.target.viewport.width,mirror.target.width)
  })
}

test('camera turns and plane changes cannot leave a stale or partial water frame',()=>{
  const {mirror,frame,box,surface}=setup(true)
  mirror.surfaces.push(surface)
  const capture=()=>mirror.update(frame,3840,1890)
  assert.equal(capture(),true)
  assert.equal(mirror.target.scissorTest,true)
  box.translate(new Vector3(0,0,120))
  assert.equal(capture(),false)
  assert.equal(mirror.target,null)
  box.translate(new Vector3(0,4,-120))
  assert.equal(capture(),false)
  surface.mesh.visible=false
  box.translate(new Vector3(0,-4,0))
  assert.equal(capture(),false)
  surface.mesh.visible=true
  box.max.z=12
  assert.equal(capture(),true)
  assert.equal(mirror.target.scissorTest,false)
  assert.ok(mirror.target.viewport.equals(new Vector4(0,0,3840,1890)))
})

test('both river slopes preserve the ripple envelope at full size and after an ultrawide resize',()=>{
  const {renderer,camera,frame,mirror,surface,box}=setup(true)
  mirror.surfaces.push(surface)
  let capture
  renderer.render=(world,cam)=>{capture=cam.clone()}
  for(const [station,width,height] of [[1870,3840,1890],[2105,5760,2160],[2130,3440,1440]]){
    const upstream=station<2110
    const s=station+(upstream?19:12)
    const [x,z]=pointAt(line(s),upstream?-15:-11)
    const center=new Vector3(x,riverHeight(s),z)
    box.setFromCenterAndSize(center,new Vector3(3,.5,3))
    const row=line(station)
    camera.position.set(row.x,row.h+6,row.z)
    camera.lookAt(x,center.y,z)
    camera.aspect=width/height
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    Object.assign(frame,{station,whitewater:true,basinVisible:false,eye:camera.position.toArray()})
    assert.equal(mirror.update(frame,width,height),true)
    const target=mirror.target
    assert.ok(target.scissorTest)
    assert.equal(target.width,Math.min(width,4096))
    const pixel=center.clone().project(capture)
    const {x:left,y:top,width:w,height:h}=target.viewport
    const u=left+(.5+.5*pixel.x)*w, v=top+(.5-.5*pixel.y)*h
    assert.ok(u-left>=target.width*.11&&left+w-u>=target.width*.11)
    assert.ok(v-top>=target.height*.11&&top+h-v>=target.height*.11)
  }
})
