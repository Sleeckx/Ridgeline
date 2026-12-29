import test from 'node:test'
import assert from 'node:assert/strict'
import {shoreField,waterline} from '../src/runtime/shore-field.js'
import {Group,Mesh,BoxGeometry,InstancedMesh,Matrix4,MeshStandardMaterial} from '../src/runtime/model-lib.js'
import {poolMetres} from '../src/runtime/rider-mirror.js'
import {routeDefaults} from '../src/tracks.js'
import {surveyDrainage} from '../src/drainage.js'

const options={bounds:[-26,-26,26,26],step:.2,radius:8}
const block=(w,h,d)=>new Mesh(new BoxGeometry(w,h,d),new MeshStandardMaterial())

test('coastal contacts follow rotated scenery, independent of mesh names, visibility LOD or world origin',()=>{
  const scene=new Group(),group=new Group(),wall=block(8,4,2)
  group.add(wall)
  group.rotation.y=Math.PI/2
  group.position.set(8,9,-4)
  wall.scale.set(-1,1,1.5)
  wall.visible=false
  scene.add(group)
  const field=shoreField(scene,{...options,level:10})
  assert.ok(field.contacts.length>=16)
  for(const [x,z,nx,nz] of [[6.5,-4,-1,0],[9.5,-4,1,0],[8,0,0,1],[8,-8,0,-1]]){
    const sample=d=>field.sample(x+nx*d,z+nz*d)
    assert.ok(sample(0).distance<.21)
    for(const d of [.5,2,5]){
      const q=sample(d)
      assert.ok(Math.abs(q.distance-d)<.33)
      assert.ok(nx*q.nx+nz*q.nz>.96)
    }
    assert.equal(sample(10).distance,field.radius)
  }
  assert.equal(shoreField(scene,options).contacts.length,0)
})

test('waves meet individual piers and pass beneath the span and over a submerged stone',()=>{
  const scene=new Group()
  const legs=new InstancedMesh(new BoxGeometry(2,8,4),new MeshStandardMaterial(),2)
  const span=block(16,3,4),bed=block(3,1,3)
  for(const [i,x] of [-7,7].entries())legs.setMatrixAt(i,new Matrix4().makeTranslation(x,0,0))
  span.position.y=5;bed.position.y=-1.5
  scene.add(legs,span,bed)
  const map=shoreField(scene,options)
  assert.ok(map.sample(0,0).distance>5.6)
  assert.ok(map.sample(-6,0).nx>.95&&map.sample(6,0).nx<-.95)
  // Regression guard independent of the number or placement of obstacles.
  let checked=0
  waterline(scene,0,(x,z,u,v)=>{
    const steps=Math.ceil(Math.hypot(u-x,v-z)/.1)
    for(let i=0;i<steps;i++){
      const point=map.sample(x+(u-x)*i/steps,z+(v-z)*i/steps)
      assert.ok(point.distance<=map.step,'missing surf at a cut edge')
      checked++
    }
  })
  assert.ok(checked>=200)
})

test('a dry survey supplies neither spray nor ambience and skips water reflections',()=>{
  const dry={length:10}
  const route=routeDefaults(dry)
  assert.deepEqual(route.surf({}),[0,0,1])
  assert.equal(route.moisture(1,.2).grip,1)
  assert.equal(route.moisture(1,.2).puddle,0)
  assert.equal(poolMetres(dry).some(Boolean),false)
  const field=surveyDrainage(dry)
  assert.equal(field.sample(4,.3),0)
  field.data[4*8*field.columns+4]=180
  const wet=poolMetres({...dry,standingWater:()=>field})
  assert.equal(wet[4],1)
  assert.equal(wet.reduce((a,b)=>a+b),1)
})
