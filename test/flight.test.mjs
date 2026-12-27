import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {step,reset,STEP} from '../src/physics.js'
import {flightCamera,flyingRig} from '../src/airshot.js'
import {frontAssembly} from '../src/wheels.js'
import {machineSurface} from '../src/machine.js'
test('the rider, steering and both wheels fit the portrait chase camera during a ridge launch',()=>{
  const p=reset(),scene=new T.Scene(),camera=new T.PerspectiveCamera(88,.44,.12,23000)
  const mat=machineSurface(null,true),front=frontAssembly(scene,mat,true).front
  const rig=flyingRig(scene,mat,front,true),m=new T.Matrix4(),v=new T.Vector3()
  let frames=0
  for(let i=0;i<980;i++){
    step(p,STEP,{steer:i>=265&&i<=445?-1:0,jump:i===314})
    if(i%20)continue
    const chase=flightCamera(camera,p,false)
    if(!chase)continue
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    rig.draw(p,true)
    frames++
    for(const obj of [front,...rig.group.children]){
      assert.ok(obj.visible)
      const g=obj.geometry
      assert.ok(g.attributes.position.count<28672)
      obj.getMatrixAt(0,m)
      for(let j=0;j<g.attributes.position.count;j+=41){
        v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(m).project(camera)
        assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<.9&&Math.abs(v.z)<1)
      }
    }
    p.edgeView=false
    assert.equal(flightCamera(camera,p,false),false)
    p.edgeView=true
  }
  assert.ok(frames>6)
  assert.ok(p.recoveries>=1&&!p.departure&&p.grounded)
})
test('holding left from the starting line clears the verge and gives a visible flight',()=>{
  const p=reset()
  for(let i=0;i<840&&!p.recoveries;i++)step(p,STEP,{steer:-1})
  assert.ok(p.departure&&p.bestAir>1&&p.u<-10)
})
test('chase view holds a leaning rider in a narrow portrait frame through a complete timed ride and rollout',async()=>{
  const {line}=await import('../src/course.js')
  const {beginCoast,coastStep}=await import('../src/physics.js')
  const p=reset(),scene=new T.Scene(),camera=new T.PerspectiveCamera(88,.41,.12,23000)
  const mat=machineSurface(null,true),front=frontAssembly(scene,mat,true).front
  const rig=flyingRig(scene,mat,front,true),m=new T.Matrix4(),v=new T.Vector3()
  let samples=0
  for(let i=0;i<20000;i++){
    const prior=p.rearSpin
    if(p.coast){
      if(coastStep(p,STEP))break
    }else if(step(p,STEP,{steer:Math.max(-1,Math.min(1,line(p.s+p.v*.60).k*37))*.48})){beginCoast(p)}
    assert.ok(Math.abs(Math.sin(p.rearSpin-prior-p.rearRate*STEP))<1e-8)
    if(i%18!==0)continue
    p.chase=true
    const saved={...p}
    assert.equal(flightCamera(camera,p,false),true)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    rig.draw(p,true)
    for(const obj of [front,...rig.group.children]){
      const g=obj.geometry;obj.getMatrixAt(0,m)
      for(let j=0;j<g.attributes.position.count;j+=51){
        v.fromBufferAttribute(g.attributes.position,j).applyMatrix4(m).project(camera)
        assert.ok(Math.abs(v.x)<.94&&Math.abs(v.y)<.8&&Math.abs(v.z)<1)
        assert.ok(v.y>-.69||v.x>-.44,'overlaps speedometer')
      }
    }
    assert.deepEqual(p,saved)
    p.chase=false
    assert.equal(flightCamera(camera,p,false),false)
    rig.draw(p,false)
    assert.equal(camera.userData.subject,null)
    assert.equal(rig.group.visible,false)
    assert.equal(front.castShadow,false)
    samples++
  }
  assert.ok(p.coast.progress===1&&samples>490)
})
