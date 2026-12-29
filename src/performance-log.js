import {summarizeFrames} from './frame-summary.js'
import {graphicsPresets} from './pc-graphics.js'
import {track} from './tracks.js'
import {placeName} from './course.js'

// Keep the hot path numeric. Translate labels, round times, sort outliers and
// serialize only when the player explicitly requests a file.
const phases=['count','race','coast','replay']
const cameras=['helmet','chase','ridge','drone']
const columns=[
  'id','segment','phase','elapsedMs','intervalMs','fps','tickMs','animationTick','cpuMs','updateMs','drawMs',
  'gpuMs','workerMs','workerDelayMs','workerCompleteMs','physicsSteps','rideTimeS','replayTimeS','stationM','section',
  'offsetM','speedKmh','gear','rpm','throttle','brake','steer','grounded','jumpM','recovering','camera',
  'yawRad','pitchRad','quality','device','renderWidth','renderHeight','scale','drawCalls','triangles',
  'renderPasses','props','propTriangles','mirrorWidth','mirrorHeight','mirrorUpdated','nearShadowWidth',
  'farShadowWidth','msaaSamples','waterVisible','hdr','resourceMiB','textures','geometries','programs',
  'heapMiB','sound','assist','reducedMotion','mirrorAreaPct','mirrorDrawMs','mirrorDrawCalls','mirrorTriangles',
  'sceneWidth','sceneHeight','adaptiveUltra','visualStationM','visualRideTimeS','submitIntervalMs','callbackIntervalMs','motionDeltaMs'
]
const c=Object.fromEntries(columns.map((name,i)=>[name,i]))
const names={phase:phases,camera:cameras,quality:graphicsPresets}
const pageSize=512,miB=1024**2
const round=n=>Math.round(n*1000)/1000
let nextId=1

function deviceInfo(world){
  const renderer=world.renderer,backend=renderer.backend
  const device={renderer:world.backend,worker:renderer.completedFrames!=null,software:!!renderer.software,
    gpuTimer:false}
  // Only query the active graphics context. Missing optional diagnostics
  // (including privacy-restricted renderer names) must never block a ride.
  try{
    device.gpuTimer=!!backend?.hasTimestamp&&typeof backend.beginTimer==='function'&&typeof backend.endTimer==='function'
    const info=backend?.device?.adapterInfo
    if(info)device.adapter={vendor:info.vendor,architecture:info.architecture,description:info.description,
      fallback:info.isFallbackAdapter}
    const gl=backend?.gl
    if(gl){
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      device.adapter={vendor:gl.getParameter(ext?.UNMASKED_VENDOR_WEBGL??gl.VENDOR),
        description:gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)}
    }
  }catch{}
  return device
}

function sceneStats(row,snapshot){
  if(!snapshot)return
  const view=cameras.indexOf(snapshot.cameraView)
  if(view>=0)row[c.camera]=view
  row[c.props]=snapshot.visibleProps
  row[c.propTriangles]=snapshot.propTriangles
  row[c.waterVisible]=Number(!!(snapshot.basinVisible||snapshot.whitewater))
  row[c.hdr]=Number(!!snapshot.displayHDR)
}

