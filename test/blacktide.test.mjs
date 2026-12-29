import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'

// Simulate the same immutable URL used by the page and its render worker.
globalThis.location={search:'?track=blacktide'}
const {tracks,track,route,resolveTrack}=await import('../src/tracks.js')
const {line,GATES,LENGTH,roadHeight,verge,onSpan,underRoof,placeName}=await import('../src/course.js')
const {step,reset,STEP,beginCoast,coastStep,practiceAt}=await import('../src/physics.js')
const {raceFilm}=await import('../src/race-film.js')
const {tourPose,vistas}=await import('../src/tour.js')

test('each course has a stable deep link, thumbnail and unique record key',async()=>{
  assert.equal(track.id,'blacktide')
  assert.equal(resolveTrack('').id,'eagle')
  assert.equal(resolveTrack('?track=unknown').id,'eagle')
  assert.equal(new Set(tracks.map(c=>c.id)).size,tracks.length)
  for(const c of tracks){
    assert.equal(resolveTrack('?update=123&track='+c.id),c)
    assert.ok(existsSync(new URL('../dist/assets/course-'+c.id+'.webp',import.meta.url)))
    if(c.survey)assert.equal(typeof (await c.load()).assemble,'function')
  }
})

test('coastal course has continuous shoulders, wet surfaces, a cave and a straight crossing',()=>{
  assert.equal(LENGTH,2400)
  assert.ok(underRoof(1410)&&!underRoof(1700))
  assert.ok(onSpan(1700)&&!onSpan(580))
  assert.equal(placeName(965),'The Breach')
  assert.equal(placeName(2400),'The Lighthouse')
  assert.ok(route.moisture(1710,0).grip<route.moisture(40,0).grip)
  for(let s=0;s<=LENGTH+120;s++){
    const r=line(s)
    assert.ok(r.w>3&&r.w<7&&Number.isFinite(r.a+r.x+r.z+r.h+r.bank))
    if(onSpan(s))assert.ok(Math.abs(r.a)<.001&&r.h>0)
    for(const side of [-1,1]){
      const edge=roadHeight(r,side*r.w)
      assert.ok(Math.abs(verge(r,side*(r.w+.00001))-edge)<.001)
    }
  }
})

test('all eight moving vistas have a finite flyby and a playable practice start',()=>{
  assert.equal(vistas.length,8)
  for(const [index,shot] of vistas.entries()){
    const p=practiceAt(shot.entry)
    assert.equal(p.s,shot.entry)
    assert.equal(p.y,roadHeight(line(p.s),0))
    let previous
    for(let i=0;i<=100;i++){
      const {tour,heading,pitch}=tourPose(index,i/100,shot.duration*i/100)
      assert.ok([...tour.eye,heading,pitch,tour.fov].every(Number.isFinite))
      if(previous)assert.ok(Math.hypot(...previous.map((v,k)=>v-tour.eye[k]))<2)
      previous=tour.eye
    }
  }
})

test('assisted run clears the hull, keeps the full single take through all three gates and rolls to a stop',()=>{
  const p=reset(),film=raceFilm(),input={steer:0,throttle:1,assist:.55,jump:false}
  let jumped=false,stopped=false
  film.record(p,0)
  for(let i=0;i<120*120;i++){
    const finish=step(p,STEP,input)
    film.record(p,STEP)
    if(p.s>965&&p.s<990&&p.jump>4)jumped=true
    if(finish)break
  }
  assert.equal(p.s,LENGTH)
  assert.equal(p.recoveries,0)
  assert.equal(p.splits.length,2)
  assert.ok(p.splits[0]>0&&p.splits[0]<p.splits[1]&&p.splits[1]<p.time)
  assert.ok(jumped&&p.bestAir>1.8)
  assert.ok(Math.abs(film.duration-p.time)<STEP)
  beginCoast(p)
  for(let i=0;i<1200&&!stopped;i++){
    stopped=coastStep(p,STEP)
    film.record(p,STEP)
  }
  assert.ok(stopped)
  const gates=GATES.slice(1).map(s=>line(s))
  let previous
  const shot={}
  for(let i=0;i<film.length;i++){
    const t=i*STEP
    const eye=film.read(t,shot).replay.eye
    assert.ok(eye.every(Number.isFinite))
    if(t>.4&&t<film.duration-.64)assert.equal(film.opacity(t),1)
    if(previous)assert.ok(Math.hypot(...previous.map((v,k)=>v-eye[k]))<.75)
    const gate=gates[0]
    if(gate&&eye[2]<gate.z){
      assert.ok(Math.abs(eye[0]-gate.x)<2.8)
      assert.ok(eye[1]-gate.h>1&&eye[1]-gate.h<3.3)
      gates.shift()
    }
    previous=eye.slice()
  }
  assert.equal(gates.length,0)
})
