import test from 'node:test'
import assert from 'node:assert/strict'
import {flyingRig} from '../src/airshot.js'
import {machineSurface} from '../src/machine.js'
import {Group,Matrix4,Vector3} from '../src/runtime/model-lib.js'
import {reset,step,STEP} from '../src/physics.js'

test('GPU chassis and rider share one draw while wheels and chain stay deformable',()=>{
  const material=machineSurface(null,false)
  const rig=flyingRig(new Group(),material,null,false)
  const {children}=rig.group
  assert.equal(children.length,4)
  assert.ok(children.includes(rig.parts.rear)&&children.includes(rig.parts.link))
  const batch=children.find(m=>!m.isInstancedMesh)
  assert.ok(batch.material.positionNode)
  assert.equal(material.positionNode,null)
  assert.equal(batch.material.outputNode,material.outputNode)
  const {joint,position,normal,color,uv}=batch.geometry.attributes
  assert.equal(new Set(joint.array).size,19)
  for(const a of [joint,normal,color,uv])assert.equal(a.count,position.count)
  const indices=batch.geometry.index.array
  assert.ok(indices instanceof Uint32Array)
  for(let i=0;i<indices.length;i+=3){
    const id=joint.array[indices[i]]
    assert.ok(indices[i]<position.count && id===joint.array[indices[i+1]] && id===joint.array[indices[i+2]])
  }
  const p=reset(),matrix=new Matrix4(),center=new Vector3()
  let previous=null
  for(let i=0;i<1300;i++){
    step(p,STEP,{steer:i<300?0:.12,jump:i===314,throttle:1,assist:.55})
    if(i%30)continue
    const helmet=i%60===0
    rig.draw(p,true,p.time,false,helmet)
    for(const part of children){
      assert.ok(part.castShadow&&part.receiveShadow&&part.frustumCulled)
      assert.equal(part.boundingSphere,batch.boundingSphere)
      assert.equal(part.layers.mask,helmet?14:15)
    }
    const checks=[rig.parts.frame,rig.parts.fork,rig.parts.spring,rig.parts.slider,
      ...children.filter(c=>c!==batch)]
    for(const limb of rig.joints.limbs)checks.push(limb.boot,limb.upper,limb.glove)
    for(const part of checks){
      part.getMatrixAt(0,matrix)
      const bounds=part.geometry.boundingSphere.clone().applyMatrix4(matrix)
      assert.ok(bounds.center.distanceTo(batch.boundingSphere.center)+bounds.radius<batch.boundingSphere.radius)
    }
    center.copy(batch.boundingSphere.center)
    if(previous)assert.ok(center.distanceTo(previous)>.001)
    previous=center.clone()
    rig.draw(p,false)
  }
})
