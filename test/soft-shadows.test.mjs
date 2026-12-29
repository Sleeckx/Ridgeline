import test from 'node:test'
import assert from 'node:assert/strict'
import {softSun,wideKernel,compactKernel} from '../src/soft-shadows.js'

// Evaluate the same scalar and vec2 arithmetic as the light's TSL filter,
// supplying a depth sampler with a straight, perfectly sharp edge.
class Pair{
  constructor(x,y=x){this.x=x;this.y=y}
  toVar(){return this}
  floor(){return new Pair(Math.floor(this.x),Math.floor(this.y))}
  mul(b){return new Pair(this.x*(b.x??b),this.y*(b.y??b))}
  div(b){return new Pair(this.x/(b.x??b),this.y/(b.y??b))}
  add(b){return new Pair(this.x+(b.x??b),this.y+(b.y??b))}
  sub(b){return new Pair(this.x-(b.x??b),this.y-(b.y??b))}
}
for(const [size,kernel,reads] of [[8192,wideKernel,25],[960,compactKernel,9]]){
  test('sun filter softens fine edges without changing total light at '+size,()=>{
    const dims=new Pair(size,size*.75)
    for(const axis of ['x','y']){
      let count=0
      const filter=softSun({
        uniform:v=>v,Fn:f=>f,vec2:(x,y)=>new Pair(x,y),
        texture:(map,uv)=>({compare:z=>{
          count++
          assert.equal(z,.62)
          const px=(uv[axis]-.5)*dims[axis]
          return new Pair(Math.min(1,Math.max(0,px+.5)))
        }})
      },dims,kernel)
      const sample=d=>{
        count=0
        const xy=new Pair(.5).add(new Pair(axis==='x'?d:.372,axis==='y'?d:-.19).div(dims))
        const s=filter({shadowCoord:{xy,z:.62}}).x
        assert.equal(count,reads)
        return s
      }
      const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8)
      close(sample(-7),0)
      close(sample(7),1)
      close(sample(0),.5)
      assert.ok(sample(-1)>.14)
      for(let d=-6;d<6;d+=.125){
        close(sample(d)+sample(-d),1)
        const change=sample(d+.125)-sample(d)
        assert.ok(change>=-1e-9&&change<.05)
      }
    }
  })
}
