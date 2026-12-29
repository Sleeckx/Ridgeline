import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {windVertex} from '../src/portable-sun.js'

// Draw a patch at 80 pixels/metre. Compare actual rasterized eye depths
// with the same patch posed by the portable shadow pass, without relying
// on the compiler's internal vertex scratch layout.
async function raster(path){
  const wasm=readFileSync(new URL(path,import.meta.url))
  const {instance:{exports:r}}=await WebAssembly.instantiate(wasm)
  const size=128,eye=4
  r.memory.grow(3)
  const memory=r.memory.buffer,pixels=Number(r.__heap_base.value)
  const depth=pixels+size*size*4,verts=depth+size*size*4,index=verts+4*40
  const vertices=new Float32Array(memory,verts,40)
  const env=new Float32Array(memory,r.environment(),625)
  env[7]=1;env[19]=eye;env[22]=810;env[27]=1
  new Float32Array(memory,r.camera(),16).set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,-eye,1])
  new Uint32Array(memory,index,6).set([0,1,2,0,2,3])
  for(const type of [3,6,7])r.tex(type,0,1,1,0,0,0,type)
  return (type,time,wind,shadow=false,mirror=false)=>{
    env[20]=time;env[25]=wind
    r.begin(size,size,pixels,depth,eye*80)
    for(const [i,[u,v]] of [[0,0],[1,0],[1,1],[0,1]].entries()){
      const xyz=[.94*u-.47,.86*v-.43,0]
      const bend=type===7?u:v*(1-.46*u)
      if(shadow)windVertex(...xyz,bend,type===7,time,wind+.36,xyz,type===3)
      vertices.set([...xyz,mirror?1-u:u,v,1,1,1,shadow?0:bend,0],10*i)
    }
    r.batch(verts,4,index,6,type)
    return new Float32Array(memory,depth,size*size).slice()
  }
}

for(const path of ['../dist/raster.wasm','../engine/coastal.wasm'])
test(path+' flags, boughs and grass match their wind-deformed shadow geometry',async()=>{
  const draw=await raster(path)
  for(const type of [7,6,3])for(const [time,wind] of [[0,.31],[.73,1.35],[4.5,.8],[82.1,1.1]]){
    const actual=draw(type,time,wind),expected=draw(type,time,wind,true)
    if(type===7)assert.deepEqual(actual,draw(type,time,wind,false,true),'mirrored print moved the cloth')
    let covered=0,edge=0,error=0
    for(let i=0;i<actual.length;i++){
      const a=actual[i],b=expected[i]
      if(a&&b){
        covered++
        error=Math.max(error,Math.abs(1/a-1/b))
      }else if(a||b)edge++
    }
    // The rasterizer uses a fast sine approximation. A fractional pixel
    // can change edge coverage while depths inside should agree within 1 mm.
    const label='material '+type+' at '+time+' s'
    assert.ok(covered>3000,label+' missing patch')
    assert.ok(edge<8,label+' silhouette differs at '+edge+' pixels')
    assert.ok(error<.001,label+' depth discrepancy '+error+' m')
  }
})
