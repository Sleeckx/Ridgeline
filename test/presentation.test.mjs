import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentation} from '../src/presentation.js'

test('adaptive resolution never clears a presented frame, including a redundant resize',()=>{
  let visible='menu',clears=0
  const out=presentation({setSize(w,h,css){
    clears++
    visible=null
    assert.equal(css,false)
  }})
  const draw=label=>{
    out.commit()
    visible=label
  }
  for(let i=0;i<80;i++){
    const scale=i<7?1.78-i*.16:.82
    out.request(414,896,scale)
    assert.equal(visible,i?i-1:'menu')
    draw(i)
    out.request(414,896,scale)
    assert.equal(visible,i)
  }
  assert.equal(clears,7)
})
test('size changes from phone chrome are coalesced and zero layouts ignored',()=>{
  const calls=[]
  const out=presentation({setSize:(w,h)=>calls.push([w,h])})
  out.request(390,818,1.5)
  out.request(390,830,1)
  out.request(390,850,1)
  out.request(0,0,1.5)
  assert.deepEqual(calls,[])
  assert.deepEqual([out.width,out.height],[390,850])
  out.commit()
  out.request(390,800,1)
  out.request(390,850,1)
  assert.equal(out.commit(),false)
  assert.deepEqual(calls,[[390,850]])
})
test('quality changes above the frame budget reuse the same canvas',()=>{
  for(const software of [true,false]){
    const out=presentation({software,setSize(){}})
    const ratio=out.request(486,969,2.4)
    assert.ok(out.width*out.height<=(software?660000:1230000))
    assert.ok(Math.abs(out.width/out.height-486/969)<.002)
    assert.ok(out.commit())
    assert.equal(out.request(486,969,1.95),ratio)
    assert.equal(out.commit(),false)
  }
})
