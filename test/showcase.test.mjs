import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {GALLERY,SPAN,RIVER,line,LENGTH,roadHeight,sector} from '../src/course.js'
import {practiceAt,reset,step,STEP} from '../src/physics.js'
import {vistas,tourPose} from '../src/tour.js'
import {streamY,falls,GORGE_Y,impact} from '../src/wildwater.js'
import {cascades,LAKE_Y,wetZone} from '../src/basin.js'
import {bay,galleryLight} from '../src/gallery-light.js'
import {createReflections,mirrorPlane} from '../src/reflection.js'
import {gondola,wireHeight,terminal,spanPoint} from '../src/ropeway.js'
import {buildSection,warmLandmarks,packSection,unpackSection} from '../src/track.js'
import {roostProfile,createDust,tireMoisture,tyreTrail,DUST_LIMIT,STRIDE} from '../src/dust.js'
import {detailBudget} from '../src/stands.js'
import {rangeDetail} from '../src/massif.js'

test('all tour cameras travel with finite poses and safe practice starts',()=>{
  assert.equal(new Set(vistas.map(v=>v.name)).size,14)
  let distance=-1
  for(const [index,v] of vistas.entries()){
    assert.ok(v.entry>=0&&v.entry<=v.metres&&v.metres>distance)
    distance=v.metres
    for(let i=0;i<=40;i++){
      const progress=i/40,clock=5+progress*v.duration
      const p=tourPose(index,progress,clock)
      const zoomed=tourPose(index,progress,clock,1.3,1.31,2.4)
      assert.ok([...p.tour.eye,p.s,p.heading,p.pitch,p.tour.fov].every(Number.isFinite))
      assert.ok(Math.abs(zoomed.pitch)<=1.37&&zoomed.tour.fov<p.tour.fov)
      assert.deepEqual(zoomed.tour.eye,p.tour.eye)
      assert.equal(p.tour.index,index)
      assert.ok(p.tour.fov>45&&p.tour.fov<100)
      if(index===3)assert.ok(p.y>GORGE_Y)
      else if(index===6)assert.ok(p.y>LAKE_Y)
      else if(index>7)assert.ok(p.y>streamY(p.s))
      else assert.ok(p.y>line(p.s).h)
    }
    const p=practiceAt(v.entry),r=line(v.entry)
    assert.ok(p.practice&&p.grounded&&!p.tour)
    assert.equal(p.s,v.entry);assert.equal(p.lastSafe,v.entry)
    assert.equal(p.y,roadHeight(r,0));assert.equal(p.section,sector(v.entry))
    for(let tick=0;tick<1500&&p.s<v.metres+12;tick++)step(p,STEP,{steer:0})
    assert.ok(p.s>v.metres&&p.recoveries===0,v.name)
  }
  assert.ok(!reset().practice)
})
test('bridge and gallery guard rails scrub glancing impacts on both sides',()=>{
  for(const [s,limit] of [[554,3.12],[1653,4.08]])for(const side of [-1,1]){
    const p=Object.assign(practiceAt(s),{u:limit*side,velocity:9*side,v:30})
    step(p,STEP,{steer:side})
    assert.ok(p.v<29&&Math.abs(p.u)<=limit)
    assert.ok(p.velocity*side<0&&!p.departure)
  }
  const p=reset(),t=[]
  for(let i=0;i<13000&&p.s<LENGTH;i++){
    step(p,STEP,{steer:0})
    if(p.s>=SPAN[0]&&p.s<SPAN[1])t.push(p.time)
  }
  assert.equal(p.s,LENGTH)
  assert.ok(t.length>0&&t.at(-1)-t[0]<4.5)
  assert.equal(p.recoveries,0)
})
test('water runs downhill, wets four crossings, and stays clear of the deck',()=>{
  assert.deepEqual([...falls,...cascades].map(f=>f.form).sort(),['brook','curtain','fork','plunge','steps','wheel'])
  for(const f of [...falls,...cascades]){
    let prev=[0,0]
    for(const to of f.steps){
      assert.ok(to.every((n,i)=>n>prev[i]&&n<=1))
      prev=to
    }
    assert.deepEqual(prev,[1,1])
    const [x,y,z]=impact(f)
    assert.ok([x,y,z].every(Number.isFinite)&&y<f.y)
    if(f.group==='gorge')assert.ok(y<=GORGE_Y)
    if(f.group==='river')assert.ok(y<streamY(f.s))
  }
  for(let s=RIVER[0];s<RIVER[1];s+=.25)assert.ok(streamY(s+.25)<streamY(s))
  for(let s=SPAN[0];s<=SPAN[1];s+=.5){
    for(const lane of [-1.4,0,1.4])assert.equal(tireMoisture(s,lane).wetness,0)
  }
  for(const station of [1037,1305,2082,2254]){
    assert.ok(wetZone(station)>.9)
    assert.ok(tireMoisture(station,0).puddle>.45)
  }
})
test('gallery aperture lighting alternates between bright and shaded lanes',()=>{
  const lights=[]
  for(let s=GALLERY[0]+bay;s<GALLERY[1]-bay;s+=.25){
    for(const u of [-2,0,2])lights.push(galleryLight(line(s),u))
  }
  assert.ok(lights.every(Number.isFinite)&&Math.min(...lights)<.3&&Math.max(...lights)>1.2)
  assert.equal(galleryLight(line(GALLERY[1]+4),0),1)
})
test('opposing cabins follow the cable and cross the portrait frustum on approach',()=>{
  const r=line(1935)
  for(let s=1900;s<=terminal+39;s+=.5){
    const a=gondola(7,-1,s),b=gondola(7,1,s)
    assert.equal(a.u,-b.u)
    assert.deepEqual(b.position,spanPoint(b.u,wireHeight(b.u),3.22))
    assert.ok(Math.abs(b.swing)<.06)
    if(s===1935){
      for(const {position:[x,y,z]} of [a,b]){
        assert.ok(y>line(terminal).h+8)
        const across=(x-r.x)*r.c+(z-r.z)*r.n
        const ahead=(x-r.x)*r.n-(z-r.z)*r.c
        assert.ok(Math.abs(across)<ahead*.49)
      }
    }
  }
})
test('reflection captures require flat visible water and sufficient headroom',()=>{
  const view={eye:[0,LAKE_Y+1,0],station:1322,quality:'Auto',pressure:.12,basinVisible:true,cameraView:'tour'}
  assert.equal(mirrorPlane(view),LAKE_Y)
  for(const setting of [{pressure:.8},{quality:'Speed'},{basinVisible:false},{cameraView:'helmet'},{eye:[0,LAKE_Y,0]}])
    assert.equal(mirrorPlane({...view,...setting}),undefined)
  Object.assign(view,{station:548,eye:[0,GORGE_Y+16,0],quality:'High',whitewater:2})
  assert.equal(mirrorPlane(view),GORGE_Y)
  assert.equal(mirrorPlane({...view,station:2014}),undefined)
})
test('the reflection camera keeps the main HDR format and reuses a still view',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(76,.48,.12,23000)
  camera.position.set(0,LAKE_Y+8,0)
  camera.lookAt(0,LAKE_Y,-40)
  camera.updateMatrixWorld()
  let bound=null,captures=0
  const renderer={
    backend:{isWebGPUBackend:true},coordinateSystem:T.WebGPUCoordinateSystem,
    setRenderTarget:x=>bound=x,getRenderTarget:()=>bound,
    render(s,cam){
      assert.equal(s,scene)
      assert.ok(cam.position.y<LAKE_Y)
      assert.equal(bound.texture.colorSpace,T.ColorManagement.workingColorSpace)
      assert.equal(bound.texture.type,T.HalfFloatType)
      assert.ok(Math.max(bound.width,bound.height)<=512)
      captures++
    }
  }
  const field=new Float32Array(192)
  const snap={eye:camera.position.toArray(),station:1322,quality:'High',basinVisible:true,
    ridgeSlopes:field,silhouetteRidgeHeights:field,ridgeDistances:field}
  const mirror=createReflections(renderer,scene,camera,{},new T.Texture())
  assert.ok(mirror.update(snap,1080,2250))
  assert.equal(bound,null)
  assert.equal(mirror.update(snap,1080,2250),false)
  assert.equal(captures,1)
  assert.ok(mirror.target)
  assert.equal(mirror.update({...snap,quality:'Speed'},1080,2250),false)
  assert.equal(mirror.target,null)
})
test('all landmark buffers survive worker transfer without invalid geometry or portable overflow',()=>{
  for(const portable of [false,true])for(const [s,names] of [[480,['iron','timber']],[560,['iron','timber']],
    [1360,['iron','timber']],[1600,['iron','timber','masonry']],[1680,['masonry','timber']],
    [1920,['iron']],[2080,['iron','masonry','timber']],[2240,['arch']]]){
    const [slice,transfer]=packSection(buildSection(s,portable))
    const {geometry}=unpackSection(structuredClone(slice,{transfer}))
    for(const name of names){
      const g=geometry[name],n=g.attributes.position.count
      assert.ok(n>0&&(!portable||n<=28672))
      assert.ok(g.index.array.every(i=>i<n))
      for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
      assert.ok(g.attributes.color.array.every(x=>x>=0))
    }
  }
})
test('a failed warmup restores hidden landmarks and all culling flags',async()=>{
  const scene=new T.Scene(),group=new T.Group(),water=new T.Mesh(),beam=new T.Mesh(),other=new T.Mesh()
  water.userData.watercourse=true
  group.userData.station=1600
  other.material=beam.material
  group.add(beam,other);scene.add(group,water)
  group.visible=water.visible=beam.visible=other.visible=false
  await assert.rejects(warmLandmarks(scene,async()=>{
    assert.ok(group.visible&&water.visible&&beam.visible&&!other.visible)
    assert.ok(!water.frustumCulled&&!beam.frustumCulled)
    throw Error('test warmup')
  }),/test warmup/)
  for(const m of [group,water,beam,other])assert.ok(!m.visible&&m.frustumCulled)
})
test('geometry budget responds gradually, resets on cuts and keeps hysteresis around distant ridges',()=>{
  const budget=detailBudget(true)
  let previous=0
  for(let i=0;i<35;i++){
    const amount=budget(86000,i,1,'Auto')
    assert.ok(amount>=previous&&amount-previous<.07)
    previous=amount
  }
  assert.ok(previous>.8)
  assert.equal(budget(86000,336,1,'Auto'),0)
  assert.equal(budget(86000,337,1,'High'),0)
  const mesh=new T.Mesh()
  mesh.userData.range={start:409,end:489,full:108,far:36}
  for(const [station,expected] of [[0,36],[42,36],[69,108],[42,108]]){
    rangeDetail([mesh],station,'Auto')
    assert.equal(mesh.geometry.drawRange.count,expected)
  }
})

