import test from 'node:test'
import assert from 'node:assert/strict'

globalThis.location={search:'?track=blacktide'}
const {raceParticles}=await import('../src/runtime/renderer.js')
const {$a:PerspectiveCamera}=await import('../src/runtime/landscape.js')
const {flightCamera}=await import('../src/airshot.js')
const {fitCamera}=await import('../src/viewport.js')
const {reset}=await import('../src/physics.js')
const {line,verge}=await import('../src/course.js')

// Inspect the depth-tested particle stream in camera space. Only count
// opaque clods behind the tyre and large enough to see at 720p.
function pass(view,fps,start=180,state={}){
  const p={...reset(),v:28,rearRate:29/.334,throttle:1,chase:view==='chase',...state}
  const particles=raceParticles(()=>1),camera=new PerspectiveCamera(65,16/9,.19,23000)
  const frame={quality:'Ultra',wind:[.52,.19],cameraView:view}
  let mud=0,spray=0,clods=0,high=0
  for(let i=0;i<=fps;i++){
    const r=line(start+p.v*i/fps)
    Object.assign(p,{time:i/fps,s:r.s,y:verge(r,0),heading:r.a,pitch:Math.atan(r.gr)})
    if(p.chase)flightCamera(camera,p,false)
    else{
      camera.position.set(r.x+8*r.c-3*r.n,p.y+3,r.z+8*r.n+3*r.c)
      camera.lookAt(r.x-2*r.n,p.y+.73,r.z+2*r.c)
      camera.fov=52
    }
    fitCamera(camera,true)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    frame.time=p.time
    particles.update(p,camera,frame)
    assert.ok(particles.count<=384)
    mud+=frame.airDebris.mud
    spray+=frame.airDebris.spray
    const b=particles.buffer,m=camera.matrixWorldInverse.elements,f=camera.projectionMatrix.elements[5]
    for(let k=0;k<particles.count*12;k+=12){
      if(b[k+7]!==6||b[k+11]<.5)continue
      const x=b[k],y=b[k+1],z=b[k+2],depth=-(m[2]*x+m[6]*y+m[10]*z+m[14])
      const behind=(z-r.z)*r.c-(x-r.x)*r.n
      if(behind<.715||720*f*b[k+4]/depth<5)continue
      clods++
      const u=(m[0]*x+m[4]*y+m[8]*z+m[12])*f/depth
      const v=(m[1]*x+m[5]*y+m[9]*z+m[13])*f/depth
      if(Math.abs(u)<.15&&v>-.42)high++
    }
  }
  return {mud,spray,clods:clods/fps,high}
}

test('external views show the rear wheel throwing soil at low and high frame rates',()=>{
  for(const view of ['chase','drone']){
    const slow=pass(view,30),fast=pass(view,144)
    assert.ok(slow.clods>6&&fast.clods>6,view+' lacks visible mud')
    assert.ok(Math.abs(slow.clods/fast.clods-1)<.35)
    if(view==='chase')assert.equal(slow.high+fast.high,0,'Clods obscured the rider')
  }
})

test('only contact with dirt emits mud while the flooded causeway still throws water',()=>{
  for(const state of [{flight:{}},{grounded:false},{tour:{}},{departure:{}},{resetTime:1}]){
    assert.equal(pass('drone',30,180,state).mud,0)
  }
  const bridge=pass('drone',60,1616)
  assert.equal(bridge.mud,0)
  assert.ok(bridge.spray>0)
})

test('large clods cast shadows and leave the remaining spray in depth order',async()=>{
  const {soilClods}=await import('../src/runtime/soil-clods.js')
  const {Group}=await import('../src/runtime/model-lib.js')
  const group=new Group(),split=soilClods(group,8,[.12,.06,.035])
  const particle=(z,size,kind)=>[0,1,z,.6,size,size,.75,kind,.13,.06,.03,.87]
  const far=particle(-6,.028,3),near=particle(-3,.008,6)
  const data=Float32Array.from([...far,...particle(-4,.042,6),...near])
  assert.equal(split(data,3,12,6,false),2)
  assert.deepEqual(data.slice(0,24),Float32Array.from([...far,...near]))
  const [mesh]=group.children
  assert.ok(mesh.castShadow&&mesh.receiveShadow&&mesh.visible)
  assert.equal(mesh.count,1)
  assert.equal(mesh.instanceMatrix.array[14],-4)
  split(data,0,12,6,false)
  assert.ok(!mesh.visible)
})
