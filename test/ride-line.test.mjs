import test from 'node:test'
import assert from 'node:assert/strict'
import {clamp,line,roadHeight,SPAN,LENGTH} from '../src/course.js'
import {practiceAt,reset,step,STEP} from '../src/physics.js'

test('the bridge runs downhill through Fir Bend without a forced takeoff at race speed',()=>{
  for(const entry of [0,18,29,37.78,42]){
    const p=practiceAt(SPAN[1]-2)
    p.v=entry
    for(let i=0;i<1260&&p.s<756;i++){
      step(p,STEP,{steer:0})
      assert.equal(p.grounded,true)
      assert.equal(p.jump,0)
      assert.equal(p.recoveries,0)
      assert.ok(Math.abs(p.y-roadHeight(line(p.s),p.u))<1e-6)
    }
    assert.ok(p.s>=756)
  }
  for(let s=648;s<=700;s+=.5){
    const r=line(s)
    assert.ok(r.gr<0&&r.gr>-.2)
    assert.ok(Math.abs(line(s+1).gr-r.gr)<.008)
  }
  const p=practiceAt(652)
  p.v=37.78
  let pressed=false,highest=0
  while(p.s<737){
    const jump=!pressed&&p.s>668
    pressed||=jump
    step(p,STEP,{jump,steer:0})
    highest=Math.max(highest,p.jump)
  }
  assert.ok(highest>.4&&p.grounded)
})

test('steering assist off holds a world heading across both left and right bends',()=>{
  for(const s of [20,131,690,885,1280,1930]){
    const p=practiceAt(s),r=line(s)
    p.v=27
    for(let i=0;i<78;i++){
      step(p,STEP,{assist:0,steer:0})
      assert.equal(p.heading,r.a)
      assert.equal(p.fork,0)
      assert.equal(p.roll,0)
      const q=line(p.s)
      const lateral=(q.x+q.c*p.u-r.x)*r.c+(q.z+q.n*p.u-r.z)*r.n
      assert.ok(Math.abs(lateral)<.01)
    }
    assert.ok(Math.abs(p.u)>1.2)
    assert.equal(p.recoveries,0)
  }
})

test('manual steering keeps an offset, follows rider input and can return to assist mid-ride',()=>{
  for(const side of [-1,1]){
    const p=practiceAt(535),a=p.heading
    p.v=25;p.u=side
    for(let i=0;i<70;i++)step(p,STEP,{assist:false})
    assert.ok(Math.abs(p.u-side)<.001)
    for(let i=0;i<28;i++)step(p,STEP,{assist:0,steer:side*.62})
    assert.ok((p.heading-a)*side>.1&&p.fork*side>0&&p.u*side>1.1)
    for(let i=0;i<200;i++)step(p,STEP,{assist:.55})
    assert.ok(Math.abs(p.heading-a)<.012&&Math.abs(p.u)<.2)
  }
  const p=reset(),q=reset()
  for(let i=0;i<600;i++){
    step(p,STEP,{steer:0})
    step(q,STEP,{steer:0,assist:.55})
  }
  assert.deepEqual(p,q)
})

test('natural takeoffs land on short runouts before a tight turn at race speeds',()=>{
  for(const s of [414,668,1048,1441,1776,1932,2314]){
    for(const speed of [15,22,27,31,34,36,39,42]){
      const p=practiceAt(s-19)
      let bearing=p.heading
      p.v=speed
      for(let ticks=0;ticks<960&&p.s<s+57;ticks++){
        if(p.grounded)bearing=line(p.s).a
        step(p,STEP,{steer:0})
        assert.ok(p.jump<1.38&&p.air<.84)
        if(!p.grounded)assert.ok(Math.abs(line(p.s).a-bearing)<.15)
      }
      assert.equal(p.recoveries,0)
      assert.ok(p.s>=s+57&&p.grounded)
    }
  }
})

test('a rider steering at 30 Hz can clear the entire manual course without an automatic correction',()=>{
  const p=reset()
  let steer=0
  for(let i=0;i<15000&&p.s<LENGTH;i++){
    if(i%4===0){
      // Only this test rider sees the upcoming tangent. Airborne the
      // physics must keep the original direction until tyre contact.
      const ahead=line(p.s+Math.max(3,.23*p.v))
      const desired=ahead.a-Math.atan(p.u/Math.max(7,p.v*.36))
      steer=clamp((desired-p.heading)*4.1,-1,1)
    }
    const heading=p.heading,inAir=!p.grounded
    step(p,STEP,{assist:0,steer})
    if(inAir)assert.equal(p.heading,heading)
    assert.ok(Math.abs(p.u)<line(p.s).w)
  }
  assert.equal(p.s,LENGTH)
  assert.equal(p.recoveries,0)
  assert.equal(p.splits.length,2)
})
