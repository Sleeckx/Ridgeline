import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drainage,rutAt} from '../src/water.js'
import {line,LENGTH} from '../src/course.js'
import {WATER_F0,WATER_IOR} from '../src/climate.js'
test('drainage creates bounded pockets with dry breaks and an intact crown',()=>{
  let now=0,longest=0,total=0
  for(let i=0;i<20*LENGTH;i++){
    const s=i/20,water=drainage(line(s))
    const covered=[-1,1].filter((side,j)=>rutAt(side*.44,water[j],.5,s).puddle>.24)
    assert.ok(covered.length<2)
    assert.equal(rutAt(0,water[0],.5,s).damp,0)
    if(covered.length){now+=.05;total+=.05}else now=0
    longest=Math.max(now,longest)
  }
  assert.ok(longest<4)
  assert.ok(total>60&&total<.15*LENGTH)
})
test('water dielectric and physical roughness ranges',()=>{
  assert.ok(Math.abs(((WATER_IOR-1)/(WATER_IOR+1))**2-WATER_F0)<1e-10)
  for(const [x,water,lo,hi] of [[0,1,.85,.95],[.44,.32,.45,.65],[.44,.64,.12,.25],[.44,1,.02,.06]]){
    const value=rutAt(x,water,.5,0).roughness
    assert.ok(value>=lo&&value<=hi,String(value))
  }
})
