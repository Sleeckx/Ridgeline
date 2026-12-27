import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LOOKOUT_END} from '../src/course.js'
import {SLAB} from '../src/scenery.js'
import {buildSection,packSection,unpackSection,prepareTrack,warmOpening} from '../src/track.js'
import {reset,step,STEP} from '../src/physics.js'

test('worker transfer preserves trail geometry, the waterfall shelf, and placement data',()=>{
  for(const [station,portable] of [[0,false],[1280,true]]){
    const expected=buildSection(station,portable)
    const [message,transfer]=packSection(buildSection(station,portable))
    const section=unpackSection(structuredClone(message,{transfer}))
    assert.ok(transfer.every(buffer=>buffer.byteLength===0))
    assert.equal(section.station,station)
    assert.deepEqual(section.instances,expected.instances)
    assert.deepEqual(Object.keys(section.geometry),Object.keys(expected.geometry))
    for(const [name,source] of Object.entries(expected.geometry)){
      const result=section.geometry[name]
      assert.deepEqual(result.userData,source.userData)
      assert.deepEqual(result.boundingSphere,source.boundingSphere)
      assert.deepEqual(result.index.array,source.index.array)
      for(const [key,attribute] of Object.entries(source.attributes)){
        assert.equal(result.attributes[key].itemSize,attribute.itemSize)
        assert.deepEqual(result.attributes[key].array,attribute.array)
      }
    }
  }
})

test('a stopped worker leaves a complete course ready before the first ride',async t=>{
  const original=globalThis.Worker
  t.after(()=>{
    if(original===undefined)delete globalThis.Worker
    else globalThis.Worker=original
  })
  const warn=t.mock.method(console,'warn',()=>{})
  let terminated=false,firstRoad
  globalThis.Worker=class{
    postMessage({portable}){
      const [data]=packSection(buildSection(-SLAB,portable))
      firstRoad=data.pieces.find(piece=>piece.name==='road').index
      this.onmessage({data})
      this.onerror({message:'Worker stopped'})
    }
    terminate(){terminated=true}
  }
  const sections=await prepareTrack(true,'track.js')
  assert.equal(warn.mock.callCount(),1)
  assert.equal(terminated,true)
  assert.equal(sections[0].geometry.road.index.array,firstRoad)
  const stations=[]
  for(let s=-SLAB;s<LOOKOUT_END;s+=SLAB)stations.push(s)
  assert.deepEqual(sections.map(s=>s.station),stations)
  assert.ok(sections.every(s=>s.geometry.road.userData.columns>0))
  assert.ok(sections.some(s=>s.geometry.finish))
  assert.ok(sections.some(s=>s.geometry.gate))
})

test('GPU warmup covers the first ten seconds and restores camera culling on failure',async()=>{
  const rider=reset()
  for(let i=0;i<10/STEP;i++)step(rider,STEP,{steer:0})
  const groups=[]
  for(let station=-SLAB;station<LOOKOUT_END;station+=SLAB){
    groups.push({userData:{station},visible:station<200,
      children:[{frustumCulled:true},{frustumCulled:false}]})
  }
  const initial=structuredClone(groups)
  let warmed=[]
  await assert.rejects(warmOpening(groups,214,async()=>{
    warmed=groups.filter(g=>g.visible&&g.children.every(m=>!m.frustumCulled))
      .map(g=>g.userData.station)
    throw Error('Pipeline unavailable')
  }),/Pipeline unavailable/)
  assert.deepEqual(groups,initial)
  const needed=groups.map(g=>g.userData.station).filter(s=>s<rider.s+214+.3*SLAB)
  assert.ok(needed.every(s=>warmed.includes(s)))
  assert.ok(warmed.length<groups.length/2)
})
