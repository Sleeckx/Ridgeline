import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hdrAvailable,configureDisplay,exposureMeter} from '../src/display.js'
import {line,LENGTH,openRidge} from '../src/course.js'
import {skyBlend} from '../src/atmosphere.js'

test('the entire descent interpolates sky radiance without a step at altitude boundaries',()=>{
  assert.equal(skyBlend(1.37),0)
  assert.equal(skyBlend(2.15),1)
  let last=skyBlend(1.92+line(0).h*.001)
  for(let m=1;m<=LENGTH;m++){
    const weight=skyBlend(1.92+line(m).h*.001)
    assert.ok(weight>0&&weight<1)
    assert.ok(Math.abs(last-weight)<.004)
    last=weight
  }
})

test('only claim HDR on a verified Chrome floating point extended presentation',()=>{
  assert.equal(hdrAvailable(false,{}),false)
  const screen={matchMedia:q=>({matches:q==='(dynamic-range: high)'})}
  assert.equal(hdrAvailable(false,screen),true)
  assert.equal(hdrAvailable(true,screen),false)
  for(const [format,mode,expected] of [['rgba16float','extended',true],['bgra8unorm','extended',false],['rgba16float','standard',false]]){
    const backend={isWebGPUBackend:true,context:{getConfiguration:()=>({format,toneMapping:{mode}})}}
    const renderer={backend,library:{addToneMapping(){}}}
    configureDisplay(renderer,true)
    assert.equal(renderer.hdr,expected)
  }
})
test('the eye adapts smoothly to canopy shade and resets at the start',()=>{
  const meter=exposureMeter(s=>s>250&&s<480?0:1)
  let e=meter(0,0,0)
  for(let i=1;i<=360;i++){
    const x=meter(2*i,i/60,1)
    assert.ok(Math.abs(x-e)<.029)
    if(i===210)assert.ok(x>1.31)
    e=x
  }
  assert.equal(meter(0,7,0),1.018)
})
test('woodland covers at least three quarters of the ride with two open launch zones',()=>{
  let count=0
  for(let i=0;i<LENGTH;i++)if(line(i).f>.65)count++
  assert.ok(count>=LENGTH*.75)
  for(let s of [33,86,138,662,685])assert.ok(openRidge(line(s)))
  for(let s of [245,484,861,1070,1325,1840,2120])assert.ok(!openRidge(line(s)))
})
