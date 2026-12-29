import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {tracks} from '../src/tracks.js'
import {valleyWind,windPosition,windSlope,windX,windZ} from '../src/wind.js'
import {windVertex} from '../src/portable-sun.js'

// Evaluate the actual TSL expression with numeric nodes. Keep the mock
// limited to arithmetic so it cannot hide a change to the wind formula.
class Scalar extends Number{
  add(v){return new Scalar(+this+v)}
  sub(v){return new Scalar(this-v)}
  mul(v){return new Scalar(this*v)}
}
const sin=v=>new Scalar(Math.sin(v))
function vec3(x,y,z){
  return {
    x:new Scalar(x),y:new Scalar(y),z:new Scalar(z),
    add(v){return vec3(+x+v.x,+y+v.y,+z+v.z)},
    mul(v){return vec3(x*v,y*v,z*v)}
  }
}

for(const kind of ['flag','grass','bough']){
  test(kind+' vertex shader and portable wind agree across gusts',()=>{
    assert.ok(Math.abs(windX**2+windZ**2-1)<1e-12)
    assert.ok(windX>0&&Math.abs(windZ-windSlope*windX)<1e-12)
    for(const [x,y,z] of [[-12.5,91,2.1],[43.2,3.8,-1008],[-87,-267,-2173]]){
      const positions=[]
      for(const time of [0,.38,1.27,3.68,74.9]){
        const [wx,wz]=valleyWind(time)
        assert.ok(wx>0&&Math.abs(wz-windSlope*wx)<1e-12)
        const weather={time:new Scalar(time),wind:vec3(wx,wz,0)}
        for(const m of [0,1/16,.48,.875,1]){
          const v=windPosition(vec3(x,y,z),new Scalar(m),weather,kind,sin,vec3)
          const p=windVertex(x,y,z,m,kind==='flag',time,wx+.36,[],kind==='grass')
          assert.ok(Math.hypot(v.x-p[0],v.y-p[1],v.z-p[2])<1e-9,'time '+time+' bend '+m)
          if(!m)assert.deepEqual(p,[x,y,z])
          if(kind!=='flag')assert.ok(Math.abs(p[2]-z-(p[0]-x)*windSlope)<1e-9)
          if(m===1)positions.push(p)
        }
      }
      assert.ok(positions.some(([a,b,c])=>Math.hypot(a-positions[0][0],b-positions[0][1],c-positions[0][2])>.01))
    }
  })
}

const check=fileURLToPath(new URL('../scripts/check-wind.mjs',import.meta.url))
for(const {id,load} of tracks){
  if(!load)continue
  test(id+' flag pairs follow local weather on both banks',()=>{
    execFileSync(process.execPath,[check,id],{stdio:'pipe'})
  })
}
