import {test} from 'node:test'
import assert from 'node:assert/strict'
import {line,roadHeight} from '../src/course.js'
import {practiceAt,step,STEP} from '../src/physics.js'

function world(p){
  const r=line(p.s)
  return [r.x+r.c*p.u,r.z+r.n*p.u]
}

for(const assist of [0,1])test('Space carries the motorcycle straight across a bend in '+(assist?'assisted':'manual')+' mode',()=>{
  const bike=practiceAt(23)
  bike.v=20
  step(bike,STEP,{assist,steer:0,throttle:0,jump:true})
  assert.ok(!bike.grounded && bike.vy>0 && !bike.departure)
  const [x0,z0]=world(bike), heading=bike.heading, speed=bike.v
  const roadHeading=line(bike.s).a
  const right=structuredClone(bike),left=structuredClone(bike)
  let frames=0, angle, maxForkDifference=0, apex=0
  while(!bike.grounded && frames++<180){
    const vy=bike.vy
    step(bike,STEP,{assist,steer:0,throttle:0})
    step(right,STEP,{assist,steer:1,throttle:1})
    step(left,STEP,{assist,steer:-1,throttle:0,brake:1})
    assert.equal(right.grounded,bike.grounded)
    assert.equal(left.grounded,bike.grounded)
    if(bike.grounded)break

    // Course distance and lateral offset are curvilinear. Check the actual
    // horizontal track independently of the changing road tangent.
    const [x,z]=world(bike)
    if(frames===1)angle=Math.atan2(x-x0,z0-z)
    const drift=(x-x0)*Math.cos(angle)+(z-z0)*Math.sin(angle)
    assert.ok(Math.abs(drift)<.002,'airborne trajectory followed the bend')
    assert.ok(Math.abs(bike.vy-vy+9.81*STEP)<1e-8,'airborne gravity')
    for(const rider of [bike,right,left]){
      const [rx,rz]=world(rider)
      assert.ok(Math.hypot(rx-x,rz-z,rider.y-bike.y)<.0001,'input moved the bike in midair')
      assert.ok(Math.abs(rider.heading-heading)<1e-7,'heading changed in midair')
      assert.ok(rider.v<=speed+.0001 && Math.abs(rider.v-bike.v)<.0001,'airborne thrust or braking')
      assert.ok(!rider.departure && !rider.resetTime)
    }
    maxForkDifference=Math.max(maxForkDifference,right.fork-left.fork)
    apex=Math.max(apex,bike.jump)
  }
  assert.ok(frames>45 && bike.grounded && bike.land>0 && apex>.35)
  assert.ok(maxForkDifference>.1,'airborne fork should still turn')
  assert.ok(Math.abs(line(bike.s).a-roadHeading)>.1,'fixture must cross a real bend')
  assert.ok(Math.abs(bike.y-roadHeight(line(bike.s),bike.u))<1e-6)
  assert.ok(bike.bestAir>.35 && !bike.recoveries)

  // Branch again from identical contact so bar angle from the flight
  // cannot account for a difference in the two grounded paths.
  const a=structuredClone(bike),b=structuredClone(bike)
  for(let i=0;i<16;i++){
    step(a,STEP,{assist,steer:-1,throttle:.4})
    step(b,STEP,{assist,steer:1,throttle:.4})
  }
  assert.ok(b.u-a.u>.06,'steering should resume on landing')
})

import {beginCoast,coastStep} from '../src/physics.js'
import {LENGTH,LOOKOUT_END} from '../src/course.js'

test('a jump across the finish carries forward until the tyres touch down',()=>{
  const bike=practiceAt(LENGTH-4)
  bike.v=28
  for(let i=0;i<60&&bike.s<LENGTH;i++)step(bike,STEP,{steer:0,jump:i===0})
  assert.ok(bike.flight&&!bike.grounded&&bike.s===LENGTH)
  beginCoast(bike)
  const time=bike.time,heading=bike.heading
  for(let i=0;i<200&&!bike.grounded;i++){
    const s=bike.s
    coastStep(bike,STEP)
    assert.ok(bike.s>s)
    assert.equal(bike.time,time)
    assert.equal(bike.heading,heading)
  }
  assert.ok(!bike.flight&&bike.grounded)
  for(let i=0;i<900&&!coastStep(bike,STEP);i++);
  assert.ok(bike.s<LOOKOUT_END&&bike.v===0)
})

test('fast steering produces modest outward slip that fades on exit',()=>{
  for(const side of [-1,1]){
    const p=practiceAt(540)
    p.v=24
    for(let i=0;i<21;i++)step(p,STEP,{assist:0,steer:side*.8})
    assert.ok(p.drift*side>.01&&p.drift*side<.06)
    const velocityAngle=Math.asin(p.velocity/(p.v*Math.sqrt(1-line(p.s).gr**2)))
    assert.ok((p.heading-line(p.s).a-velocityAngle)*side>.01)
    const speed=p.v
    for(let i=0;i<55;i++)step(p,STEP,{assist:0,steer:0,brake:1})
    assert.ok(p.v<speed&&Math.abs(p.drift)<.006)
  }
})
