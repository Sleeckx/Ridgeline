import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BufferGeometry,Color,Float32BufferAttribute,Group,InstancedBufferAttribute,
  InstancedInterleavedBuffer,InstancedMesh,InterleavedBufferAttribute,Matrix4,
  OrthographicCamera,Vector3,WebGLCoordinateSystem,WebGPUCoordinateSystem
} from 'three'
import {mirrorInstances} from '../src/mirror-instances.js'

function stand(xs,rock=false){
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute([-.1,-.1,-.1,.1,.1,.1,0,0,0],3))
  const mesh=new InstancedMesh(geometry,undefined,xs.length)
  mesh.layers.enable(1)
  const extra=rock?new InstancedInterleavedBuffer(new Float32Array(9*xs.length),9)
                  :new InstancedBufferAttribute(new Float32Array(xs.length),1)
  if(rock){
    geometry.setAttribute('parentRock',new Float32BufferAttribute([-.9,0,0,1,.1,0,0,1,0,0,0,1],4))
    for(const [name,size,offset] of [['stoneBasis',4,0],['stoneScale',2,4],['waterline',3,6]]){
      geometry.setAttribute(name,new InterleavedBufferAttribute(extra,size,offset))
    }
  }else{
    geometry.setAttribute('bend',new Float32BufferAttribute([0,1,.5],1))
    geometry.setAttribute('treeVisibility',extra)
  }
  for(let i=0;i<xs.length;i++){
    mesh.setMatrixAt(i,new Matrix4().makeTranslation(xs[i],0,-10))
    mesh.setColorAt(i,new Color(i+1,i+2,i+3))
    const stride=extra.stride||1
    for(let k=0;k<stride;k++)extra.array[i*stride+k]=(i*10+k)/64
  }
  const buffers=[mesh.instanceMatrix,mesh.instanceColor,extra]
  for(const attr of buffers){
    attr.addUpdateRange(0,attr.array.length)
    attr.needsUpdate=true
  }
  return {mesh,buffers}
}

function records({mesh,buffers}){
  return Array.from({length:mesh.count},(_,i)=>buffers.flatMap(attr=>{
    const stride=attr.stride||attr.itemSize
    return Array.from(attr.array.slice(i*stride,(i+1)*stride))
  })).sort((a,b)=>a[16]-b[16])
}

for(const system of [WebGPUCoordinateSystem,WebGLCoordinateSystem]){
  test('reflection draws a matched prefix, retaining every main record and upload range on '+system,()=>{
    const tree=stand([30,1,18,-2,-3,44]),rock=stand([10,9,3,-4,-1])
    const group=new Group().add(tree.mesh,rock.mesh)
    const camera=new OrthographicCamera(-5,5,5,-5,.1,100)
    camera.coordinateSystem=system
    camera.updateProjectionMatrix()
    const mirror=mirrorInstances(group)
    const trees=records(tree),rocks=records(rock)
    const buffers=[...tree.buffers,...rock.buffers]
    const arrays=buffers.map(attr=>attr.array)
    const uploads=()=>buffers.map(attr=>[attr.version,structuredClone(attr.updateRanges)])
    const initial=uploads()
    mirror.limit(camera)
    assert.deepEqual(records(tree),[trees[1],trees[3],trees[4]])
    assert.deepEqual(records(rock),rocks.slice(2))
    mirror.restore()
    assert.deepEqual(records(tree),trees)
    assert.deepEqual(records(rock),rocks)
    // A second pass from a different angle must see the rejected tail.
    camera.position.x=30
    camera.updateMatrixWorld()
    mirror.limit(camera)
    assert.deepEqual(records(tree),[trees[0]])
    assert.equal(rock.mesh.count,0)
    assert.equal(rock.mesh.visible,false)
    mirror.restore()
    assert.equal(rock.mesh.visible,true)
    assert.deepEqual(records(tree),trees)
    assert.deepEqual(records(rock),rocks)
    assert.deepEqual(uploads(),initial)
    buffers.forEach((attr,i)=>assert.equal(attr.array,arrays[i]))
  })
}

test('branch sway, parent-rock morphs and rotated nonuniform bounds survive an edge crop',()=>{
  const tree=stand([5.29,6]),rock=stand([5.8,7.5,-5.7],true)
  rock.mesh.setMatrixAt(2,new Matrix4().makeRotationY(Math.PI/2)
    .scale(new Vector3(1,.5,9)).setPosition(-5.7,0,-10))
  const before=records(rock)
  const mirror=mirrorInstances(new Group().add(tree.mesh,rock.mesh))
  const camera=new OrthographicCamera(-5,5,5,-5,.1,100)
  mirror.limit(camera)
  assert.equal(tree.mesh.count,1)
  assert.equal(tree.mesh.instanceColor.getX(0),1)
  assert.deepEqual(records(rock),[before[0],before[2]])
  mirror.restore()
})

test('caster, hidden, main-only and unrecognized batches stay untouched',()=>{
  const meshes=Array.from({length:4},()=>stand([22,0]).mesh)
  meshes[0].castShadow=true
  meshes[1].visible=false
  meshes[2].layers.set(0)
  meshes[3].geometry.deleteAttribute('treeVisibility')
  const state=()=>meshes.map(m=>[m.count,m.visible,m.instanceMatrix.getX(0),m.instanceColor.getX(0)])
  const before=state()
  const mirror=mirrorInstances(new Group().add(...meshes))
  mirror.limit(new OrthographicCamera(-5,5,5,-5,.1,100))
  assert.deepEqual(state(),before)
  mirror.restore()
  assert.deepEqual(state(),before)
})

test('moving mirrors keep cached identities and mark reordered buffers once',()=>{
  const group=new Group()
  const trees=stand([30,1,18,-2,-3,44]),rock=stand([10,9,3,-4,-1],true)
  const batches=[trees,rock]
  for(const {mesh} of batches){
    group.add(mesh)
    const keys=Array.from({length:mesh.count},(_,i)=>({id:i+1}))
    mesh.instanceData={keys,updates:0,reorder(n){
      assert.equal(n,keys.length)
      this.updates++
    }}
  }
  const mirror=mirrorInstances(group)
  const camera=new OrthographicCamera(-5,5,5,-5,.1,100)
  for(const [x,expected] of [[0,[1,1]],[0,[1,1]],[30,[2,1]]]){
    camera.position.x=x
    camera.updateMatrixWorld()
    mirror.limit(camera)
    mirror.restore()
    for(const [i,{mesh}] of batches.entries()){
      assert.equal(mesh.instanceData.updates,expected[i])
      for(const [j,key] of mesh.instanceData.keys.entries()){
        assert.equal(key.id,mesh.instanceColor.getX(j))
      }
    }
  }
})
