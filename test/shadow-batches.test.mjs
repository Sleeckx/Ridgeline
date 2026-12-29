import test from 'node:test'
import assert from 'node:assert/strict'
import {oc as createStands} from '../src/runtime/renderer.js'
import {Ha as Scene,$a as Camera,La as Sphere} from '../src/runtime/landscape.js'
import {Matrix4,Vector3,Color} from '../src/runtime/model-lib.js'

function bounds(x,width){
  return {across:new Vector3(1,0,0),upright:new Vector3(0,1,0),
    center:new Vector3(x,0,0),camera:{right:width,top:25}}
}
function prop(x,z,tree){
  const radius=tree?8:1.6
  return {sphere:new Sphere(new Vector3(x,0,z),radius),radius,tree,profile:0,variant:0,
    matrix:new Matrix4().makeTranslation(x,tree?-6:0,z),tint:new Color(x>0?.25:.75,.5,.5),
    spread:4,tall:12,station:-z,wet:[x,z,1]}
}
const materials=Object.fromEntries(['bark','bough','rock'].map(name=>[name,{name}]))
const camera=new Camera(68,1.8,.18,23000)
camera.userData.belowTrail=true
// Alternate sides of both the near sun volume and the camera, with
// far-only trees and rocks encountered before the nearby ones.
const instances=[true,false].flatMap(tree=>[-40,40].flatMap(z=>[18,-18].map(x=>prop(x,z,tree))))
const sections=[{userData:{station:0,instances}}]

test('shadow batches draw only the near prefix and retain every far and off-camera caster',()=>{
  const stands=createStands(new Scene(),materials,false)
  const near=bounds(-18,6),far=near.outer=bounds(0,48)
  function draw(light){
    const groups={}
    for(const mesh of stands.group.children){
      if(!mesh.castShadow||!mesh.visible)continue
      const total=mesh.count
      mesh.onBeforeShadow(null,mesh,camera,light.camera)
      const name=mesh.material.name,positions=groups[name]??=[]
      for(let j=0;j<mesh.count;j++){
        const data=mesh.instanceMatrix.array
        const dx=data[16*j+12],dz=data[16*j+14]
        positions.push([dx,dz])
        assert.equal(mesh.instanceColor.getX(j),dx>0?.25:.75)
        const a=mesh.geometry.attributes
        if(name==='rock'){
          assert.equal(a.waterline.getX(j),dx)
          assert.equal(a.waterline.getY(j),dz)
        }else assert.equal(a.treeVisibility.getX(j),1)
      }
      mesh.onAfterShadow(null,mesh,camera,light.camera)
      assert.equal(mesh.count,total)
    }
    return groups
  }
  for(const x of [-18,18,80]){
    near.center.x=x
    stands.update(sections,camera,'Ultra',0,0,0,near)
    const all=draw(far),close=draw(near)
    for(const name of Object.keys(materials)){
      assert.deepEqual(close[name],x===80?[]:[[x,-40],[x,40]])
      assert.deepEqual(all[name].slice().sort(),[[-18,-40],[-18,40],[18,-40],[18,40]].sort())
    }
    assert.deepEqual(draw(far),all)
    assert.deepEqual(draw(near),close)
  }
  stands.update(sections,camera,'Speed',0,0,0,null)
  assert.deepEqual(draw(far),{})
})

test('software stands never add a second set of shadow instances',()=>{
  const stands=createStands(new Scene(),materials,true)
  stands.update(sections,camera,'Ultra',0,0,0,bounds(0,40))
  assert.ok(stands.group.children.every(mesh=>!mesh.castShadow))
})
