import {test} from 'node:test'
import assert from 'node:assert/strict'
import {paceControl,openingScale,frameCounter,fpsMeter} from '../src/pace.js'

test('compact FPS meter counts finished frames, stutters and explicit restarts',()=>{
  const meter=fpsMeter()
  for(let i=0;i<12;i++)assert.equal(meter.sample(.05,1),undefined)
  assert.equal(meter.sample(.06,1),20)
  assert.equal(meter.sample(.69,0),0)
  assert.equal(meter.sample(.63,33),undefined)
  meter.reset()
  assert.equal(meter.sample(.1,2),undefined)
  assert.equal(meter.sample(55,1),undefined)
  assert.equal(meter.sample(.7,42),60)
})

test('Auto finds a stable scale in the countdown for a range of vsync-bound phones',()=>{
  for(const speed of [.83,.91,1,1.1,1.24,1.36,1.48,1.6,1.8,2.1]){
    const pace=paceControl(false,1.78)
    const changes=[]
    let frames=0
    for(let time=0;time<17.55;){
      const cost=.35+.65*(pace.scale/speed)**2
      const dt=Math.max(1,Math.ceil(cost-.00001))/60
      time+=dt
      const scale=pace.sample(dt,1,time<2.55)
      if(scale!==undefined)changes.push(time)
      if(time>=2.55)frames++
    }
    assert.ok(changes.every(t=>t<=2.55),'late resize on '+speed)
    assert.ok(frames>=899,'lost '+(900-frames)+' frames on '+speed)
    assert.ok(pace.scale>=.78&&pace.scale<=1.78)
  }
})
test('Auto only counts finished worker frames and handles a hidden page',()=>{
  const pace=paceControl(true,.7,.66)
  for(let f=0;f<145;f++)pace.sample(1/60,f%4===0?1:0,true)
  assert.equal(pace.scale,.46)
  assert.equal(pace.sample(12,1),undefined)
  pace.resume()
  for(let f=0;f<600;f++)pace.sample(1/60,f%2,false)
  assert.equal(pace.scale,.46)
})
test('Auto can respond immediately to additional load and throttling during play',()=>{
  const pace=paceControl(false,1.78,1.5)
  for(let f=0;f<150;f++)pace.sample(1/60,1,true)
  const start=pace.scale
  for(let f=0;f<30;f++)pace.sample(1/30,1)
  assert.ok(pace.scale<start*.86)
})

test('Auto responds to lost frames even above its initial performance estimate',()=>{
  for(const software of [false,true]){
    const pace=paceControl(software,1.35,1)
    for(let i=0;i<144;i++)pace.sample(1/144,1)
    assert.equal(pace.scale,1)
    for(let i=0;i<144;i++)pace.sample(1/144,i%2)
    assert.ok(pace.scale<1)
  }
})

test('completed worker frames exclude menu and paused work, including a stalled draw',()=>{
  const renderer={completedFrames:20}
  const sample=frameCounter(renderer)
  assert.equal(sample(),0)
  renderer.completedFrames+=2
  assert.equal(sample(),2)
  assert.equal(sample(),0)
  renderer.completedFrames+=1
  const afterPause=frameCounter(renderer)
  assert.equal(afterPause(),0)
  renderer.completedFrames++
  assert.equal(afterPause(),1)
  assert.equal(frameCounter({})(),1)
})

test('a restart reuses the measured scale and does not probe upwards again',()=>{
  for(const [software,ceiling,known] of [[false,1.78,.91],[true,.7,.52]]){
    const pace=paceControl(software,ceiling,known)
    assert.equal(openingScale(software,ceiling,known),pace.scale)
    for(let i=0;i<760;i++)assert.equal(pace.sample(1/60,1,i<153),undefined)
    assert.equal(pace.scale,known)
    assert.equal(openingScale(software,known,ceiling),known)
  }
})

test('sustained slow frames during countdown lower resolution before the gate opens',()=>{
  const pace=paceControl(true,.7)
  const opening=pace.scale
  for(let i=0;i<5;i++)pace.sample(.42,1,true)
  assert.ok(pace.scale<opening)
  assert.equal(pace.scale,.46)
})
