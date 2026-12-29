import test from 'node:test'
import assert from 'node:assert/strict'
import {line,verge} from '../src/course.js'
import {reset} from '../src/physics.js'
import {flightCamera} from '../src/airshot.js'
import {tyreContact,tyreSpray} from '../src/tyre-spray.js'
import {raceParticles,r as moisture} from '../src/runtime/renderer.js'
import {$a as PerspectiveCamera} from '../src/runtime/landscape.js'

const rut=1.63
function ride(p,s,v,time){
  const row=line(s)
  Object.assign(p,{time,s,v,heading:row.a,pitch:Math.atan(row.gr),y:verge(row,p.u),rearRate:v/.334})
  return row
}

test('front bow wave and rear jet follow separate contact patches through a short hollow',()=>{
  const p={...reset(),u:rut},view=new PerspectiveCamera().matrixWorldInverse.elements
  function pass(start,end,speed){
    const spray=tyreSpray(moisture,()=>1),dt=(end-start)/speed
    ride(p,start,speed,0)
    spray.reset(p)
    ride(p,end,speed,dt)
    const front=spray.advance(p,dt,dt,1.23)
    let left=0,right=0,height=0,count=0
    spray.draw(dt+.12,view,(x,y,z,rx,ry,angle,alpha,mist)=>{
      if(mist||alpha<.12)return
      count++
      left=Math.max(left,p.u-x)
      right=Math.max(right,x-p.u)
      height=Math.max(height,y-verge(line(-z),x))
    })
    return {front,height,left,right,count}
  }
  // Only the leading tyre is wet on entry. Only the trailing one is wet
  // on exit, so the latter must not trigger the helmet visor.
  const entry=pass(4.5,6.12,32),exit=pass(7.5,8.8,32)
  assert.ok(entry.front>.9&&exit.front===0)
  for(const fan of [entry,exit]){
    assert.ok(fan.count>=7&&fan.left>.65&&fan.right>.65)
    assert.ok(fan.height>.9)
  }
  assert.ok(exit.height>entry.height)
  assert.ok(pass(4.5,6.12,10).height<entry.height*.6)
  assert.ok(pass(7.5,8.8,10).height<exit.height*.6)
  p.heading+=.55
  assert.ok(tyreContact(p,true).u>p.u+.34&&tyreContact(p,false).u<p.u-.34)
})

// Exercise the live renderer and its packed stream shared by GPU and WASM.
function crossing(view,fps,{u=rut,steady=false,...changes}={}){
  const p={...reset(),u,chase:view!=='helmet',throttle:1,...changes}
  const particles=raceParticles(()=>1),camera=new PerspectiveCamera(88,16/9,.12,23000)
  const frame={quality:'Ultra',cameraView:view,wind:[.51,.19]}
  let peak=0,volume=0,beads=0
  for(let i=0;i<=fps/2;i++){
    const r=ride(p,3+32*i/fps,32,i/fps)
    if(view==='chase')flightCamera(camera,p,steady)
    else if(view==='helmet'){
      camera.position.set(r.x+u*r.c,p.y+1.53,r.z+u*r.n)
      camera.rotation.set(-.111+p.pitch*.69,-r.a,0,'YXZ')
    }else{
      camera.position.set(r.x+8*r.c-3*r.n,p.y+3,r.z+8*r.n+3*r.c)
      camera.lookAt(r.x+u*r.c-2*r.n,p.y+.73,r.z+u*r.n+2*r.c)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    frame.time=p.time
    frame.forest=r.f
    particles.update(p,camera,frame,steady)
    assert.ok(particles.count<=384&&particles.buffer.subarray(0,12*particles.count).every(Number.isFinite))
    peak=Math.max(peak,frame.airDebris.spray)
    beads+=frame.airDebris.visor
    for(let j=0;j<12*particles.count;j+=12){
      if(particles.buffer[j+7]===3)volume+=particles.buffer[j+11]/fps
    }
  }
  particles.update(reset(),camera,frame,false,true)
  assert.equal(particles.count,0)
  return {peak,volume,beads}
}

test('a fast puddle crossing is visible in all three views even between two dry frames',()=>{
  // At 5 Hz we advance from 3 to 9.4 metres in a single frame.
  for(const s of [3,9.4])for(const offset of [.726,-.715])assert.equal(moisture(s+offset,rut).puddle,0)
  for(const view of ['helmet','chase','drone']){
    const fast=crossing(view,120),slow=crossing(view,5)
    assert.ok(fast.peak>=(view==='helmet'?8:28))
    assert.ok(slow.peak>=fast.peak*.6)
    assert.ok(slow.volume>fast.volume*.55&&slow.volume<fast.volume*1.6)
    assert.equal(fast.beads>0,view==='helmet')
  }
  const calm=crossing('helmet',60,{steady:true})
  assert.ok(calm.peak>=3&&calm.beads===0)
})

test('dry, airborne, recovery and tour passes displace no standing water',()=>{
  for(const state of [{u:0},{grounded:false},{flight:{}},{departure:{}},{resetTime:1},{tour:{}}]){
    assert.deepEqual(crossing('drone',30,state),{peak:0,volume:0,beads:0})
  }
  const p={...reset(),u:rut},spray=tyreSpray(moisture,()=>1)
  ride(p,4,32,0)
  spray.reset(p)
  p.grounded=false
  ride(p,6.8,32,.0875)
  spray.advance(p,.0875,.0875,1.23)
  p.grounded=true
  ride(p,10,32,.1875)
  spray.advance(p,.1,.1875,1.23)
  spray.draw(.21,[],()=>assert.fail('sprayed along an airborne path'))
})
