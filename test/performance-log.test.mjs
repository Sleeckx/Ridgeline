import test from 'node:test'
import assert from 'node:assert/strict'
import {performanceLog} from '../src/performance-log.js'

function setup(worker=false,backend){
  let time=0
  const calls=[]
  const canvas={width:3840,height:2160,clientWidth:1920,clientHeight:1080}
  const world={
    backend:worker?'Wasm worker':'WebGPU',scale:2,
    renderer:{software:worker,completedFrames:worker?0:undefined,backend,
      info:{render:{drawCalls:257,triangles:1048225,frameCalls:7},memory:{total:9*1048576}}},
    draw(...args){calls.push(args[5]);time+=3},
    mirrorUpdated:true,mirror:{width:1600,height:900,scissorTest:true,scissor:{width:800,height:450}},
    mirrorPass:{drawMs:1.75,calls:47,triangles:260450},nearShadowWidth:4096,farShadowWidth:2048,samples:4,
    snapshot:{cameraView:'chase',visibleProps:304,propTriangles:50211,whitewater:true}
  }
  const log=performanceLog('test',true,()=>time)
  log.attach(world,canvas)
  const pose={s:580,u:0,v:30,section:0,time:14,chase:true}
  function draw(t,mode='race',animation=true){
    time=t
    log.begin(mode,t,animation)
    time+=1
    log.step()
    log.draw(pose,{quality:'Ultra',sound:true},[0,0,0],1)
    log.end()
    return calls.at(-1)
  }
  function finish(id,t){
    time=t
    log.workerFrame({id,width:640,height:360,drawMs:19,snapshot:world.snapshot})
  }
  function read(){
    const report=JSON.parse(JSON.stringify(log.report()))
    const rows=report.frames.map(frame=>Object.fromEntries(report.columns.map((k,i)=>[k,frame[i]])))
    return {report,rows}
  }
  return {log,draw,finish,read,pose}
}

test('station, movement, actual draw costs and player markers survive page breaks and pauses',()=>{
  const {log,draw,read,pose}=setup()
  for(let i=0;i<512;i++)draw(i*10)
  pose.s=585
  const id=draw(5200)
  log.mark()
  log.suspend()
  draw(65500)
  draw(65512)
  draw(72000,'replay')
  draw(72050,'replay')
  const {report,rows}=read()
  assert.equal(report.practice,true)
  assert.equal(report.markers[0].id,id)
  assert.equal(rows[512].id,id)
  const peak=report.summary.race.worstFrames[0]
  assert.equal(peak.stationM,585)
  assert.equal(peak.landmark,'Eagle Gorge')
  assert.equal(peak.previous.stationM,580)
  assert.equal(peak.intervalMs,90)
  assert.equal(peak.camera,'chase')
  assert.equal(peak.fps,11.111)
  assert.equal(report.markers[0].landmark,'Eagle Gorge')
  assert.equal(peak.speedKmh,108)
  assert.equal(peak.quality,'Ultra')
  assert.equal(peak.drawMs,3)
  assert.equal(peak.updateMs,1)
  assert.equal(peak.cpuMs,4)
  assert.equal(peak.renderWidth,3840)
  assert.equal(peak.drawCalls,257)
  assert.equal(peak.triangles,1048225)
  assert.equal(peak.props,304)
  assert.equal(peak.resourceMiB,9)
  assert.equal(peak.mirrorUpdated,1)
  assert.equal(peak.mirrorAreaPct,25)
  assert.equal(peak.mirrorDrawMs,1.75)
  assert.equal(peak.mirrorDrawCalls,47)
  assert.equal(peak.mirrorTriangles,260450)
  assert.equal(peak.physicsSteps,1)
  assert.equal(peak.gpuMs,null)
  assert.equal(rows[513].intervalMs,null)
  assert.equal(report.summary.race.samples,513)
  assert.equal(report.summary.replay.maxMs,50)
})

