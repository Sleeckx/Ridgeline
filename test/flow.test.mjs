import test from 'node:test'
import assert from 'node:assert/strict'
import {solveFlow} from '../src/runtime/flow.js'

// Synthetic topography independent of every authored crossing.
const width=21,rows=57,mid=10,feed=new Float64Array(width)
feed[mid]=.035
function discharge(height){
  const bed=Float64Array.from({length:rows*width},(_,k)=>{
    const x=k%width-mid,z=Math.floor(k/width)
    return 3-.012*z+height(x,z)
  })
  const {level,flux,speed,lateral}=solveFlow(bed,width,.09,.11,feed)
  for(let j=0;j<rows;j++){
    const start=j*width,end=start+width
    let total=0
    for(let i=start;i<end;i++){
      assert.ok(level[i]>=bed[i]&&Number.isFinite(speed[i])&&flux[i]>=0)
      total+=flux[i]
    }
    assert.ok(Math.abs(total-feed[mid])<1e-10,'water lost at cross-section '+j)
  }
  return {bed,level,flux,speed,lateral}
}
test('moving an obstruction changes the flow and splits it around the rock',()=>{
  const base=discharge(()=>0)
  const {flux,lateral}=discharge((x,z)=>Math.abs(x)<=2&&z>=21&&z<=27?.6:0)
  const k=24*width+mid
  assert.ok(base.flux[k]>.001)
  assert.equal(flux[k],0)
  assert.ok(flux[k-3]>.001&&flux[k+3]>.001)
  assert.ok(lateral.some(x=>x<-.25)&&lateral.some(x=>x>.25))
  assert.ok(flux[(rows-1)*width+mid]>0)
})
test('a full obstruction pools upstream and overtops at its lowest sill',()=>{
  const {level,bed,flux}=discharge((x,z)=>z===19?x===2?.22:.51:0)
  const k=19*width+mid+2
  assert.ok(level[k-width]>bed[k]&&level[k-width]>bed[k-width]+.18)
  assert.ok(flux[k]>.034)
})
test('a descending ledge accelerates the stream',()=>{
  const {speed}=discharge((x,z)=>z>=28?-.4:0)
  assert.ok(speed[27*width+mid]>speed[25*width+mid]*1.8)
})
