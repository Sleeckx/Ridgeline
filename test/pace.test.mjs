import {test} from 'node:test'
import assert from 'node:assert/strict'
import {paceControl} from '../src/pace.js'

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
