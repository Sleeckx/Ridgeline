import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rideClock,motionClock} from '../src/ride-clock.js'

function simulation(){
  const events=[],timers=new Map(),frames=new Map()
  let time=0,id=0
  const host={
    performance:{now:()=>time},document:{hidden:false},
    requestAnimationFrame(fn){frames.set(++id,fn);return id},
    cancelAnimationFrame(key){frames.delete(key)},
    setTimeout(fn,delay){timers.set(++id,{fn,at:time+delay});return id},
    clearTimeout(key){timers.delete(key)}
  }
  const clock=rideClock((at,display)=>events.push({at,display}),host)
  function advance(end,refresh=true){
    while(timers.size){
      assert.equal(timers.size,1)
      const [[key,{at,fn}]]=timers
      if(at>end)break
      assert.ok(at>time)
      time=at;timers.delete(key);fn()
    }
    time=end
    if(refresh){
      assert.ok(frames.size<=1)
      const active=[...frames.values()]
      frames.clear()
      for(const fn of active)fn(time)
    }
  }
  return {advance,clock,events,host,timers,frames}
}

test('ordinary display rates have one update per frame and no timer draws',()=>{
  for(const period of [8,16,33,50,67]){
    const sim=simulation()
    sim.clock.start(true)
    for(let i=1;i<=200;i++)sim.advance(i*period)
    assert.equal(sim.events.length,200)
    assert.ok(sim.events.every(event=>event.display))
    sim.clock.stop()
    assert.equal(sim.frames.size+sim.timers.size,0)
  }
})

test('a late display callback does not starve a free worker or double count time',()=>{
  const sim=simulation()
  sim.clock.start(true)
  for(let i=1;i<=20;i++)sim.advance(500*i)
  assert.equal(sim.events.filter(event=>event.display).length,20)
  assert.ok(sim.events.length>=240)
  let previous=0
  for(const {at} of sim.events){
    assert.ok(at>previous&&at-previous<=90)
    previous=at
  }
  assert.equal(previous,10000)
  const size=sim.events.length
  for(let i=1;i<=60;i++)sim.advance(previous+i*16)
  assert.equal(sim.events.length,size+60)
  assert.ok(sim.events.slice(size).every(event=>event.display))
})

test('restarts cancel old callbacks and hidden games do no work',()=>{
  const sim=simulation()
  sim.clock.start(true)
  sim.advance(45,false)
  sim.clock.start(true)
  sim.advance(100,false)
  assert.equal(sim.events.length,0)
  sim.host.document.hidden=true
  sim.advance(700)
  assert.equal(sim.events.length,0)
  assert.equal(sim.frames.size+sim.timers.size,0)
  sim.host.document.hidden=false
  sim.clock.start(false)
  sim.advance(1200)
  assert.deepEqual(sim.events,[{at:1200,display:true}])
  assert.equal(sim.timers.size,0)
})

test('quantized frame stamps do not push the bike a double step on a busy CPU',()=>{
  const clock=motionClock()
  clock.reset(0)
  let now=0,moved=0
  for(let i=0;i<200;i++){
    for(const [stamp,wall] of [[16.7,19],[16.6,20],[16.7,19],[16.7,19],[16.6,20],[33.4,19.7]]){
      now+=wall
      const step=clock.step(stamp,now)
      assert.ok(Math.abs(step-wall)<=1.00001)
      moved+=step
      assert.ok(Math.abs(moved-now)<=.50001)
    }
  }
  assert.ok(clock.step(180,now+180)>=179,'include genuine long frames')
})

test('steady refresh rates retain cadence and replay resumes without counting pauses',()=>{
  const clock=motionClock()
  for(const period of [1000/240,1000/144,1000/120,1000/60,1000/30]){
    clock.reset()
    assert.equal(clock.step(0,3200),0)
    for(let i=1;i<=200;i++){
      const delta=clock.step(period,3200+i*period+(i%2?.28:-.3))
      assert.ok(Math.abs(delta-period)<1e-8)
    }
  }
})