test('rear tyre roost tracks rim speed, clay, standing water and wheel contact',()=>{
  const p=Object.assign(reset(),{v:25,throttle:.9,s:1037,rearRate:25/.334})
  const dry=tireMoisture(1,0),wet=tireMoisture(1037,0)
  const a=roostProfile(p,dry),b=roostProfile(p,wet)
  assert.ok(b.count>a.count*2&&b.lift>a.lift&&b.spread>a.spread)
  const spin=roostProfile({...p,rearRate:29/.334},wet)
  assert.ok(spin.lift>b.lift&&spin.count>b.count)
  assert.ok(roostProfile({...p,v:5,rearRate:5/.334},wet).count<b.count*.3)
  for(const changes of [{s:560},{grounded:false},{v:0},{departure:{}},{resetTime:1}]){
    const q={...p,...changes}
    assert.equal(roostProfile(q,wet).count,0)
    assert.equal(tyreTrail(q,line(q.s),true)[2],0)
  }
})
test('visors catch spray only on fast first-person splashes and leave the centre clear',()=>{
  const simulate=(view,steady,speed)=>{
    const dust=createDust(()=>1),p=reset(),camera=new T.PerspectiveCamera(88,.48,.12,23000)
    const frame={quality:'Auto',cameraView:view,wind:[.51,.19]}
    let caught=0
    for(let i=0;i<45;i++){
      const r=line(1034+speed*i/30)
      Object.assign(p,{time:i/30,s:r.s,v:speed,heading:r.a,y:roadHeight(r,0),chase:view==='chase'})
      camera.position.set(r.x,p.y+1.53,r.z)
      camera.rotation.set(-.11,-r.a,0,'YXZ');camera.updateMatrixWorld()
      frame.time=p.time;frame.forest=r.f
      dust.update(p,camera,frame,steady)
      caught+=frame.airDebris.visor
      assert.ok(dust.count<=DUST_LIMIT)
      for(let j=0;j<dust.count*STRIDE;j+=STRIDE){
        if(dust.buffer[j+7]!==7)continue
        const position=new T.Vector3().fromArray(dust.buffer,j).project(camera)
        assert.ok(Math.abs(position.x)>.47)
      }
    }
    return caught
  }
  assert.ok(simulate('helmet',false,32)>0)
  assert.equal(simulate('helmet',true,32),0)
  assert.equal(simulate('helmet',false,7),0)
  assert.equal(simulate('chase',false,32),0)
})
