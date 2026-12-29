import {test} from 'node:test'
import assert from 'node:assert/strict'
import {summarizeFrames} from '../src/frame-summary.js'

const columns=Object.freeze(['segment','phase','intervalMs','camera','id','elapsedMs',
  'section','stationM','speedKmh','cpuMs','drawMs','workerMs','drawCalls','triangles',
  'props','quality','renderWidth','renderHeight','extraMs'])
function frame(id,intervalMs,overrides={}){
  const values={
    phase:'race',segment:1,id,intervalMs,camera:'helmet',elapsedMs:id*30,stationM:1320+id,
    section:1,speedKmh:86,cpuMs:3,drawMs:6,workerMs:7,drawCalls:43,triangles:286000,
    props:118,quality:'Ultra',renderWidth:1920,renderHeight:1080,extraMs:0,...overrides
  }
  return Object.freeze(columns.map(key=>values[key]))
}

test('phase timing uses completed intervals and strict thresholds, independent of pauses',()=>{
  const rows=Object.freeze([
    frame(0,null),frame(1,0),frame(2,16.67),frame(3,33.33),frame(4,50),
    frame(5,null,{segment:2,elapsedMs:30000}),frame(6,100,{segment:2,elapsedMs:30100}),
    frame(7,100.1,{segment:2,elapsedMs:30200.1}),frame(8,15,{phase:'coast',segment:3})
  ])
  const {race,coast}=summarizeFrames(columns,rows)
  assert.equal(race.samples,6)
  assert.equal(race.durationMs,300.1)
  assert.equal(race.averageFps,19.993)
  assert.equal(race.p50Ms,41.665)
  assert.equal(race.p95Ms,100.075)
  assert.equal(race.p99Ms,100.095)
  assert.equal(race.maxMs,100.1)
  assert.deepEqual(race.overMs,{'16.67':4,'25':4,'33.33':3,'50':2,'100':1})
  assert.equal(coast.samples,1)
  assert.equal(coast.p50Ms,15)
  assert.equal(coast.p99Ms,15)
  assert.equal(coast.worstFrames[0].previous,null)
})

test('slow frames retain both sets of diagnostics and never borrow a predecessor across a segment',()=>{
  const {race}=summarizeFrames(columns,[
    frame(5,null,{drawMs:0}),frame(6,80,{cpuMs:8,drawMs:22,workerMs:23}),
    frame(7,null,{drawMs:null,workerMs:null}),frame(8,120,{camera:'chase',props:691}),
    frame(9,110,{segment:2}),frame(10,95,{segment:2,phase:'replay'}),
    frame(11,70,{segment:2})
  ])
  assert.equal(race.samples,4)
  const [worst,next,third,last]=race.worstFrames
  assert.equal(worst.id,8)
  assert.equal(worst.camera,'chase')
  assert.equal(worst.props,691)
  assert.equal(worst.landmark,'Mirror Lake')
  assert.equal(worst.previous.id,6)
  assert.equal(worst.previous.intervalMs,80)
  assert.equal(worst.previous.cpuMs,8)
  assert.equal(worst.previous.drawMs,22)
  assert.equal(worst.previous.workerMs,23)
  assert.equal(worst.previous.extraMs,0)
  assert.equal(worst.previous.triangles,286000)
  assert.equal(next.previous,null)
  assert.equal(third.previous.id,5)
  assert.equal(third.previous.drawMs,0)
  assert.equal(last.previous,null)
})

test('distance buckets are sorted, half-open, and keep landmarks on either side of a boundary',()=>{
  const {race}=summarizeFrames(columns,[
    frame(1,22,{stationM:1350}),frame(2,18,{stationM:1349.999}),frame(3,62,{stationM:1300}),
    frame(4,null,{stationM:100}),frame(5,16,{stationM:0,section:0})
  ])
  assert.deepEqual(race.by50m.map(b=>[b.fromM,b.toM,b.samples]),[[0,50,1],[1300,1350,2],[1350,1400,1]])
  const middle=race.by50m[1]
  assert.deepEqual(middle.landmarks,['Mirror Lake','Glacier Falls'])
  assert.equal(middle.averageFps,25)
  assert.equal(middle.overMs['50'],1)
})

test('the twelve slowest intervals are stable on ties and ordered by cost',()=>{
  const rows=Array.from({length:34},(_,i)=>frame(i,Math.floor(i/2)))
  const {race}=summarizeFrames(columns,rows)
  assert.equal(race.worstFrames.length,12)
  assert.deepEqual(race.worstFrames.map(f=>f.id),[32,33,30,31,28,29,26,27,24,25,22,23])
})

test('empty logs, missing intervals and zero duration stay JSON-safe',()=>{
  const empty=summarizeFrames(columns,[])
  assert.deepEqual(Object.keys(empty),['count','race','coast','replay'])
  assert.equal(empty.race.samples,0)
  assert.equal(empty.race.p50Ms,null)
  assert.equal(empty.race.maxMs,null)
  const summary=summarizeFrames(columns,[
    frame(1,null),frame(2,undefined),frame(3,NaN),frame(4,0,{phase:'count'})
  ])
  assert.deepEqual(summary.race,empty.race)
  assert.equal(summary.count.samples,1)
  assert.equal(summary.count.averageFps,null)
  assert.equal(summary.count.maxMs,0)
  assert.deepEqual(JSON.parse(JSON.stringify(summary)),summary)
})
