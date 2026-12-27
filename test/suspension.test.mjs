import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {step,reset,STEP,coastStep,beginCoast} from '../src/physics.js'
import {line,verge} from '../src/course.js'
import {flyingRig} from '../src/airshot.js'
import {frontAssembly} from '../src/wheels.js'
import {machineSurface} from '../src/machine.js'
function prepare(){
  const scene=new T.Scene(),mat=machineSurface(null,true),front=frontAssembly(scene,mat,true).front
  const rig=flyingRig(scene,mat,front,true),p=reset()
  rig.draw(p,true)
  return {p,rig,front}
}
const world=new T.Matrix4()
function point(obj,x=0,y=0,z=0){
  obj.getMatrixAt(0,world)
  return new T.Vector3(x,y,z).applyMatrix4(world)
}
function clearance(p,v){
  const r=line(p.s),x=v.x-r.x,z=v.z-r.z
  return v.y-verge(line(p.s+x*r.n-z*r.c),x*r.c+z*r.n)
}
test('a stopped rider plants one boot on the bank, looks around, then lifts it on departure',()=>{
  const {p,rig}=prepare()
  const left=rig.joints.limbs[0],right=rig.joints.limbs[1]
  function check(){
    const saved=structuredClone(p)
    rig.draw(p,true,1)
    const head=rig.joints.neck.clone()
    assert.ok(Math.abs(clearance(p,point(left.boot,0,-.0745,-.181)))<.003)
    assert.ok(clearance(p,point(right.boot,0,-.0745,-.181))>.24)
    rig.draw(p,true,3)
    assert.ok(head.distanceTo(rig.joints.neck)>.004)
    assert.deepEqual(p,saved)
  }
  check()
  while(p.v<4)step(p,STEP,{steer:0})
  rig.draw(p,true)
  assert.ok(clearance(p,point(left.boot,0,-.0745,-.181))>.22)
  while(!step(p,STEP,{steer:0})){}
  beginCoast(p)
  while(!coastStep(p,STEP)){}
  check()
})
test('fork sliders and swing arm stay on both hubs in flight and through landing',()=>{
  const {p,rig,front}=prepare()
  const {frame,rear,link,slider}=rig.parts
  const fork=[],shock=[],damper=[]
  for(let i=0;i<1220;i++){
    step(p,STEP,{steer:0,brake:i>=740&&i<831?1:0,jump:i===380})
    rig.draw(p,true)
    const frontCenter=point(front),rearCenter=point(rear)
    assert.ok(frontCenter.distanceTo(point(slider,0,.355,-.726))<.0001)
    assert.ok(rearCenter.distanceTo(point(link,0,.334,.715))<.0001)
    assert.ok(point(frame,0,.395,.076).distanceTo(point(link,0,.395,.076))<.0001)
    fork.push(rig.motion.front);shock.push(rig.motion.rear);damper.push(rig.motion.shockLength)
  }
  assert.ok(Math.min(...fork)<-.09&&Math.max(...fork)>.08)
  assert.ok(Math.min(...shock)<-.1&&Math.max(...shock)>.063)
  assert.ok(Math.max(...damper)-Math.min(...damper)>.022)
})
