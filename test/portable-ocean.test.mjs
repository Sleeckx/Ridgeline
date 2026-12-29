import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Draw a small patch from above in the actual fallback rasterizer.
// The same wave should run up an exposed face, pass tangentially along
// a parallel wall and leave open water alone outside the contact field.
test('portable breakers follow submerged obstacle normals and fade offshore',async()=>{
  const wasm=readFileSync(new URL('../engine/coastal.wasm',import.meta.url))
  const {instance:{exports:r}}=await WebAssembly.instantiate(wasm)
  r.memory.grow(134)
  const memory=r.memory.buffer,pixels=Number(r.__heap_base.value)
  const size=33,n=size*size,depth=pixels+n*4,verts=depth+n*4,index=verts+4*40
  const chart=index+24,noise=chart+16
  const texture=new Uint8Array(memory,chart,16)
  const vertices=new Float32Array(memory,verts,40)
  const color=new Uint32Array(memory,pixels,n),z=new Float32Array(memory,depth,n)
  const env=new Float32Array(memory,r.environment(),625)
  env[6]=.8;env[7]=.6;env[18]=4;env[22]=800;env[27]=1
  new Float32Array(memory,r.camera(),16).set([1,0,0,0,0,0,1,0,0,-1,0,0,0,0,-4,1])
  new Uint32Array(memory,index,6).set([0,1,2,0,2,3])
  new Uint8Array(memory,noise,256*256*4).fill(128)
  r.clouds(noise,noise+256*256*4)
  r.tex(0,0,2,2,chart,0,0,11)
  for(const [i,[u,v]] of [[0,0],[1,0],[1,1],[0,1]].entries())
    vertices.set([2*u-1,0,2*v-1,u,v,.3,0,-14,0,1],10*i)
  function draw(distance,nx,nz,time){
    for(let i=0;i<4;i++)texture.set([distance,Math.round((1+nx)*127.5),Math.round((1+nz)*127.5),255],4*i)
    env[20]=time
    r.begin(size,size,pixels,depth,100)
    r.batch(verts,4,index,6,0)
    const center=n>>1
    return {height:4-1/z[center],red:color[center]&255}
  }
  const crest=1.5*Math.PI/Math.sqrt(9.81*.3)
  const exposed=draw(0,-1,0,crest),open=draw(255,-1,0,crest)
  assert.ok(exposed.height>open.height+.05)
  assert.ok(exposed.red>open.red+30)
  assert.ok(Math.abs(draw(0,0,1,crest).height-open.height)<.001)
  assert.ok(Math.abs(draw(0,1,0,crest).height-open.height)<.001)
  assert.ok(draw(0,-1,0,crest/3).height<-.1)
})
