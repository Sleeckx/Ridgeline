import test from 'node:test'
import assert from 'node:assert/strict'
import {contacts} from '../src/audio.js'
import {reset,step,STEP} from '../src/physics.js'
import {line} from '../src/course.js'

test('each actual wheel crossing splashes once, dry crowns and overflights stay quiet',()=>{
  function cross(u,air){
    const p=reset(),events=[]
    const hit=contacts((...args)=>events.push(args))
    p.grounded=!air;p.v=30
    for(let i=0;i<64;i++){
      p.time+=STEP;p.s=i*.25;p.u=line(p.s).w*u
      hit(p)
    }
    return events
  }
  for(const u of [.44,-.44]){
    const events=cross(u,false)
    assert.equal(events.length,1)
    assert.equal(events[0][0],'spray')
    assert.ok(u*events[0][3]>0)
    assert.deepEqual(cross(u,true),[])
  }
  assert.deepEqual(cross(0,false),[])
})
test('the first manual jump triggers one landing effect at contact',()=>{
  const p=reset(),events=[]
  const hit=contacts((...args)=>events.push([p.time,p.grounded,...args]))
  for(let i=0;i<430;i++){
    step(p,STEP,{steer:0,jump:i===225})
    hit(p)
  }
  const landings=events.filter(e=>e[2]==='touchdown')
  assert.equal(landings.length,1)
  assert.ok(landings[0][0]>225*STEP&&landings[0][1]&&landings[0][3]>.3)
})
