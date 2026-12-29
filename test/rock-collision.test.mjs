import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Mesh,MeshBasicMaterial,DoubleSide} from 'three'
import {channels} from '../src/eagle-runoff.js'
import {fordRocks} from '../src/runtime/renderer.js'
import {rockHeight} from '../src/runtime/rock-collision.js'

// Independently trace vertical rays through the original transformed
// triangles, including gaps, overhangs and overlapping rocks.
for(const station of new Set(channels.map(c=>c.source)))test('Rock surface matches rendered ford at '+station,()=>{
  const {instances,prototype}=fordRocks(station)
  const variants=new Map(),material=new MeshBasicMaterial({side:DoubleSide})
  const height=rockHeight(instances,key=>{
    assert.ok(!variants.has(key),'Duplicate prototype '+key)
    const g=prototype(key)
    variants.set(key,g)
    return g
  })
  const rocks=instances.map(({matrix,variant})=>{
    const rock=new Mesh(variants.get(variant),material)
    rock.matrixWorld.copy(matrix)
    return rock
  })
  const ray=new Raycaster()
  ray.ray.direction.set(0,-1,0)
  let hits=0,misses=0
  for(const {matrix} of instances){
    const m=matrix.elements
    for(const [u,v] of [[0,0],[.57,-.44],[-.83,.39],[1.23,-.76]]){
      const x=m[12]+m[0]*u+m[8]*v,z=m[14]+m[2]*u+m[10]*v
      ray.ray.origin.set(x,100,z)
      const nearest=ray.intersectObjects(rocks,false)[0]
      const y=height(x,z)
      if(nearest){
        hits++
        assert.ok(Math.abs(y-nearest.point.y)<1e-6,'Wrong height at '+[x,z])
      }else{
        misses++
        assert.equal(y,-Infinity)
      }
    }
  }
  assert.ok(hits>=instances.length&&misses>0)
})
