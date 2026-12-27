import test from 'node:test'
import assert from 'node:assert/strict'
import {CLOUD_GRID,CLOUD_LAYERS,CLOUD_PERIOD,CLOUD_BASE,CLOUD_DEPTH,cloudVolume} from '../src/cumulus.js'
import {SUN} from '../src/alps.js'

test('the 3D cumulus field has lit and shadowed water, clear caps and periodic empty space bounds',()=>{
  const data=cloudVolume(),n=CLOUD_GRID,m=CLOUD_LAYERS,size=n*n
  assert.equal(CLOUD_PERIOD/n,48)
  assert.equal(CLOUD_DEPTH/m,56)
  assert.equal(CLOUD_BASE,1450)
  assert.equal(data.length,4*size*m)
  let core=0,light=0,dark=0,open=0,shadow=0,separation=0
  for(let k=0;k<m;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=4*(k*size+j*n+i)
    const water=data[a],sun=data[a+1],air=data[a+3]
    if(k===0||k===m-1)assert.equal(water,0)
    if(k===0){open+=sun>224;shadow+=sun<77}
    if(water>0)assert.equal(air,0)
    if(water>64){core++;light+=sun>177;dark+=sun<49}
    const x=i===n-1?a-4*(n-1):a+4
    const z=j===n-1?a-4*(size-n):a+4*n
    separation=Math.max(separation,Math.abs(air-data[x+3]),Math.abs(air-data[z+3]))
    if(k)separation=Math.max(separation,Math.abs(air-data[a-4*size+3]))
  }
  assert.ok(core>45000&&light>2000&&dark>5000)
  assert.ok(open>9000&&shadow>7000)
  assert.ok(separation<=8,'cloud step bounds must be continuous at the horizontal seams')
})
test('changing light direction moves the projected shadows without changing cloud density',()=>{
  const a=cloudVolume(),b=cloudVolume([-SUN[0],SUN[1],-SUN[2]])
  let changed=0
  for(let i=0;i<a.length;i+=4){
    if(a[i]!==b[i]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])assert.fail('lighting changed the atmosphere')
    if(i<4*CLOUD_GRID*CLOUD_GRID&&Math.abs(a[i+1]-b[i+1])>70)changed++
  }
  assert.ok(changed>12000)
})
