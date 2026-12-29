import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3,Matrix4} from '../src/runtime/model-lib.js'
import {machineSurface} from '../src/machine.js'
import {filmingDrone} from '../src/camera-drone.js'

function transform(mesh){
  const m=new Matrix4()
  mesh.getMatrixAt(0,m)
  return m
}
const at=(x,y,z)=>new Vector3(x,y,z)
const rig=portable=>filmingDrone(new Group(),machineSurface(null,true),portable)

test('the drone holds the optical centre and target as the airframe banks',()=>{
  const {group,draw}=rig(true)
  const camera=group.getObjectByName('Gimbal camera')
  const eye=[121,-8,-1012]
  assert.equal(group.visible,false)
  for(const target of [[98,-35,-1017],[207,2,-909],[121,-98,-1012],[121,22,-1012]]){
    const aim=at(...target).sub(at(...eye)).normalize()
    for(const bank of [-.32,.19]){
      draw({time:18,drone:{eye,target,bank}})
      const m=transform(camera)
      assert.ok(group.visible)
      assert.ok(at(0,0,0).applyMatrix4(m).distanceTo(at(...eye))<1e-5)
      assert.ok(at(0,0,-1).transformDirection(m).dot(aim)>.999999)
      const hinge=transform(group.getObjectByName('Stabiliser'))
      assert.ok(at(0,0,.078).applyMatrix4(m).distanceTo(at(0,0,0).applyMatrix4(hinge))<.0001)
    }
  }
  draw({time:18})
  assert.equal(group.visible,false)
})

test('opposing propellers counter-rotate and replay the same phase at the same time',()=>{
  const {group,draw}=rig(false)
  const rotors=group.children.filter(m=>m.name.startsWith('Propeller'))
  assert.equal(rotors.length,4)
  const sample=time=>{
    draw({time,drone:{eye:[0,0,0],target:[0,-2,-1],bank:.13}})
    const inverse=transform(group.getObjectByName('Airframe')).invert()
    return rotors.map(m=>transform(m).premultiply(inverse))
  }
  const first=sample(1),next=sample(1.003)
  assert.deepEqual(first,sample(1))
  const direction=next.map((m,i)=>{
    const delta=m.clone().premultiply(first[i].clone().invert())
    assert.ok(at(0,0,0).applyMatrix4(delta).length()<1e-6)
    return Math.sign(delta.elements[8])
  })
  assert.deepEqual(direction,[1,-1,-1,1])
})

test('drone parts are finite indexed geometry in both rendering paths',()=>{
  for(const portable of [false,true]){
    const {group}=rig(portable)
    for(const mesh of group.children){
      const {attributes,index}=mesh.geometry
      const n=attributes.position.count
      assert.ok(mesh.castShadow&&mesh.receiveShadow)
      assert.ok(n>0&&n<28672)
      assert.ok(index.array.every(i=>i<n))
      for(const data of Object.values(attributes)){
        assert.equal(data.count,n)
        assert.ok(data.array.every(Number.isFinite))
      }
    }
  }
})
