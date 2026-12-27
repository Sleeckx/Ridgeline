import {test} from 'node:test'
import assert from 'node:assert/strict'
import {conifer} from '../src/conifers.js'
import {canopyDetail} from '../src/stands.js'
import {setDress,SLAB} from '../src/scenery.js'
import {LENGTH} from '../src/course.js'

function retained(mesh,through){
  const attributes=Object.values(mesh.attributes)
  const tier=mesh.attributes.branchTier.array
  const out=[],tri=mesh.index.array
  for(let i=0;i<tri.length;i+=3){
    const t=tier[tri[i]]
    assert.equal(t,tier[tri[i+1]])
    assert.equal(t,tier[tri[i+2]])
    if(t>through)continue
    for(const k of tri.subarray(i,i+3))for(const a of attributes){
      const offset=k*a.itemSize
      out.push(...a.array.subarray(offset,offset+a.itemSize))
    }
  }
  return out
}
test('all lower-detail pine triangles, normals, textures and wind weights survive detail changes',()=>{
  for(let variant=0;variant<4;variant++){
    const [high,mid,far]=[0,1,2].map(n=>conifer(variant,n))
    for(const kind of ['bark','bough']){
      assert.deepEqual(retained(high[kind],0),retained(far[kind],0))
      assert.deepEqual(retained(high[kind],1),retained(mid[kind],1))
      assert.ok(high[kind].index.count>mid[kind].index.count)
      assert.ok(mid[kind].index.count>far[kind].index.count)
    }
  }
})
test('new layers start at zero width and fade in continuously through approach and departure',()=>{
  for(const visibility of [0,.15,.5,.9,1]){
    let prev=canopyDetail(0,visibility)
    for(let i=1;i<=4000;i++){
      const now=canopyDetail(i/10000,visibility)
      assert.ok(now.density>=prev.density&&now.density<=3)
      assert.ok(now.density-prev.density<.002)
      if(now.lod!==prev.lod){
        const edge=2-now.lod
        assert.ok(prev.density<=edge&&now.density<edge+.002)
      }
      prev=now
    }
  }
})
test('Pine Hollow contains dense groves on both sides with an open riding corridor',()=>{
  let forest=0,all=0
  for(let s=0;s<LENGTH;s+=SLAB){
    const {trees,distant}=setDress(s)
    all+=trees.length+distant.length
    if(s>=1680&&s<2240){
      forest+=trees.length
      for(const side of [-1,1])assert.ok(trees.filter(t=>side*t.u>0).length>70)
    }
    for(const t of trees)assert.ok(Math.abs(t.u)-t.r.w>1.3)
  }
  assert.ok(all>9000&&forest>1350)
})
