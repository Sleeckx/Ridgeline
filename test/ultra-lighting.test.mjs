import test from 'node:test'
import assert from 'node:assert/strict'
import {createAtmosphere} from '../src/runtime/atmosphere.js'
import {xa as Vector3,Ha as Scene} from '../src/runtime/landscape.js'

// Build the real lighting, sky and shadow scene graph. Leave device
// allocation and drawing to the browser.
function sky(quality,backend){
  const renderer={
    backend,shadowMap:{},coordinateSystem:2000,xr:{enabled:false},
    hasInitialized:()=>true,getClearColor:c=>c,getActiveCubeFace:()=>0,
    getActiveMipmapLevel:()=>0,getMRT:()=>null,setMRT(){},
    getRenderTarget:()=>null,setRenderTarget(){},render(){}
  }
  const scene=new Scene()
  const atmosphere=createAtmosphere(renderer,scene,new Uint8Array(256*256*4),
    new Uint8Array(256*256*32*4),quality)
  const key=scene.children.find(child=>child.isDirectionalLight)
  return {scene,atmosphere,shadow:key.shadow}
}

test('Ultra uses the full shadow atlas, square texels and a stabilized light grid',()=>{
  const {atmosphere,shadow}=sky('Ultra',{device:{limits:{maxTextureDimension2D:8192}}})
  const eye=new Vector3(13.71,-4.58,-113.15)
  const bounds=atmosphere.shadowPass(eye,.27,0,'Ultra',false)
  assert.deepEqual(shadow.mapSize.toArray(),[8192,6144])
  assert.equal(typeof shadow.filterNode,"function")
  const {camera,center,across,upright}=bounds
  const size=(camera.right-camera.left)/shadow.mapSize.x
  assert.equal(size,(camera.top-camera.bottom)/shadow.mapSize.y)
  for(const axis of [across,upright]){
    const texel=center.dot(axis)/size
    assert.ok(Math.abs(texel-Math.round(texel))<1e-8)
  }
  assert.equal(atmosphere.tables.view.target.width,512)
  assert.equal(atmosphere.environment.width,512)
  shadow.needsUpdate=false
  for(let i=1;i<=180;i++){
    shadow.needsUpdate=false
    assert.equal(atmosphere.shadowPass(eye,.27,i/180,'Ultra',false),bounds)
    assert.equal(shadow.needsUpdate,true)
  }
  assert.equal(atmosphere.shadowPass(eye,.27,.006,'Ultra',true),bounds)
})

test('lighting changes follow the preset and respect the smaller WebGL dimension limit',()=>{
  const gl={MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,getParameter:id=>id===1?8192:4096}
  const {atmosphere,scene,shadow}=sky('High',{gl})
  const eye=new Vector3()
  const {environment}=atmosphere
  const original=scene.environmentIntensity
  const baselineFilter=shadow.filterNode
  assert.equal(environment.width,256)
  assert.equal(atmosphere.tables.view.target.width,192)
  assert.deepEqual(shadow.mapSize.toArray(),[960,640])
  atmosphere.shadowPass(eye,0,0,'Ultra',false)
  assert.deepEqual(shadow.mapSize.toArray(),[4096,3072])
  assert.ok(scene.environmentIntensity>original)
  assert.equal(atmosphere.environment,environment)
  atmosphere.shadowPass(eye,0,.01,'Auto',false)
  assert.deepEqual(shadow.mapSize.toArray(),[960,640])
  assert.equal(shadow.filterNode,baselineFilter)
  assert.equal(scene.environmentIntensity,original)
  atmosphere.shadowPass(eye,0,.02,'Speed',false)
  assert.equal(shadow.intensity,0)
})

test('both sun projections refresh on every draw with no camera or time threshold',()=>{
  const {atmosphere,shadow}=sky('Ultra',{device:{limits:{maxTextureDimension2D:8192}}})
  const eye=new Vector3(13.71,-4.58,-113.15)
  const distant=atmosphere.distantMask.shadow
  assert.notEqual(distant,shadow)
  assert.equal(shadow.shadowNode,atmosphere.daylight)
  for(let i=0;i<200;i++){
    shadow.needsUpdate=distant.needsUpdate=false
    const bounds=atmosphere.shadowPass(eye,0,1.5,'Ultra',false)
    assert.ok(shadow.needsUpdate&&distant.needsUpdate)
    assert.equal(bounds.outer.camera,distant.camera)
    assert.ok(distant.camera.right>3*shadow.camera.right)
  }
  assert.deepEqual(distant.mapSize.toArray(),[4096,3072])
})
