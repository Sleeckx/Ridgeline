import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../src/runtime/model-lib.js'
import {surfSpray} from '../src/runtime/surf-spray.js'

const waves=[[.35,0,.9,Math.PI/2]],level=11
function wall(face={},clearance=Infinity){
  const scene=new Group(),camera={position:{x:-7,y:16,z:0}}
  const field={level,contacts:[{x:0,z:0,nx:-1,nz:0,...face}],
    sample:(x,z)=>({distance:Math.min(clearance,Math.hypot(x,z))})}
  const tick=surfSpray({scene},waves,field)
  return time=>{
    tick(time,{},camera,'Ultra')
    const mesh=scene.children[0]
    return Array.from({length:mesh.count},(_,i)=>mesh.instanceMatrix.array.slice(16*i+12,16*i+15))
  }
}

test('only an exposed steep face intercepting an incoming crest throws spray',()=>{
  const front=wall()
  const burst=front(.18)
  assert.ok(burst.length>0)
  for(const [x,y] of burst)assert.ok(x<0&&y>level)
  assert.equal(front(1.7).length,0,'trough')
  assert.equal(wall({nx:1})(.18).length,0,'lee')
  assert.equal(wall({nx:0,nz:1})(.18).length,0,'parallel')
  assert.equal(wall({slope:4})(.18).length,0,'flat beach')
  assert.equal(wall({},.3)(.18).length,0,'buried contact')
  assert.deepEqual(front(.18),burst,'replay seek')
})

test('spray follows a ballistic arc in world space at the surveyed water level',()=>{
  const front=wall(),dt=.015
  const a=front(.10),b=front(.10+dt),c=front(.10+2*dt)
  assert.ok(a.length&&a.length===b.length&&b.length===c.length)
  for(let i=0;i<a.length;i++){
    const acceleration=(a[i][1]-2*b[i][1]+c[i][1])/(dt*dt)
    assert.ok(Math.abs(acceleration+9.81)<.02)
    assert.ok(c[i][0]<a[i][0])
  }
})
