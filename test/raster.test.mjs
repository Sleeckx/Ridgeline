import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Draw two opaque surfaces with one-pixel gaps and thin angled branches.
// Compare regular depth testing against coarse occlusion in the actual game binary.
test('portable depth culling preserves partial tiles, gaps and nearer faces',async()=>{
  const bytes=readFileSync(new URL('../dist/raster.wasm',import.meta.url))
  const {instance:{exports:renderer}}=await WebAssembly.instantiate(bytes)
  const {memory}=renderer
  const w=35,h=33,focal=16
  let address=Number(renderer.__heap_base.value)
  memory.grow(1)
  function reserve(bytes){
    const base=address
    address=(address+bytes+15)&~15
    return base
  }
  const pixels=reserve(w*h*4),z=reserve(w*h*4)
  const vertices=reserve(4*40),indices=reserve(6*4)
  const output=new Uint32Array(memory.buffer,pixels,w*h)
  const camera=new Float32Array(memory.buffer,renderer.camera(),16)
  camera[0]=camera[5]=camera[10]=camera[15]=1
  const env=new Float32Array(memory.buffer,renderer.environment(),619)
  env[7]=env[27]=1;env[22]=1140
  renderer.tex(0,0,1,1,0,0,0,0)
  renderer.tex(1,0,1,1,0,0,0,9)
  new Uint32Array(memory.buffer,indices,6).set([0,1,2,0,2,3])
  function draw(material,d,corners){
    const positions=new Float32Array(memory.buffer,vertices,40)
    for(const [i,[x,y]] of corners.entries()){
      positions.set([(x+.5-w/2)*d/focal,(h/2-y-.5)*d/focal,-d,0,0,1-material,material,0,0,0],i*10)
    }
    renderer.batch(vertices,4,indices,6,material)
  }
  function frame(coarse){
    output.fill(0)
    renderer.begin(w,h,pixels,z,focal)
    draw(0,2,[[-1,-1],[15.4,-1],[15.4,34],[-1,34]])
    draw(0,2,[[16.5,-1],[31.8,-1],[31.8,29],[16.5,29]])
    if(coarse)renderer.tileDepth()
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      draw(1,4,[[x-.3,y-.3],[x+1.6,y-.3],[x+1.6,y+1.6],[x-.3,y+1.6]])
    }
    draw(1,1,[[1,4.9],[29,7.9],[29,8.3],[1,5.3]])
    return output.slice()
  }
  const control=frame(false)
  const near=control[w+1],far=control[w+16]
  assert.ok((near&255)>200&&(near>>8&255)<30)
  assert.ok((far>>8&255)>200&&(far&255)<30)
  assert.equal(control[32*w+34],far)
  assert.equal(control[5*w+1],far)
  assert.deepEqual(frame(true),control)
})

test('a shallow entry fades to opaque over a deep bed on the same camera ray',async()=>{
  const bytes=readFileSync(new URL('../dist/raster.wasm',import.meta.url))
  const {instance:{exports:r}}=await WebAssembly.instantiate(bytes)
  const w=12,area=w*w,ptr=Number(r.__heap_base.value)
  r.memory.grow(133)
  const buf=r.memory.buffer,pixels=new Uint32Array(buf,ptr,area)
  const depth=new Float32Array(buf,ptr+4*area,area)
  const cam=new Float32Array(buf,r.camera(),16)
  cam[0]=cam[5]=cam[10]=cam[15]=1
  const env=new Float32Array(buf,r.environment(),619)
  env[7]=env[27]=1;env[22]=1140
  const vertices=ptr+8*area,index=vertices+160,texture=index+24
  r.clouds(texture+16,texture+16+256*256*4)
  // An optical depth of zero in the vertical atlas at a steep edge.
  new Uint32Array(buf,texture,4).fill(0x40008080)
  r.tex(0,0,2,2,texture,0,0,11)
  new Uint32Array(buf,index,6).set([0,1,2,0,2,3])
  const positions=new Float32Array(buf,vertices,40)
  for(const kind of [0,1.5,3.5]){
    for(const [i,[x,y]] of [[-2,-2],[2,-2],[2,2],[-2,2]].entries())
      positions.set([x,y,-2,0,0,0,0,kind,0,0],i*10)
    const render=(gap,colour)=>{
      r.begin(w,w,ptr,depth.byteOffset,8)
      pixels.fill(colour);depth.fill(1/(2+gap))
      r.batch(vertices,4,index,6,0)
      return pixels[w*8+5]&255
    }
    // Measure transmission independently of the colour of the water.
    const contrast=gap=>render(gap,0xffeeeeee)-render(gap,0xff101010)
    assert.ok(contrast(.005)>210)
    assert.ok(contrast(.4)>40&&contrast(.4)<156)
    assert.equal(contrast(5),0)
  }
})

test('coverage smooths diagonal colour edges, preserving flats, straight lines and fine wires',async()=>{
  const bytes=readFileSync(new URL('../dist/raster.wasm',import.meta.url))
  const {instance:{exports:renderer}}=await WebAssembly.instantiate(bytes)
  const w=57,h=61,base=Number(renderer.__heap_base.value),offset=w*h*4
  renderer.memory.grow(1)
  const pixels=new Uint32Array(renderer.memory.buffer,base,w*h)
  const result=new Uint32Array(renderer.memory.buffer,base+offset,w*h)
  const red=0xff2037bd,blue=0xffcc5427,ink=0xff181121
  renderer.begin(w,h,base,base+offset,18)
  for(const reach of [1,3,6]){
    for(let i=0;i<pixels.length;i++)pixels[i]=i%w<27?blue:red
    renderer.antialias(reach)
    assert.deepEqual(result,pixels)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const d=x-((y>>1)+6)
      pixels[y*w+x]=d<0?blue:d===9?ink:red
    }
    const original=pixels.slice()
    renderer.antialias(reach)
    assert.deepEqual(pixels,original)
    let mixed=0
    for(let y=6;y<h-6;y++){
      const k=y*w+(y>>1)+6
      assert.equal(result[k-3],blue)
      assert.equal(result[k+3],red)
      assert.ok((result[k+9]&255)<82)
      if(result[k]!==red||result[k-1]!==blue)mixed++
    }
    assert.equal(mixed,h-12)
  }
})
