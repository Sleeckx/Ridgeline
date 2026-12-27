import {test} from 'node:test'
import assert from 'node:assert/strict'
import {threadedScene} from '../src/client-renderer.js'
test('a late renderer draws the latest ride pose, carries resizes and counts completed frames only',async()=>{
  const submissions=[]
  const target={clientWidth:348,clientHeight:808}
  const worker={postMessage:data=>submissions.push(structuredClone(data))}
  const result=threadedScene(worker,target,assert.fail)
  worker.onmessage({data:{type:'ready',snapshot:{station:0},light:new Uint8Array(528*492*4).fill(255)}})
  const scene=await result
  assert.equal(scene.groundLight(20,1),1)
  scene.draw({s:10},false,false)
  scene.draw({s:20},false,false)
  scene.resize(.6,'Speed')
  scene.draw({s:30},false,false)
  assert.equal(submissions.length,1)
  assert.equal(scene.renderer.completedFrames,0)
  worker.onmessage({data:{type:'frame',drawMs:19,snapshot:{station:10}}})
  assert.equal(submissions.length,2)
  assert.equal(submissions[1].p.s,30)
  assert.equal(submissions[1].size.scale,.6)
  assert.equal(scene.renderer.completedFrames,1)
  assert.equal(scene.renderer.drawMs,19)
  assert.equal(scene.snapshot.station,10)
})