export function performanceLog(version,practice=false,now=()=>performance.now()){
  const start=now(),firstId=nextId,pages=[],devices=[],viewports=[],stalls=[],markers=[]
  let count=0,current,started,phase,segment=0,lastTick,lastCompletion
  let world,canvas,device,nextProbe=0,inFlight=false,observer
  const entries=list=>{
    for(const entry of list){
      if(entry.startTime<start)continue
      stalls.push({type:entry.entryType,elapsedMs:round(entry.startTime-start),durationMs:round(entry.duration),
        blockingMs:entry.blockingDuration==null?undefined:round(entry.blockingDuration)})
    }
  }
  function observe(){
    if(observer||typeof PerformanceObserver==='undefined')return
    try{
      const types=PerformanceObserver.supportedEntryTypes
      const type=types?.includes('long-animation-frame')?'long-animation-frame':types?.includes('longtask')?'longtask':null
      if(!type)return
      observer=new PerformanceObserver(list=>entries(list.getEntries()))
      observer.observe({type})
    }catch{observer=null}
  }
  function suspend(){
    phase=null
    if(observer){
      entries(observer.takeRecords())
      observer.disconnect()
      observer=null
    }
  }
  function viewport(){
    viewports.push({elapsedMs:round(now()-start),width:canvas?.clientWidth,height:canvas?.clientHeight,
      pixelRatio:globalThis.devicePixelRatio??1,fullscreen:!!globalThis.document?.fullscreenElement})
  }
  function attach(scene,target){
    if(scene===world)return
    suspend()
    world=scene;canvas=target;device=deviceInfo(world)
    devices.push(device)
    viewport()
  }
  function rowAt(n){
    const offset=(n%pageSize)*columns.length
    return pages[Math.floor(n/pageSize)].subarray(offset,offset+columns.length)
  }
  function workerFrame({id,width,height,drawMs,snapshot}){
    // A worker can finish a previous ride's pose or replace pending poses.
    // Only completed IDs contribute to the worker's interval distribution.
    const n=id-firstId
    if(!Number.isInteger(id)||n<0||n>=count)return
    const row=rowAt(n)
    if(Number.isFinite(row[c.workerCompleteMs]))return
    const t=now()-start
    row[c.workerCompleteMs]=t
    row[c.workerMs]=drawMs
    row[c.workerDelayMs]=t-row[c.elapsedMs]-row[c.updateMs]
    row[c.renderWidth]=width;row[c.renderHeight]=height
    sceneStats(row,snapshot)
    if(row[c.segment]===segment){
      if(lastCompletion!=null)row[c.intervalMs]=t-lastCompletion
      lastCompletion=t
    }
  }
  function begin(stage,tick,animation=true,replayTime,motionDelta){
    started=now()
    if(phase!==stage){
      phase=stage;segment++;lastTick=lastCompletion=null
      observe()
    }
    if(count%pageSize===0)pages.push(new Float64Array(pageSize*columns.length).fill(NaN))
    current=rowAt(count++)
    current[c.id]=nextId++
    current[c.segment]=segment
    current[c.phase]=phases.indexOf(phase)
    current[c.elapsedMs]=started-start
    current[c.replayTimeS]=replayTime
    current[c.motionDeltaMs]=motionDelta
    current[c.animationTick]=Number(animation)
    current[c.physicsSteps]=0
    if(lastTick!=null)current[c.tickMs]=tick-lastTick
    lastTick=tick
  }
  function step(){if(current)current[c.physicsSteps]++}
  function end(){
    if(!current)return
    if(Number.isFinite(current[c.drawMs]))current[c.cpuMs]=now()-started
    else{
      // The final coast tick opens the results without a riding draw.
      count--;nextId--
      if(count%pageSize===0)pages.pop()
    }
    current=null
  }
  function mark(){
    if(!count)return
    const row=rowAt(count-1),s=row[c.stationM]
    markers.push({id:row[c.id],elapsedMs:round(now()-start),phase:phases[row[c.phase]],
      rideTimeS:round(row[c.rideTimeS]),stationM:round(s),landmark:placeName(s,row[c.section])})
  }
  function draw(p,settings,pose,brightness,display=p){
    const row=current,renderer=world.renderer
    row[c.device]=devices.length-1
    row[c.rideTimeS]=p.time;row[c.stationM]=p.s;row[c.section]=p.section;row[c.offsetM]=p.u
    row[c.speedKmh]=p.v*3.6;row[c.gear]=p.gear;row[c.rpm]=p.rpm
    row[c.throttle]=p.throttle;row[c.brake]=p.brake;row[c.steer]=p.steer
    row[c.grounded]=Number(p.grounded);row[c.jumpM]=p.jump;row[c.recovering]=Number(p.resetTime>0)
    row[c.yawRad]=p.viewYaw;row[c.pitchRad]=p.viewPitch
    row[c.camera]=p.replay?3:p.chase?1:p.departure&&p.edgeView?2:0
    row[c.quality]=graphicsPresets.indexOf(settings.quality)
    row[c.sound]=Number(settings.sound);row[c.assist]=Number(settings.steeringAssist);row[c.reducedMotion]=Number(settings.reduce)
    const backend=renderer.backend
    let token
    // At most one asynchronous readback, roughly five per second. Never
    // wait on the graphics queue or request a new device to collect stats.
    if(device.gpuTimer&&!inFlight&&started>=nextProbe){
      nextProbe=started+200
      try{token=backend.beginTimer()}catch{device.gpuTimer=false}
    }
    const before=now()
    row[c.updateMs]=before-started
    row[c.visualStationM]=display.s
    row[c.visualRideTimeS]=display.time
    world.draw(display,settings.reduce,false,pose,brightness,row[c.id])
    row[c.drawMs]=now()-before
    if(token!=null){
      inFlight=true
      const origin=device
      const done=result=>{
        if(Number.isFinite(result?.delta)&&result.delta>=0){
          row[c.gpuMs]=result.delta
          if(origin===device&&phase&&row[c.segment]===segment)world.sampleGPU?.(result.delta)
        }
        inFlight=false
      }
      const fail=()=>{origin.gpuTimer=false;inFlight=false}
      try{backend.endTimer(token).then(done,fail)}catch{fail()}
    }
    if(device.worker)return
    row[c.intervalMs]=row[c.tickMs]
    row[c.renderWidth]=canvas?.width;row[c.renderHeight]=canvas?.height
    row[c.scale]=world.scale
    sceneStats(row,world.snapshot)
    if(!renderer.software){
      const render=renderer.info?.render,memory=renderer.info?.memory,mirror=world.mirror
      row[c.drawCalls]=render?.drawCalls;row[c.triangles]=render?.triangles;row[c.renderPasses]=render?.frameCalls
      row[c.resourceMiB]=memory?.total/miB
      row[c.textures]=memory?.textures;row[c.geometries]=memory?.geometries;row[c.programs]=memory?.programs
      row[c.mirrorWidth]=mirror?.width??0;row[c.mirrorHeight]=mirror?.height??0
      row[c.mirrorUpdated]=Number(world.mirrorUpdated)
      if(world.mirrorUpdated&&mirror){
        const pass=world.mirrorPass
        row[c.mirrorAreaPct]=mirror.scissorTest?100*mirror.scissor.width*mirror.scissor.height/(mirror.width*mirror.height):100
        row[c.mirrorDrawMs]=pass?.drawMs
        row[c.mirrorDrawCalls]=pass?.calls
        row[c.mirrorTriangles]=pass?.triangles
      }
      row[c.nearShadowWidth]=world.nearShadowWidth;row[c.farShadowWidth]=world.farShadowWidth
      row[c.msaaSamples]=world.samples
      row[c.sceneWidth]=world.sceneWidth??canvas?.width
      row[c.sceneHeight]=world.sceneHeight??canvas?.height
      row[c.adaptiveUltra]=Number(settings.quality==='Ultra'&&settings.adaptiveUltra===true)
    }
    if(count%60===1)row[c.heapMiB]=globalThis.performance?.memory?.usedJSHeapSize/miB
  }
  function report(){
    if(observer)entries(observer.takeRecords())
    const rows=[]
    for(let i=0;i<count;i++){
      const row=rowAt(i),values=[]
      for(let j=0;j<columns.length;j++){
        const key=names[columns[j]],n=row[j]
        values.push(key?key[n]??null:Number.isFinite(n)?round(n):null)
      }
      if(row[c.intervalMs]>0)values[c.fps]=round(1000/row[c.intervalMs])
      if(i>0){
        const prev=rowAt(i-1)
        if(prev[c.segment]===row[c.segment]){
          values[c.callbackIntervalMs]=round(row[c.elapsedMs]-prev[c.elapsedMs])
          const end=r=>r[c.elapsedMs]+r[c.cpuMs]
          const delta=end(row)-end(prev)
          if(!devices[row[c.device]]?.worker&&Number.isFinite(delta))values[c.submitIntervalMs]=round(delta)
        }
      }
      rows.push(values)
    }
    return {
      format:'ridgeline-mx-pc/1',version,track:track.id,practice,devices,viewports,markers,stalls,
      cpuThreads:globalThis.navigator?.hardwareConcurrency,
      summary:summarizeFrames(columns,rows),
      notes:[
        'Match each frames array to columns in order. Device indexes refer to devices. Times are milliseconds unless marked otherwise.',
        'software indicates the game rasterizer. A WebGPU adapter marked fallback can also be software. GPU times are sampled, never inferred from FPS.',
        'callbackIntervalMs measures elapsed time between callback starts. motionDeltaMs is the time advanced for the ride or replay before fixed-step interpolation.',
        'intervalMs measures browser animation timestamp spacing or completed worker frames. It does not measure physical display refreshes. First frames after breaks and unconfirmed worker draws have null intervals.',
        'cpuMs is main-thread work, updateMs precedes the draw, drawMs measures the synchronous draw or worker submission. workerDelayMs includes queueing, rasterization and message delivery.',
        'gpuMs samples asynchronous GPU timestamps where supported. Null means not sampled or unavailable. resourceMiB counts renderer-tracked resources, not total VRAM.',
        'visualStationM and visualRideTimeS describe the pose sent to the renderer. submitIntervalMs measures spacing between main-thread frame submissions. It does not measure screen presentation.',
        'sceneWidth and sceneHeight are the active scene viewport before the final anti-aliasing pass. renderWidth and renderHeight are the full output buffer.',
        'mirrorAreaPct is the percent of the full water target inside the capture rectangle. mirrorDrawMs, mirrorDrawCalls and mirrorTriangles are the synchronous render and submissions during that capture, including any nested shadow work. They are part of the frame totals.',
        'Render counts include extra passes. Mirror dimensions can reflect a reused target. Markers refer to the most recent frame when M was pressed.'
      ],columns,frames:rows
    }
  }
  function download(){
    const file=new Blob([JSON.stringify(report())],{type:'application/json'})
    const url=URL.createObjectURL(file)
    const link=document.createElement('a')
    link.href=url
    link.download='ridgeline-mx-pc-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'Z.json'
    try{document.body.append(link);link.click()}
    finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
  }
  return {attach,viewport,begin,step,draw,end,suspend,workerFrame,mark,report,download,
    get recording(){return !!current},get length(){return count}}
}
