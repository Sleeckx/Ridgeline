import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three/webgpu'
import {granite,stoneDetail} from '../src/granite.js'
import {terrainTiles,PATCH_WORDS} from '../src/terrain-tiles.js'

function area(shape,field){
  const pos=shape.attributes[field],ix=shape.index.array
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  let sum=0
  for(let i=0;i<ix.length;i+=3){
    a.fromBufferAttribute(pos,ix[i])
    b.fromBufferAttribute(pos,ix[i+1]).sub(a)
    c.fromBufferAttribute(pos,ix[i+2]).sub(a)
    sum+=b.cross(c).length()*.5
  }
  return sum
}
test('boulder detail starts on the same triangles across both switch distances',()=>{
  for(let v=0;v<4;v++)for(const lod of [0,1]){
    const fine=granite(v,lod).rock,base=granite(v,lod+1).rock
    assert.ok(Math.abs(area(fine,'parentRock')-area(base,'position'))<.00001)
    for(const k of ['parentRock','parentNormal'])assert.ok(fine.attributes[k].array.every(Number.isFinite))
  }
  let last=1
  for(let i=0;i<3600;i++){
    const {lod,density}=stoneDetail(i/10000,18,1)
    const p=2-lod+density
    assert.ok(p>=1)
    assert.ok(p>=last&&p-last<.04)
    last=p
  }
  assert.equal(last,3)
})
test('distant stone silhouettes stay full size beyond the former 115 m cutoff',()=>{
  for(let i=0;i<4;i++){
    const mesh=granite(i,2).rock
    assert.equal(area(mesh,'position'),area(mesh,'parentRock'))
  }
  for(let d=90;d<610;d++)assert.deepEqual(stoneDetail(3/d,d,3),{lod:2,density:1})
})
test('portable terrain batches preserve all original triangles and attributes',()=>{
  const cols=24,rows=33,data=Float32Array.from({length:cols*rows*10},(_,i)=>i),ids=[]
  for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
    const k=j*cols+i
    ids.push(k,k+1,k+cols,k+cols,k+1,k+cols+1)
  }
  const memory={buffer:new ArrayBuffer(300000)}
  let address=0
  const {ptr,idx,info,count}=terrainTiles(data,ids,cols,n=>{address+=n;return address-n},memory)
  const copy=new Float32Array(memory.buffer,ptr,(idx-ptr)/4)
  const order=new Uint32Array(memory.buffer,idx,ids.length),tiles=new Uint32Array(memory.buffer,info,count*PATCH_WORDS)
  const bounds=new Float32Array(memory.buffer,info,count*PATCH_WORDS)
  const actual=[],expected=[]
  for(let k=0;k<ids.length;k+=3)expected.push(ids.slice(k,k+3).join())
  for(let i=0;i<count*PATCH_WORDS;i+=PATCH_WORDS){
    const [start,n,first,len]=tiles.slice(i,i+4)
    for(let k=first;k<first+len;k+=3){
      const triple=order.slice(k,k+3)
      assert.ok(triple.every(a=>a<n))
      actual.push(triple.map(a=>copy[(start+a)*10]/10).join())
    }
    for(let a=start*10;a<(start+n)*10;a+=10)for(let k=1;k<10;k++)assert.equal(copy[a+k],copy[a]+k)
    for(let a=start*10;a<(start+n)*10;a+=10)for(let j=0;j<3;j++)
      assert.ok(Math.abs(copy[a+j]-bounds[i+4+j])<=bounds[i+7+j])
  }
  assert.deepEqual(actual.sort(),expected.sort())
})
