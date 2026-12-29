import test from 'node:test'
import assert from 'node:assert/strict'

globalThis.location={search:'?track=blacktide'}
const {raceParticles,r:moisture}=await import('../src/runtime/renderer.js')
const {$a:PerspectiveCamera}=await import('../src/runtime/landscape.js')
const {tyreSpray}=await import('../src/tyre-spray.js')
const {line,onSpan,SPAN,roadHeight}=await import('../src/course.js')
const {reset}=await import('../src/physics.js')

test('only flooded sections of the Blacktide causeway lift spray, including on concrete',()=>{
  // Locate a genuine flooded slab with a dry approach. Drainage can
  // move the contact patch when the causeway survey changes.
  let start
  for(let s=SPAN[0]+20;s<SPAN[1]-10;s+=.5){
    if(moisture(s,0).puddle<=.9)continue
    if(Array.from({length:28},(_,i)=>moisture(s-21+i*.5,0)).every(m=>m.damp>.45&&!m.puddle)){
      start=s-20;break
    }
  }
  assert.ok(onSpan(start),'expected both damp and flooded pavement')
  const p={...reset(),v:32,chase:true},dust=raceParticles(()=>1)
  const camera=new PerspectiveCamera(72,16/9,.19,23000)
  const frame={quality:'Ultra',wind:[.52,.19],cameraView:'drone'}
  let peak=0,mist=0
  for(let i=0;i<60;i++){
    const r=line(start+i*.5)
    Object.assign(p,{s:r.s,heading:r.a,y:roadHeight(r,0),time:i/64})
    camera.position.set(r.x+8,r.h+3,r.z+3)
    camera.lookAt(r.x,r.h+.7,r.z+2)
    camera.updateMatrixWorld()
    frame.time=p.time
    dust.update(p,camera,frame)
    if(p.s<start+12)assert.equal(frame.airDebris.spray,0)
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
