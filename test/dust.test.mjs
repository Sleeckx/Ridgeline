import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {line,verge} from '../src/course.js'
import {reset} from '../src/physics.js'
import {createDust,tireMoisture,DUST_LIMIT,STRIDE} from '../src/dust.js'

function run(s,offset,rate=24){
  const scene=createDust(()=>.91),cam=new T.PerspectiveCamera(73,.48,.12,23000)
  const p=reset()
  const counts={dust:0,drift:0,dirt:0,spray:0,shafts:0}
  const frame={quality:'Auto',wind:[.64,.18]}
  for(let i=0;i<rate*1.35;i++){
    const time=i/rate
    const r=line(s+time*9)
    Object.assign(p,{time,s:r.s,v:9,y:verge(r,offset),u:offset,throttle:1,heading:r.a})
    cam.position.set(r.x+r.c*offset-5*r.n,p.y+2.6,r.z+r.n*offset+5*r.c)
    cam.rotation.set(-.178,-r.a,0,'YXZ')
    cam.updateMatrixWorld()
    const saved=structuredClone(p)
    frame.time=time;frame.forest=r.f
    scene.update(p,cam,frame)
    assert.deepEqual(p,saved)
    assert.ok(scene.count<=DUST_LIMIT&&scene.buffer.subarray(0,STRIDE*scene.count).every(Number.isFinite))
    for(const name in counts)counts[name]+=frame.airDebris[name]
  }
  const before=scene.buffer.slice()
  scene.update(p,cam,frame)
  assert.deepEqual(before,scene.buffer)
  scene.update(reset(),cam,frame,false,true)
  assert.equal(scene.count,0)
  return counts
}
test('isolated water produces spray, dry terrain throws grit and dust, a reset clears particles',()=>{
  assert.equal(tireMoisture(6.8,0).puddle,0)
  assert.ok(tireMoisture(6.8,line(6.8).w*.44).puddle>.8)
  const dry=run(0,0),wet=run(0,line(6.8).w*.44),forest=run(1660,0)
  assert.ok(dry.dirt>0&&dry.dust>0&&dry.spray===0)
  assert.ok(wet.spray>0&&wet.dust<dry.dust)
  assert.ok(forest.shafts>0&&forest.drift>dry.drift*3)
})
