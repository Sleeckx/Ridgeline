import test from 'node:test'
import assert from 'node:assert/strict'

globalThis.location={search:'?track=blacktide'}
const {raceParticles,r:moisture}=await import('../src/runtime/renderer.js')
const {$a:PerspectiveCamera}=await import('../src/runtime/landscape.js')
const {tyreSpray}=await import('../src/tyre-spray.js')
const {line,onSpan}=await import('../src/course.js')
const {reset}=await import('../src/physics.js')

test('only flooded sections of the Blacktide causeway lift spray, including on concrete',()=>{
  assert.ok(onSpan(1636)&&moisture(1636,0).puddle>.9)
  assert.ok(moisture(1620,0).damp>.45&&moisture(1620,0).puddle===0)
  const p={...reset(),v:32,chase:true},dust=raceParticles(()=>1)
  const camera=new PerspectiveCamera(72,16/9,.19,23000)
  const frame={quality:'Ultra',wind:[.52,.19],cameraView:'drone'}
  let peak=0,mist=0
  for(let i=0;i<60;i++){
    const r=line(1616+i*.5)
    Object.assign(p,{s:r.s,heading:r.a,y:r.h,time:i/64})
    camera.position.set(r.x+8,r.h+3,r.z+3)
    camera.lookAt(r.x,r.h+.7,r.z+2)
    camera.updateMatrixWorld()
    frame.time=p.time
    dust.update(p,camera,frame)
    if(p.s<1630)assert.equal(frame.airDebris.spray,0)
    peak=Math.max(peak,frame.airDebris.spray)
    for(let j=0;j<12*dust.count;j+=12){
      const b=dust.buffer
      if(b[j+7]===0&&b[j+10]>b[j+8])mist=Math.max(mist,b[j+11])
    }
  }
  assert.ok(peak>=75&&peak<=256)
  assert.ok(mist>.06&&mist<=.24)
})

test('a half-second saturated frame has bounded sampling, emission and lifetime',()=>{
  const p={...reset(),s:1616,v:38,heading:0}
  let samples=0,births=0
  const spray=tyreSpray(()=>{samples++;return {puddle:1}},()=>{births++;return 1})
  spray.reset(p)
  p.s+=19
  spray.advance(p,.5,.5,1.23)
  assert.ok(samples>=150&&samples<=256)
  assert.ok(births>=180&&births<=256)
  spray.draw(1.1,[],()=>assert.fail('spray outlived its ballistic flight'))
})
