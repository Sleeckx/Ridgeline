import test from 'node:test'
import assert from 'node:assert/strict'
import {drainage} from '../src/drainage.js'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
globalThis.location={search:'?track=blacktide'}
const {tracks}=await import('../src/tracks.js')

const check=fileURLToPath(new URL('../scripts/check-puddles.mjs',import.meta.url))
for(const {id} of tracks){
  test(id+' has no duplicated puddles',()=>{
    execFileSync(process.execPath,[check,id],{stdio:'pipe'})
  })
}

const basin={length:4,step:1,columns:5,line:s=>({s,w:1}),
  height:({s},t)=>s===2&&t===0?0:.05}

test('a course with no source, a rain shadow and well-drained grades retain no standing water',()=>{
  const rain=()=>.023
  for(const options of [
    {},{water:()=>0},
    {water:rain,height:({s},t)=>.1*s-.03*t*t},
    {water:rain,height:({s},t)=>t*.1+Math.sin(s)*.02},
    {water:rain,height:()=>0}
  ]){
    const map=drainage({...basin,...options})
    assert.equal(map.depth.some(Boolean),false)
    assert.equal(map.sample(2,0),0)
  }
})

test('the lower of available water and the spill elevation limits the fill',()=>{
  for(const [input,expected] of [[.003,.003],[.15,.05]]){
    const map=drainage({...basin,water:()=>input})
    assert.ok(Math.abs(map.depth[12]-expected)<.000001)
    for(const t of [-1.1,-1,1,1.1])assert.equal(map.sample(2,t),0)
    for(const s of [-1,0,4,7])assert.equal(map.sample(s,0),0)
    assert.equal(map.sample(2,0),map.data[4*12]/255)
    assert.equal(map.sample(2.5,.25),map.sample(2,0)/4)
  }
  // An outlet at the opposite corner of a road triangle drains it.
  const notch=drainage({...basin,water:()=>.1,height:(r,t)=>
    r.s===1&&t===-.5?.009:r.s===0?0:basin.height(r,t)})
  assert.ok(Math.abs(notch.depth[12]-.009)<.000001)
})

test('connected low spots share a level and conserve volume on a road that changes width',()=>{
  const map=drainage({...basin,line:s=>({s,w:s===2?2:1}),
    height:({s},t)=>t===0&&s===1?.01:basin.height({s},t),
    water:({s})=>s===1?.022:.014})
  const higher=map.depth[7],lower=map.depth[12]
  assert.ok(Math.abs(higher+.01-lower)<.000001)
  assert.ok(Math.abs(higher+2*lower-(.022+2*.014))<.000005)
})

test('Blacktide water follows the ride surface and stays out of the closed gallery',async()=>{
  const {line,roadHeight}=await import('../src/course.js')
  const {standingWater,moisture,survey}=await import('../src/blacktide/survey.js')
  const {depth,rows,step,columns,data}=standingWater()
  let adjacent=0
  for(let j=0;j<rows;j++){
    const row=line(j*step)
    for(let i=0;i<columns;i++){
      const k=j*columns+i,t=2*i/(columns-1)-1
      if(survey.cover(row.s)===1)assert.equal(depth[k],0)
      if(!depth[k])continue
      assert.ok(Math.abs(moisture(row.s,t).puddle-data[4*k]/255)<1e-10)
      if(!depth[k-1])continue
      const surface=roadHeight(row,t*row.w)+depth[k]
      const other=roadHeight(row,(t-2/(columns-1))*row.w)+depth[k-1]
      assert.ok(Math.abs(surface-other)<1e-6,'cross-slope water at '+row.s)
      adjacent++
    }
  }
  assert.ok(adjacent>0)
})
