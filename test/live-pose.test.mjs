import test from 'node:test'
import assert from 'node:assert/strict'
import {livePose} from '../src/live-pose.js'
import {reset,STEP} from '../src/physics.js'
import {fpsMeter} from '../src/pace.js'

test('uneven 120 Hz step counts and faster displays retain uniform motion at constant speed',()=>{
  for(const pattern of [[16.7,16.6,16.8,16.6,16.6,16.7],[1000/144],[1000/360]]){
    const p=reset(),poses=livePose(),speed=37.4
    let acc=STEP-.000015,last
    const counts=new Set()
    for(let i=0;i<200;i++){
      const dt=pattern[i%pattern.length]*.001
      acc+=dt
      let steps=0
      while(acc>=STEP){
        acc-=STEP
        if(acc<STEP)poses.capture(p)
        p.s+=speed*STEP
        p.time+=STEP
        steps++
      }
      counts.add(steps)
      const now=poses.sample(p,acc/STEP).s
      if(last!=null)assert.ok(Math.abs((now-last)-speed*dt)<1e-10)
      last=now
    }
    if(pattern.length>1)assert.ok(counts.has(1)&&counts.has(3))
    else assert.ok(counts.has(0))
  }
})

test('camera, wheel, rider and ballistic position stay in sync without changing recorded physics',()=>{
  const poses=livePose(),p=reset()
  p.s=80;p.spin=2*Math.PI-.2
  p.flight={x:2,z:-65,age:.2,vx:4,vz:-6,station:79}
  poses.capture(p)
  p.spin=.2;p.s=80.3;p.y+=.13;p.body.lean=.6;p.flight.x=2.2
  const actual=structuredClone(p)
  const frame=poses.sample(p,.5)
  assert.ok(Math.abs(frame.spin-2*Math.PI)<1e-8)
  assert.equal(frame.flight.x,2.1)
  assert.equal(frame.body.lean,.3)
  assert.equal(frame.s,80.15)
  assert.deepEqual(p,actual)
  p.flight=null
  assert.equal(poses.sample(p,.5).flight,null)
  assert.equal(poses.sample(p,.5).s,80.15)
  poses.capture(p)
  p.s=80.6
  p.flight={x:2.5,z:-65,age:0,vx:4,vz:-6,station:80.6}
  const launch=poses.sample(p,.5)
  assert.ok(Math.abs(launch.s-80.45)<1e-8)
  assert.equal(launch.flight,null)
  assert.equal(poses.sample(p,1).flight,p.flight)
  p.flight=null
  poses.capture(p)
  p.s=60
  assert.equal(poses.sample(p,.4),p)
  p.coast={progress:0,age:0}
  poses.capture(p)
  p.coast.progress=.2
  assert.equal(poses.sample(p,.5).coast.progress,.1)
  poses.reset()
  const next=reset()
  poses.capture(next)
  assert.equal(poses.sample(next,.5).coast,undefined)
})

test('the FPS readout exposes a long interval even if the average rounds to 60',()=>{
  const meter=fpsMeter()
  let fps
  for(const ms of [33.3, ...Array(39).fill(16.2)])fps=meter.sample(ms*.001,1)
  assert.equal(fps,60)
  assert.ok(Math.abs(meter.peakMs-33.3)<1e-9)
  meter.reset()
  assert.equal(meter.peakMs,0)
})
