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

test('worker timing follows completed frame IDs even when queued poses are replaced',async()=>{
  const sent=[],frames=[],samples=[]
  const worker={postMessage:data=>sent.push(structuredClone(data))}
  const ready=threadedScene(worker,{clientWidth:1920,clientHeight:1080},assert.fail)
  worker.onmessage({data:{type:'ready',snapshot:{},light:new Uint8Array()}})
  const scene=await ready
  scene.renderer.onframe=snapshot=>frames.push(snapshot)
  scene.renderer.onPerformanceFrame=sample=>samples.push(sample)
  const draw=(s,id)=>scene.draw({s},false,false,[0,0,0],.82,id)
  const finish=(i,drawMs,width,height)=>{
    const {id,p}=sent[i]
    worker.onmessage({data:{type:'frame',id,drawMs,width,height,snapshot:{station:p.s}}})
  }
  draw(10,0)
  draw(20,1)
  scene.resize(.5,'Speed')
  draw(30,2)
  assert.equal(samples.length,0)
  finish(0,21,1080,607)
  draw(40)
  finish(1,12,960,540)
  finish(2,11,960,540)
  assert.deepEqual(sent.map(r=>r.id),[0,2,undefined])
  assert.deepEqual(frames,[{station:10},{station:30},{station:40}])
  assert.deepEqual(samples,[
    {id:0,drawMs:21,width:1080,height:607,snapshot:frames[0]},
    {id:2,drawMs:12,width:960,height:540,snapshot:frames[1]},
    {id:undefined,drawMs:11,width:960,height:540,snapshot:frames[2]}
  ])
})

test('camera switches wait for cockpit removal and use the newest pose',async()=>{
  const paints=[],sent=[]
  const worker={postMessage:data=>sent.push(structuredClone(data))}
  const ready=threadedScene(worker,{clientWidth:360,clientHeight:780},assert.fail,fn=>paints.push(fn))
  const finish=()=>worker.onmessage({data:{type:'frame',snapshot:{}}})
  worker.onmessage({data:{type:'ready',snapshot:{},light:new Uint8Array()}})
  const scene=await ready
  const rider={s:1,chase:false}
  scene.draw(rider,false,false)
  scene.draw(rider,false,false)
  rider.chase=true
  scene.draw(rider,false,false)
  finish()
  assert.equal(sent.length,1)
  rider.s=4
  scene.draw(rider,false,false)
  assert.equal(sent.at(-1).p.chase,false)
  rider.s=5
  scene.draw(rider,false,false)
  paints.shift()()
  finish()
  assert.equal(sent.at(-1).p.chase,true)
  assert.equal(sent.at(-1).p.s,5)
  finish()
  rider.chase=false
  scene.draw(rider,false,false)
  finish()
  // An automatic cut can also be cancelled while the browser is busy.
  rider.departure={age:0};rider.edgeView=true
  scene.draw(rider,false,false)
  rider.edgeView=false
  scene.draw(rider,false,false)
  finish()
  const length=sent.length
  paints.shift()()
  assert.equal(sent.length,length)
  assert.equal(sent.at(-1).p.edgeView,false)
})
