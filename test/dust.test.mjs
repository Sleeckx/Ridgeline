import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {line,verge,onSpan,underRoof} from '../src/course.js'
import {reset} from '../src/physics.js'
import {createDust,tireMoisture,DUST_LIMIT,STRIDE,NEEDLE} from '../src/dust.js'
import {setDress} from '../src/scenery.js'
import {localInstances} from '../src/stands.js'
import {needleSources} from '../src/forest.js'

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

test('only nearby crowns shed slender needles, with more fall under golden larches',()=>{
  const sections=[240,320,400,480,560,640,1600,1680,1840,1920,2080,2160,2240]
    .map(s=>({instances:localInstances(setDress(s))}))
  const sources=needleSources(sections)
  let gold=0,green=0
  for(const [id,q] of sources){
    assert.equal(id,Math.floor(q.s/4))
    assert.ok(!onSpan(q.s)&&!underRoof(q.s))
    assert.ok(Math.abs(q.u)<=line(q.s).w+2.7)
    if(q.s<1760){assert.equal(q.gold,0);green++}
    if(q.gold>.5)gold++
  }
  assert.ok(green>15&&gold>10)
  const woods=createDust(()=>1,sections),clearing=createDust(()=>1)
  const camera=new T.PerspectiveCamera(88,.48,.12,23000)
  const p=reset(),frame={quality:'High',wind:[.64,.18]}
  function survey(scene,start,steady=false){
    let seen=0
    for(let i=0;i<60;i++){
      const s=start+i*4,r=line(s)
      p.s=s;frame.time=i*.13;frame.forest=r.f
      camera.position.set(r.x,r.h+1.56,r.z)
      camera.rotation.set(-.11,-r.a,0,'YXZ')
      camera.updateMatrixWorld()
      scene.update(p,camera,frame,steady)
      let n=0
      for(let j=0;j<scene.count*STRIDE;j+=STRIDE){
        if(scene.buffer[j+7]!==NEEDLE)continue
        const rx=scene.buffer[j+4],ry=scene.buffer[j+5]
        assert.ok(rx<=.04&&ry>0&&ry<.13*rx)
        n++
      }
      assert.equal(frame.airDebris.needles,n)
      seen+=n
    }
    return seen
  }
  const larch=survey(woods,2060)
  assert.ok(larch>0&&larch>survey(woods,240))
  assert.equal(survey(clearing,2060),0)
  assert.equal(survey(woods,2060,true),0)
  assert.equal(survey(woods,2060),larch)
})
