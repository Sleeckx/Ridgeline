import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {step,reset,STEP} from '../src/physics.js'
import {makeRider} from '../src/kinematics.js'
import {line} from '../src/course.js'

test('the rider turns into corners, works both arms and absorbs a landing with fixed bone lengths',()=>{
  const rig=makeRider(()=>({setMatrixAt(){},instanceMatrix:{}}))
  const p=reset(),bike=new T.Matrix4(),fork=new T.Matrix4(),grip=new T.Vector3()
  const measures={stand:[],hip:[],lean:[],elbow:[],knee:[],head:[],twist:[]}
  const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6)
  let prev,air=false,impact=false
  for(let i=0;i<3200;i++){
    const steer=Math.max(-.71,Math.min(.71,line(p.s+p.v*.60).k*37))
    step(p,STEP,{steer,brake:i>=1400&&i<1440?1:0,jump:i===510})
    fork.makeRotationY(-p.fork)
    rig.pose(bike,fork,p,p.pitch,-p.roll)
    const {base,neck,limbs}=rig
    measures.stand.push(base.y);measures.hip.push(base.x);measures.lean.push(p.body.lean)
    measures.head.push(neck.z);measures.twist.push(p.body.twist)
    air||=!p.grounded;impact||=air&&p.body.compression>.12
    for(const a of limbs){
      close(a.shoulder.distanceTo(a.elbow),.283)
      close(a.elbow.distanceTo(a.hand),.302)
      close(a.foot.distanceTo(a.knee),.402)
      close(a.knee.distanceTo(a.hip),.411)
      close(a.hand.distanceTo(grip.set(.362*a.side,1.117,-.309).applyMatrix4(fork)),0)
      if(a.side===1){
        if(prev&&!p.resetTime)assert.ok(a.elbow.distanceTo(prev)<.055)
        prev=a.elbow.clone()
        measures.elbow.push(a.elbow.y);measures.knee.push(a.knee.z)
      }
    }
  }
  assert.ok(air&&impact)
  for(const [name,limit] of Object.entries({stand:.145,hip:.11,lean:.3,elbow:.175,knee:.1,head:.19,twist:.5})){
    assert.ok(Math.max(...measures[name])-Math.min(...measures[name])>limit,name)
  }
})
