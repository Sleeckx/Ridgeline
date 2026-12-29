import test from 'node:test'
import assert from 'node:assert/strict'
import {raceFilm} from '../src/race-film.js'
import {dronePath} from '../src/drone-path.js'
import {line} from '../src/course.js'
import {reset,step,STEP,beginCoast,coastStep} from '../src/physics.js'

const close=(a,b,tolerance=.0003)=>assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b)

test('a complete recorded run replays the original riding line, airborne poses, drone and rollout',()=>{
  const p=reset(),recording=raceFilm()
  const moments=[]
  let done=false
  for(let i=0;i<20000&&!done;i++){
    if(p.coast)done=coastStep(p,STEP)
    else if(step(p,STEP,{throttle:1,brake:0,steer:i>258&&i<293?.52:0,jump:i===319||i===911}))beginCoast(p)
    p.filmTime=i*STEP+2.55
    const lens=dronePath(p)
    recording.record(p,STEP)
    if(lens&&(i%73===0||done||p.jump>1&&i%5===0)){
      moments.push({t:recording.duration,p:structuredClone(p),lens})
    }
  }
  assert.ok(done&&moments.some(x=>x.p.flight))
  assert.ok(recording.duration>p.time)
  for(const {t,p,lens} of moments){
    const sample=recording.read(t)
    for(const k of ['s','u','y','treadSoil','rpm','roll','jump','filmTime'])close(sample[k],p[k],.04)
    close(sample.body.lean,p.body.lean)
    close(sample.body.forkTravel,p.body.forkTravel)
    if(p.flight)close(sample.flight.x,p.flight.x,.004)
    for(let i=0;i<3;i++)close(lens.eye[i],sample.replay.eye[i],.004)
    assert.ok(!sample.drone)
    assert.ok(sample.chase)
  }
  assert.equal(recording.opacity(0),0)
  assert.equal(recording.opacity(recording.duration),0)
})
test('drone footage stays at race speed over jumps, landmarks and the finish',()=>{
  for(const s of [210,582,1293,1874,2217,2398]){
    const p=reset(),film=raceFilm()
    p.v=30
    p.jump=s===210?1.5:0
    for(let i=0;i<=120;i++){
      p.s=s+(i-60)*STEP*p.v
      p.y=line(p.s).h+p.jump
      p.filmTime=10+i*STEP
      film.record(p,STEP)
    }
    close(film.duration,1)
    for(const t of [.125,.49,.5,.75,1]){
      const shot=film.read(t)
      close(shot.filmTime,10+t)
      close(shot.s,s+(t-.5)*p.v)
    }
  }
})
test('interpolates through angular wrap, trims parked time and cuts across recoveries',()=>{
  const p=reset(),film=raceFilm()
  assert.equal(film.read(0),null)
  p.spin=6.2
  film.record(p,STEP)
  p.spin=.1
  film.record(p,STEP)
  close(Math.cos(film.read(film.duration*.5).spin),1,.001)
  for(let i=0;i<1000;i++)film.record(p,STEP)
  assert.ok(film.duration<.62)
  const cut=film.duration
  p.v=12;p.resetTime=.42;film.record(p,STEP)
  p.resetTime=0;p.s=41;film.record(p,STEP)
  assert.ok(film.read(cut+.0005).s===0)
  assert.equal(film.opacity(cut),0)
  assert.equal(film.read(film.duration+.2).s,41)
})
