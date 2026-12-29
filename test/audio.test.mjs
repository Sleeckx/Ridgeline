import test from 'node:test'
import assert from 'node:assert/strict'
import {contacts,Mix} from '../src/audio.js'
import {acoustics,wallReturns,overheadSound} from '../src/acoustics.js'
import {tourPose} from '../src/tour.js'
import {fallsSound} from '../src/basin.js'
import {bankSound} from '../src/acoustics.js'
import {reset,step,STEP} from '../src/physics.js'
import {line} from '../src/course.js'

test('water follows both tyres continuously without firing any impact sound',()=>{
  function cross(u,air,speed=30){
    const p=reset(),events=[]
    const hit=contacts((...args)=>events.push(args))
    const levels=[]
    p.grounded=!air;p.v=speed
    for(let s=0;s<22;s+=speed*STEP){
      p.time+=STEP;p.s=s;p.u=line(p.s).w*u
      levels.push(hit(p))
    }
    // Continue on the dry crown for half a second after the last pool.
    for(let i=0;i<60;i++){
      p.time+=STEP;p.s+=speed*STEP;p.u=0
      levels.push(hit(p))
    }
    assert.deepEqual(events,[])
    assert.ok(levels.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
    return levels
  }
  for(const u of [.44,-.44]){
    const wet=cross(u,false)
    assert.ok(Math.max(...wet)>.55)
    assert.ok(wet.every((v,i)=>!i||Math.abs(v-wet[i-1])<.34))
    assert.equal(wet.filter((v,i)=>v>.18&&wet[i-1]<=.18).length,1)
    assert.ok(wet.at(-1)<.01)
    assert.ok(cross(u,true).every(v=>v===0))
  }
  assert.ok(cross(0,false).every(v=>v===0))
  const slow=cross(.44,false,6),fast=cross(.44,false,42)
  assert.ok(slow.filter(v=>v>.1).length>2*fast.filter(v=>v>.1).length)
  assert.ok(Math.max(...fast)>.5)
  assert.ok(Math.max(...cross(.44,false,3))<.4)
})
test('water rises at the front wheel, peaks behind it, and clears on reset or takeoff',()=>{
  const p=Object.assign(reset(),{grounded:true,v:12})
  const sample=contacts(()=>{})
  function ride(s){
    p.time+=STEP;p.s=s;p.u=line(s).w*.44
    return sample(p)
  }
  for(let i=0;i<60;i++)ride(i*.1)
  const front=ride(6)
  for(let i=61;i<74;i++)ride(i*.1)
  const both=ride(7.4)
  assert.ok(front>.45&&front<.63&&both>.87)
  p.grounded=false
  assert.equal(ride(7.5),0)
  p.grounded=true
  assert.ok(ride(7.6)>0)
  p.resetTime=1
  assert.equal(ride(7.7),0)
  p.resetTime=0;p.v=0
  assert.equal(ride(7.7),0)
})
test('wheel wash lowers dry rolling noise, pans with the rut and stops when muted',t=>{
  const previous=globalThis.document
  globalThis.document={hidden:false}
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous})
  const mix=new Mix(),param=()=>({setTargetAtTime(v){this.target=v}})
  mix.ctx={currentTime:0};mix.out={gain:param()};mix.room={update(){}}
  for(const name of ['wash','gravel','wheels']){
    mix.fx[name]={gain:{gain:param()},src:{playbackRate:param()},side:{pan:param()}}
  }
  const p=Object.assign(reset(),{grounded:true,v:32,s:6.8,u:0})
  const {wash,gravel,wheels}=mix.fx
  mix.drive('race',p,true)
  const grit=gravel.volume,rolling=wheels.volume
  assert.equal(wash.volume,0)
  p.u=line(p.s).w*.44
  for(let i=0;i<8;i++){p.time+=STEP;mix.contact(p)}
  mix.drive('race',p,true)
  assert.ok(wash.volume>.3&&wash.volume<.6&&wash.side.pan.target>0)
  assert.ok(gravel.volume<grit*.35&&wheels.volume<rolling*.65)
  const fast=wash.rate
  const replay={...p,replay:{eye:[0,0,15],target:[0,0,0]}}
  const rollingRate=wheels.rate
  wheels.rate=1
  mix.drive('replay',replay,true)
  assert.equal(wheels.rate,rollingRate)
  assert.ok(wheels.volume<rolling)
  p.v=8;mix.drive('race',p,true)
  assert.ok(wash.rate<fast&&wash.volume<.3)
  mix.drive('race',p,false)
  assert.equal(wash.volume,0)
  mix.drive('tour',p,true)
  assert.equal(wash.volume,0)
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

test('the mill wheel and quiet landing stay local and follow the listener',()=>{
  assert.equal(bankSound(reset()),undefined)
  for(const [index,name] of [[6,'landing'],[11,'timber-wheel']]){
    const p=tourPose(index,.52,8,.45),a=bankSound(p)
    assert.equal(a.name,name)
    assert.ok(a.gain>.2&&Math.abs(a.pan)>.19)
    p.heading+=Math.PI
    const b=bankSound(p)
    assert.ok(Math.abs(a.pan+b.pan)<1e-8&&a.gain===b.gain)
  }
  const [, ,gorge]=fallsSound(tourPose(3,.51,8))
  const [, ,rapids]=fallsSound(tourPose(12,.51,8))
  assert.ok(rapids>gorge+.3)
})
