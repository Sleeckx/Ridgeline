import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {Group,Mesh,MeshStandardMaterial,BoxGeometry,CylinderGeometry,BufferGeometry,Float32BufferAttribute} from '../src/runtime/model-lib.js'
import {Stone,chunk} from '../src/runtime/rock-forms.js'
import {random} from '../src/course.js'
import {checkRocks} from '../test-support/rock-quality.mjs'

test('all registered scene packs pass the rock geometry checks',()=>{
  const script=fileURLToPath(new URL('../scripts/check-rocks.mjs',import.meta.url))
  execFileSync(process.execPath,[script],{stdio:'pipe'})
})

const rocky={rockForms:true}

test('rock-free packs and built structures are exempt, a missing declared rock survey fails',()=>{
  const scene=new Group()
  assert.equal(checkRocks(scene,[]).forms,0)
  assert.throws(()=>checkRocks(scene,[],rocky),/No rock formations/)
  const wall=new Mesh(new BoxGeometry(8,3,6))
  wall.userData.rockForm=false
  const gravel=new Mesh(new BoxGeometry(.1,.1,.1))
  scene.add(wall,gravel)
  assert.equal(checkRocks(scene,[{detail:[wall,gravel]}],rocky).forms,1)
})

test('an unmarked subdivided box and a hidden prism fail',()=>{
  const scene=new Group()
  const box=new Mesh(new BoxGeometry(4,8,6,9,9,9))
  box.rotation.set(.13,-.7,.3)
  scene.add(box)
  assert.throws(()=>checkRocks(scene,[],rocky),/box or regular prism/)
  scene.remove(box)
  const prism=new Mesh(new CylinderGeometry(1.5,1.5,7,11,4).toNonIndexed())
  prism.visible=false
  assert.throws(()=>checkRocks(scene,[{detail:[prism]}],rocky),/box or regular prism/)
})

test('a broad flat face fails even with two chipped edges',()=>{
  const shelf=new BufferGeometry()
  shelf.setAttribute('position',new Float32BufferAttribute([
    -3,0,-3, 3,0,-3, 3,0,3, -3,0,3, 0,-1.1,-3.9, 4,-1,0
  ],3))
  shelf.setIndex([0,2,1,0,3,2,0,1,4,1,2,5])
  assert.throws(()=>checkRocks(new Mesh(shelf),[],rocky),/unbroken planar face/)
})

test('an oversized near-flat wall is caught at riding distance but allowed in the distance',()=>{
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([
    11,0,-2.25, 11,6,-2.25, 11.09,6,2.25, 11,0,2.25, 15,3,.2
  ],3))
  g.setIndex([0,2,1,0,3,2,0,1,4,1,2,4,2,3,4,3,0,4])
  const wall=new Mesh(g)
  assert.throws(()=>checkRocks(wall,[],rocky),/oversized near-planar wall/)
  const bank=new Mesh(new BoxGeometry(1,30,40))
  bank.position.x=6
  assert.equal(checkRocks(wall,[{banks:[bank]}],rocky).large,1)
  wall.position.x=100
  assert.equal(checkRocks(wall,[],rocky).large,1)
})

test('different side counts and beveled crowns still leave a row of straight extrusions',()=>{
  const scene=new Group()
  for(let sides=5;sides<10;sides++){
    const column=new Mesh(new CylinderGeometry(1.7,1.7,14,sides,8))
    const p=column.geometry.attributes.position
    for(let i=0;i<p.count;i++)if(p.getY(i)>6){
      p.setX(i,p.getX(i)*.78)
      p.setZ(i,p.getZ(i)*.78)
    }
    column.position.x=sides*4
    scene.add(column)
  }
  assert.throws(()=>checkRocks(scene,[],rocky),/Repeated straight extrusions/)
})

test('a fractured boulder passes individually, but rotated copies across sections fail',()=>{
  const scene=new Group(),batch=new Stone()
  chunk(batch,random(73),[0,0,0],3.2,2.8,2.3,.7)
  const boulder=batch.finish(scene,new MeshStandardMaterial(),'Shard',120)
  assert.ok(checkRocks(scene,[]).large>0)
  const sections=[1,2].map(i=>{
    const copy=boulder.clone()
    copy.position.set(i*73,-11,i*20)
    copy.rotation.y=i*.72
    copy.scale.setScalar(1+i*.23)
    return {detail:[copy]}
  })
  assert.throws(()=>checkRocks(scene,sections),/copied formation/)
})
