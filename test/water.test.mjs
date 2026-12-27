import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catchments,drainage,rutAt,waterNear} from '../src/water.js'
import {line,LENGTH,GALLERY,underRoof} from '../src/course.js'
import {tireMoisture} from '../src/dust.js'
import {contacts} from '../src/audio.js'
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
test('the gallery and its portal drains stay dry in both ruts, under both wheels and in the mix',()=>{
  assert.ok(catchments.every(c=>!underRoof(c.s)))
  const p={time:1,grounded:true,v:36,s:6.8,u:line(6.8).w*.44}
  const listen=contacts(()=>{})
  assert.ok(listen(p)>0)
  for(let s=GALLERY[0];s<=GALLERY[1];s+=.125){
    assert.deepEqual(drainage(line(s)).slice(0,2),[0,0])
    for(let i=-6;i<=6;i++){
      p.s=s;p.u=i*line(s).w*.11;p.time+=1/120
      for(const ds of [-.72,.72]){
        const wet=tireMoisture(s+ds,p.u)
        assert.equal(wet.puddle+wet.damp+wet.clay+wet.wetness,0)
      }
      assert.equal(listen(p),0)
    }
    if(s<GALLERY[1]-26&&Number.isInteger(s)){
      const {averageTrailWetness,puddleAmount}=waterNear(s)
      assert.equal(averageTrailWetness+puddleAmount,0)
    }
  }
})
test('water dielectric and physical roughness ranges',()=>{
  assert.ok(Math.abs(((WATER_IOR-1)/(WATER_IOR+1))**2-WATER_F0)<1e-10)
  for(const [x,water,lo,hi] of [[0,1,.85,.95],[.44,.32,.45,.65],[.44,.64,.12,.25],[.44,1,.02,.06]]){
    const value=rutAt(x,water,.5,0).roughness
    assert.ok(value>=lo&&value<=hi,String(value))
  }
})