test('worker reports use completion spacing, never skipped requests or stale message IDs',()=>{
  const old=setup(true).draw(0)
  const {log,draw,read,finish}=setup(true)
  const first=draw(1)
  finish(old,8)
  draw(10)
  finish(first,25)
  const actual=draw(29,'race',false)
  finish(actual,78)
  finish(actual,90)
  log.suspend()
  const after=draw(3589)
  finish(after,3620)
  const {report,rows}=read()
  assert.deepEqual(rows.map(row=>row.intervalMs),[null,null,53,null])
  assert.equal(report.summary.race.samples,1)
  assert.equal(rows[1].workerMs,null)
  assert.equal(rows[2].workerMs,19)
  assert.equal(rows[2].workerDelayMs,48)
  assert.equal(rows[2].renderWidth,640)
  assert.equal(rows[2].animationTick,0)
})

test('asynchronous GPU times stay with the sampled draw and failed probes never interrupt the game',async()=>{
  let complete,count=0
  const {read,draw}=setup(false,{
    hasTimestamp:true,
    beginTimer(){count++;return {}},
    endTimer(){return new Promise(done=>{complete=done})}
  })
  draw(10)
  draw(310)
  assert.equal(count,1)
  complete({delta:15.201})
  await Promise.resolve()
  draw(320)
  assert.equal(count,2)
  assert.deepEqual(read().rows.map(r=>r.gpuMs),[15.201,null,null])
  const fail=setup(false,{hasTimestamp:true,beginTimer(){throw Error('disabled')},endTimer(){}})
  fail.draw(5)
  assert.equal(fail.read().rows[0].drawMs,3)
  assert.equal(fail.read().report.devices[0].gpuTimer,false)
})

test('logs separate the presented pose, simulation, submission interval and active viewport',()=>{
  let t=0,last
  const scene={backend:'WebGPU',renderer:{},sceneWidth:2880,sceneHeight:1418,
    draw(p){last=p;t+=p.cost}}
  const log=performanceLog('test',false,()=>t)
  log.attach(scene,{width:3840,height:1890})
  const pose={s:516.5,time:11,section:0},view={s:516.25,time:10.993,cost:12}
  for(const ms of [0,16.7]){
    t=ms
    log.begin('race',ms)
    log.draw(pose,{quality:'Ultra',adaptiveUltra:true},[],1,view)
    log.end()
    view.cost=17
  }
  assert.equal(last,view)
  const {columns,frames}=log.report()
  const at=(i,key)=>frames[i][columns.indexOf(key)]
  assert.equal(at(0,'submitIntervalMs'),null)
  assert.equal(at(1,'submitIntervalMs'),21.7)
  assert.equal(at(1,'intervalMs'),16.7)
  assert.equal(at(1,'visualStationM'),516.25)
  assert.equal(at(1,'stationM'),516.5)
  assert.equal(at(1,'visualRideTimeS'),10.993)
  assert.equal(at(1,'sceneWidth'),2880)
  assert.equal(at(1,'renderWidth'),3840)
  assert.equal(at(1,'adaptiveUltra'),1)
})

test('raw display stamps stay separate from callback time and bike motion',()=>{
  let t=10
  const log=performanceLog('test',true,()=>t)
  const world={renderer:{},draw(){}}
  log.attach(world,{})
  for(const [stamp,now,delta] of [[10,10,0],[43.5,29.8,20.3]]){
    t=now
    log.begin('race',stamp,true,undefined,delta)
    log.draw({s:0,time:0,v:0},{quality:'Ultra'},[0,0,0],1)
    log.end()
  }
  const {columns,frames}=log.report()
  const row=Object.fromEntries(columns.map((name,i)=>[name,frames[1][i]]))
  assert.equal(row.intervalMs,33.5)
  assert.equal(row.callbackIntervalMs,19.8)
  assert.equal(row.motionDeltaMs,20.3)
  assert.equal(row.submitIntervalMs,19.8)
})
