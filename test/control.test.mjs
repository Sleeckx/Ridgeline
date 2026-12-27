import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reset,step,STEP} from '../src/physics.js'
import {line,roadHeight,LENGTH} from '../src/course.js'

function run(input,steps=16000){
  const p=reset(),stats={height:0,distance:0,departed:false,resumed:false,frames:0}
  for(let i=0;i<steps;i++){
    const finish=step(p,STEP,input(i,p))
    assert.ok(Number.isFinite(p.s+p.y+p.v+p.u+p.pitch+p.heading))
    stats.height=Math.max(stats.height,p.jump)
    stats.distance=Math.max(stats.distance,Math.abs(p.u))
    if(p.departure)stats.departed=true
    if(p.recoveries&&!p.resetTime&&p.grounded)stats.resumed=true
    stats.frames++
    if(finish)break
  }
  return {p,stats}
}
test('120 Hz, original 320 m course, assistance finishes without falls',()=>{
  assert.equal(STEP,1/120)
  assert.ok(Math.abs(line(0).h-line(LENGTH).h-320)<1e-8)
  const {p}=run(()=>({steer:0}))
  assert.equal(p.s,LENGTH)
  assert.equal(p.recoveries,0)
  assert.equal(p.splits.length,2)
  assert.ok(p.airtime>2)
  assert.ok(p.time>60&&p.time<110)
})
test('repeatable swipe launches and release recovery on the open ridge',()=>{
  const move=i=>({steer:i>=265&&i<=445?-1:0,jump:i===314})
  const a=run(move,920),b=run(move,920)
  assert.deepEqual(a,b)
  assert.ok(a.stats.departed&&a.stats.resumed)
  assert.ok(a.stats.distance>12&&a.stats.height>2)
  assert.equal(a.p.recoveries,1)
  assert.ok(Math.abs(a.p.u)<line(a.p.s).w)
})
test('a continuous left lean can clear the boundary even without a swipe',()=>{
  const {stats,p}=run(i=>({steer:i>260&&i<420?-1:0}),900)
  assert.ok(stats.distance>10&&stats.departed)
  assert.ok(p.bestAir>.9)
  assert.equal(p.recoveries,1)
})
test('a single hop leaves both wheels clear and lands once',()=>{
  const {p,stats}=run(i=>({steer:0,jump:i>=225}),430)
  assert.ok(stats.height>.4)
  assert.ok(p.grounded&&p.airtime>.42&&p.airtime<1.38)
  assert.equal(p.y,roadHeight(line(p.s),p.u))
})
test('a short correction keeps the rider on the trail, pulling down slows the bike',()=>{
  const {p}=run(i=>({steer:i>=210&&i<228?-.75:0,brake:i>=290?1:0}),390)
  const base=run(()=>({steer:0}),390).p
  assert.ok(p.v<base.v-6)
  assert.ok(p.recoveries===0&&Math.abs(p.u)<line(p.s).w)
})
import {beginCoast,coastStep} from '../src/physics.js'
import {LOOKOUT_END} from '../src/course.js'

test('the finish beam freezes race stats and the bike rolls to rest on solid ground',()=>{
  for(const speed of [0,5,12,25,37.33,42]){
    const {p}=run(()=>({}))
    p.v=speed
    beginCoast(p)
    const result=[p.time,p.airtime,p.top,p.bestAir,...p.splits]
    let frames=0,last=p.v
    while(!coastStep(p,STEP)){
      assert.ok(p.v<=last&&p.v>=0)
      assert.ok(++frames<900)
      last=p.v
    }
    assert.equal(p.v,0)
    assert.ok(p.s>=LENGTH&&p.s<LOOKOUT_END-20)
    assert.ok(Math.abs((p.s-LENGTH)-speed*p.coast.duration*.5)<.004)
    assert.equal(p.y,roadHeight(line(p.s),p.u))
    assert.deepEqual(result,[p.time,p.airtime,p.top,p.bestAir,...p.splits])
  }
})
test('the front tyre rolls at ground speed and yaw follows steering both ways',()=>{
  const {p}=run(i=>({steer:i>=195?1:0}),227)
  assert.ok(p.fork>.10)
  assert.ok(Math.abs(p.spinRate*.355-p.v)<1e-8)
  const angle=p.spin
  for(let i=0;i<35;i++)step(p,STEP,{steer:-1})
  assert.notEqual(p.spin,angle)
  assert.ok(p.fork<-.08)
})
