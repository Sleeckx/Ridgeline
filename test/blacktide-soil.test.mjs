import test from 'node:test'
import assert from 'node:assert/strict'
import {moisture} from '../src/blacktide/survey.js'

test('soft earth occurs outside the standing pools, including on the starting hill',()=>{
  for(const [a,b] of [[0,100],[100,690],[740,1160],[1240,1520],[1950,2400]]){
    const values=[]
    for(let s=a;s<=b;s++)for(const t of [-.44,0,.44]){
      const sample=moisture(s,t)
      if(!sample.puddle)values.push(sample.clay)
      assert.ok(sample.wetness>=0&&sample.wetness<=1&&sample.clay>=0&&sample.clay<=1)
      assert.deepEqual(moisture(s,t),sample)
    }
    values.sort((x,y)=>x-y)
    assert.ok(values.length>b-a)
    assert.ok(values[values.length>>1]>.33,'not enough damp soil near '+a+' m')
    assert.ok(values.at(-1)-values[0]>.4,'lost patch variation near '+a+' m')
  }
})

test('mud thins at the verge and disappears on wet or dry concrete',()=>{
  for(let s=0;s<2400;s+=7)for(const t of [-1,1])assert.equal(moisture(s,t).clay,0)
  let standing=false,drained=false
  for(let s=1580;s<=1880;s+=.5)for(const t of [-.44,0,.44]){
    const {clay,puddle}=moisture(s,t)
    assert.equal(clay,0)
    if(puddle>.9)standing=true
    if(!puddle)drained=true
  }
  assert.ok(standing&&drained)
})

test('the soil relief and wet finish use separate surfaces on the causeway',async()=>{
  const {MeshStandardNodeMaterial}=await import('../src/runtime/shader-lib.js')
  const {DataTexture}=await import('../src/runtime/model-lib.js')
  const {wetRoad}=await import('../src/blacktide/water.js')
  const tread=new DataTexture(new Uint8Array([133,133,133,255]),1,1)
  for(const hardEdge of [false,true]){
    const mat=new MeshStandardNodeMaterial()
    const mesh={name:'race-surface',userData:{hardEdge},material:{userData:{tread}}}
    assert.equal(typeof wetRoad(mat,mesh,{}),'function')
    assert.equal(Boolean(mat.normalNode),!hardEdge)
    assert.equal(Boolean(mat.roughnessNode),!hardEdge)
    assert.equal(Boolean(mat.colorNode),!hardEdge)
  }
})
