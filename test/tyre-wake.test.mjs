import test from 'node:test'
import assert from 'node:assert/strict'
import {line} from '../src/course.js'
import {tyreContact} from '../src/tyre-spray.js'
import {tyreWake} from '../src/runtime/tyre-wake.js'
import {tireMoisture} from '../src/runtime/index.js'

const pose=(s=99,v=30,time=0)=>({s,time,v,heading:line(s).a,u:0,grounded:true})
const water=()=>({puddle:1})
function measure(wake){
  const {data}=wake.map.image
  let slope=0,foam=0,area=0
  for(let i=0;i<data.length;i+=4){
    slope=Math.max(slope,Math.hypot(data[i]-128,data[i+1]-128)*.43/255)
    foam=Math.max(foam,data[i+2]/255)
    if(data[i+2]>5)area++
  }
  return {slope,foam,area}
}

test('fast water contact tilts the reflected sky, leaving expanding crests that settle',()=>{
  const wake=tyreWake(water),p=pose()
  assert.equal(wake.update(p),2)
  const fast=measure(wake)
  assert.ok(fast.slope>.11&&fast.foam>.72&&fast.area>40)
  const slow=tyreWake(water)
  slow.update(pose(99,5))
  assert.ok(fast.slope>5*measure(slow).slope)
  const reduced=tyreWake(water)
  reduced.update(p,true)
  assert.ok(measure(reduced).slope<fast.slope*.6)
  // After takeoff no new contacts should be injected.
  p.grounded=false
  wake.update({...p,time:.28})
  const ring=measure(wake)
  assert.ok(ring.area>fast.area*2&&ring.slope>0&&ring.slope<fast.slope)
  wake.update({...p,time:.65})
  wake.update({...p,time:.94})
  assert.deepEqual(measure(wake),{slope:0,foam:0,area:0})
})

test('real Eagle Pass water reacts under each loaded tyre independently',()=>{
  for(const front of [true,false]){
    const p=pose(1037+(front?-.726:.715))
    const {s}=tyreContact(p,front)
    assert.ok(tireMoisture(s,0).puddle>.8)
    const wake=tyreWake(tireMoisture)
    assert.equal(wake.update(p),1)
    assert.ok(measure(wake).slope>.08)
    wake.update({...p,time:.01,s:500})
    assert.equal(measure(wake).area,0)
  }
})

test('moving across a narrow puddle in a single long frame preserves the same wake',()=>{
  function cross(n){
    const wake=tyreWake(s=>({puddle:Math.abs(s-98)<.26?1:0}))
    for(let i=0;i<=n;i++)wake.update(pose(96+4*i/n,24,i/(6*n)))
    assert.ok(measure(wake).area>40)
    return wake.map.image.data
  }
  const low=cross(1),high=cross(20)
  let delta=0
  for(let i=0;i<low.length;i++)delta=Math.max(delta,Math.abs(low[i]-high[i]))
  assert.ok(delta<=1,'display interval changed the wave by '+delta)
})

test('no water is displaced by a dry tyre, a stationary bike, flight or a camera',()=>{
  const wake=tyreWake(water)
  for(const patch of [{v:0},{grounded:false},{flight:{}},{tour:{}},{departure:{}},{resetTime:1}]){
    assert.equal(wake.update({...pose(),...patch}),0)
  }
  assert.equal(tyreWake(()=>({puddle:0,damp:1,wetness:1})).update(pose()),0)
  wake.update(pose())
  assert.ok(measure(wake).area>0)
  assert.equal(wake.update({...pose(),resetTime:1}),0)
  assert.equal(measure(wake).area,0)
})

function texel(wake,s,u=0){
  const {data,width}=wake.map.image,r=line(s),o=wake.origin.value
  const i=Math.floor((r.x+u*r.c-o.x)/wake.cell),j=Math.floor((r.z+u*r.n-o.y)/wake.cell)
  assert.ok(i>=0&&i<width&&j>=0&&j<width)
  const k=4*(i+j*width)
  return data.subarray(k,k+4)
}
const soft=()=>({clay:.9,puddle:0})
const ink=(wake,s,u)=>texel(wake,s,u)[3]
const hasPrint=wake=>wake.map.image.data.some((v,i)=>i%4===3&&v>0)

test('a lugged imprint follows the curved rear contact path and feathers behind the rider',()=>{
  const wake=tyreWake(soft,true)
  const lane=s=>.61*Math.sin((s-180)*.66)
  for(let i=0;i<=120;i++){
    const s=180+i*.1
    wake.update({...pose(s,30,i/300),u:lane(s)})
  }
  const samples=[]
  for(let i=0;i<60;i++){
    const p=pose(186+i*.1)
    p.u=lane(p.s)
    const {s,u}=tyreContact(p,false)
    samples.push(ink(wake,s,u))
    assert.equal(ink(wake,s,u+.32),0)
  }
  assert.ok(Math.min(...samples)>90,'Gaps in the rear tyre print')
  assert.ok(Math.max(...samples)-Math.min(...samples)>60,'Missing tread blocks')
  assert.ok(ink(wake,182,lane(182.715))<15)
  assert.equal(ink(wake,192,lane(192)),0,'Printed ahead of the rear tyre')
})

test('the imprint skips flight, concrete and replay cuts',()=>{
  const wake=tyreWake(soft,true)
  for(let i=0;i<=10;i++)wake.update({...pose(200+i,30,i/30),flight:i>3&&i<8?{}:null})
  assert.ok(ink(wake,202)>0&&ink(wake,209)>0)
  assert.equal(ink(wake,205),0)
  wake.update(pose(218,30,.35))
  assert.equal(hasPrint(wake),false)
  for(const s of [550,555,560])wake.update(pose(s,30,s/30))
  assert.equal(hasPrint(wake),false)
  for(const patch of [{tour:{}},{resetTime:1},{departure:{}},{grounded:false}]){
    for(let i=0;i<6;i++)wake.update({...pose(230+i,30,i/30),...patch})
    assert.equal(hasPrint(wake),false)
  }
})

test('mud is independent of display rate and preserves the front and rear water channels',()=>{
  function ride(n,enabled){
    const wake=tyreWake(()=>({clay:1,puddle:.8}),enabled)
    for(let i=0;i<=n;i++)wake.update(pose(176+i*12/n,30,i*.4/n))
    return wake
  }
  const slow=ride(1,true),fast=ride(48,true),waterOnly=ride(48,false)
  assert.ok(hasPrint(fast)&&!hasPrint(waterOnly))
  assert.deepEqual(slow.map.image.data,fast.map.image.data)
  let crests=0
  for(let i=-40;i<=12;i++)for(let j=-6;j<=6;j++){
    const s=188+i*.1,u=j*.1
    const a=texel(fast,s,u),b=texel(waterOnly,s,u)
    assert.deepEqual(a.subarray(0,3),b.subarray(0,3))
    if(b[2])crests++
  }
  assert.ok(crests>50)
})
