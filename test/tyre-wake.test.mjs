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
