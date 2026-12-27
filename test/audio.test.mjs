import test from 'node:test'
import assert from 'node:assert/strict'
import {contacts} from '../src/audio.js'
import {acoustics,wallReturns,overheadSound} from '../src/acoustics.js'
import {tourPose} from '../src/tour.js'
import {fallsSound} from '../src/basin.js'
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

test('front and rear tires knock separately on 33 deck joints and clear them in the air',()=>{
  function cross(grounded){
    const p=Object.assign(reset(),{grounded,v:36}),events=[]
    const contact=contacts((...args)=>events.push([p.s,...args]))
    for(let i=0;i<460;i++){
      p.s=518+i*p.v*STEP;p.time=i*STEP
      contact(p)
    }
    return events
  }
  const events=cross(true)
  assert.equal(events.length,66)
  for(let i=0;i<events.length;i+=2){
    const [front,rear]=events.slice(i,i+2)
    assert.equal(front[1],'timber')
    assert.equal(rear[1],'timber')
    assert.ok(front[2]<rear[2])
    assert.ok(Math.abs((rear[0]-front[0])-1.44)<36*STEP)
  }
  assert.deepEqual(cross(false),[])
})
test('gallery taps decay, the echo follows the portals and the open deck catches wind',()=>{
  const room=acoustics(1653),deck=acoustics(575),woods=acoustics(1400)
  assert.ok(room.echo>.6&&room.wind<.4&&room.dry<1)
  assert.ok(woods.echo===0&&deck.echo>0&&deck.wind>woods.wind)
  assert.ok(acoustics(1608).echo>0&&acoustics(1752).echo>0)
  assert.equal(acoustics(1780).echo,0)
  for(const [seconds,cut,memory,pan,level] of wallReturns){
    assert.ok(seconds>.015&&seconds<.16&&cut>0&&Math.abs(pan)<1)
    assert.ok(level>0&&memory>0&&memory<.5&&memory**(1.5/seconds)<.001)
  }
  for(let s=0;s<2400;s+=.25){
    const a=acoustics(s),b=acoustics(s+.25)
    assert.ok(Math.abs(a.echo-b.echo)<.04&&a.echo>=0&&a.echo<=1)
  }
})
test('turning around in the tour reverses pan for rotors, cable rollers and falls',()=>{
  for(const [index,name] of [[2,'rotor'],[9,'sheave']]){
    const p=tourPose(index,.21,5,.44),a=overheadSound(p)
    const [v,pan]=fallsSound(p)
    p.heading+=Math.PI
    const b=overheadSound(p),[w,right]=fallsSound(p)
    assert.equal(name,a.name)
    assert.ok(a.gain>.02&&Math.abs(a.pan)>.04)
    assert.ok(Math.abs(a.pan+b.pan)<1e-8)
    assert.ok(Math.abs(pan+right)<1e-8&&v===w&&v>0)
  }
  assert.equal(overheadSound(reset()),undefined)
})
