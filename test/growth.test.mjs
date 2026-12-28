import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {conifer} from '../src/conifers.js'
import {createStands,localInstances} from '../src/stands.js'
import {setDress,SLAB} from '../src/scenery.js'
import {LENGTH,line} from '../src/course.js'

test('all planted conifers have complete radial whorls and permanent wind weights',()=>{
  for(const portable of [false,true])for(let variant=0;variant<4;variant++)for(let profile=0;profile<3;profile++){
    const {bark,bough}=conifer(variant,profile,portable)
    assert.ok(bark.index.count/3>=6)
    const {position,bend}=bough.attributes
    assert.equal(bough.attributes.branchTier,undefined)
    const bins=Array(6).fill(0)
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=position.getZ(i)
      assert.ok(bend.getX(i)>0&&bend.getX(i)<=1)
      if(Math.hypot(x,z)>.8)bins[Math.floor(3+3*Math.atan2(x,z)/Math.PI)%6]++
    }
    assert.ok(bins.every(n=>n>0))
    assert.ok(bough.index.count/3<300)
  }
})

test('camera, speed, pressure and budget never replace or stretch the branches of a visible pine',()=>{
  const r=line(5)
  for(const portable of [false,true]){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(76,.48,.12,5000)
    camera.userData.belowTrail=true
    const mats=Object.fromEntries(['bark','bough','rock'].map(name=>[name,Object.assign(new T.MeshBasicMaterial(),{name})]))
    const stand=createStands(scene,mats,portable)
    for(const u of [7,17,50]){
      const [tree]=localInstances({trees:[{r,u,w:4,h:12,species:1,yaw:.7,light:1}],stones:[]})
      assert.equal(tree.profile,u===7?0:u===17?1:2)
      const origin=new T.Vector3().setFromMatrixPosition(tree.matrix)
      const groups=[{userData:{station:0,instances:[tree]}}]
      const original=new Map()
      for(const d of [133,128,116,100,81,62,47,37,31,25,18,14,9,5,4,36,65,123]){
        camera.position.set(0,6,d).add(origin)
        for(const [quality,pressure] of [['Auto',1],['High',0],['Speed',0],['Auto',0]]){
          stand.update(groups,camera,quality,5,.9,pressure)
          const shown=stand.group.children.filter(m=>m.visible&&!m.castShadow)
          assert.equal(shown.length,2)
          for(const mesh of shown){
            const name=mesh.material.name
            if(!original.has(name))original.set(name,mesh.geometry)
            assert.equal(mesh.geometry,original.get(name))
            assert.deepEqual([...mesh.instanceMatrix.array.slice(0,16)],tree.matrix.elements.map(Math.fround))
            const visibility=mesh.geometry.attributes.treeVisibility.getX(0)
            assert.ok(visibility>0&&visibility<=1)
            if(d<=100)assert.equal(visibility,1)
          }
        }
      }
    }
  }
})

test('Pine Hollow contains dense groves on both sides with an open riding corridor',()=>{
  let forest=0,all=0
  for(let s=0;s<LENGTH;s+=SLAB){
    const {trees,distant}=setDress(s)
    all+=trees.length+distant.length
    if(s>=1680&&s<2240){
      forest+=trees.length
      for(const side of [-1,1])assert.ok(trees.filter(t=>side*t.u>0).length>70)
    }
    for(const t of trees)assert.ok(Math.abs(t.u)-t.r.w>1.3)
  }
  assert.ok(all>9000&&forest>1350)
})
