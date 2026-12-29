import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCanvas, loadImage} from '@napi-rs/canvas'
import {lightingAsset} from '../src/light-atlas.js'
import {plankDeck} from '../src/plank-deck.js'
import {a as crossing,q as line,t as position,r as height} from '../src/runtime/landscape.js'

test('the shipped surface survey retains only the original trail wetness',async()=>{
  async function pixels(path){
    const src=await loadImage(readFileSync(new URL('../'+path,import.meta.url)))
    const ctx=createCanvas(src.width,src.height).getContext('2d')
    ctx.drawImage(src,0,0)
    return ctx.getImageData(0,0,src.width,src.height).data
  }
  const old=await pixels('assets/canopy-d9b447a0861998bc.webp')
  const map=await pixels('dist/assets/'+lightingAsset)
  assert.equal(map.length,old.length)
  for(let i=0;i<map.length;i+=4){
    if(map[i]!==255||map[i+1]!==255||map[i+2]!==old[i+2])assert.fail('stale light or changed wetness at pixel '+i/4)
  }
})
function batch(){
  return {idx:[],xyz:[],st:[],quad(a,b,c,d){for(const p of [a,b,c,d])this.point(p,.5,.5)},
    point(p,u,v){this.st.push([u,v]);return this.xyz.push(p)-1}}
}
function build(start,end,portable){
  const deck=batch(),metal=batch()
  plankDeck(deck,metal,start,end,portable,(s,u)=>position(line(s),u,height(line(s),u)))
  return [deck,metal]
}
for(const portable of [false,true])test('timbers fit streamed sections and keep their variation on '+(portable?'software':'GPU'),()=>{
  const [start,end]=crossing
  const cells=new Set()
  let count=0
  for(const [a,b] of [[start,560],[560,640],[640,end]]){
    const [deck,metal]=build(a,b,portable)
    const n=portable?24:86, under=(b-a)*8
    for(const mesh of [deck,metal]){
      assert.ok(mesh.idx.every(i=>i>=0 && i<mesh.xyz.length))
      assert.ok(mesh.xyz.length<(portable?28672:65536))
      assert.ok(mesh.xyz.every(p=>p.every(Number.isFinite)))
    }
    const boards=(deck.xyz.length-under)/n
    assert.ok(Number.isInteger(boards))
    assert.equal(metal.xyz.length,portable?0:64*boards)
    count+=boards
    for(let i=under;i<deck.st.length;i+=n){
      const ids=deck.st.slice(i,i+n).map(([u,v])=>Math.floor(2*u)+2*Math.floor(16*(1-v)))
      assert.equal(new Set(ids).size,1)
      cells.add(ids[0])
    }
  }
  assert.equal(cells.size,32)
  assert.equal(count,832)
})

import {bridgeDetail} from '../src/bridge-detail.js'
import {hangerAxes} from '../src/runtime/renderer.js'

for(const portable of [false,true])test('one continuous suspension rod per fitting on '+(portable?'software':'GPU'),()=>{
  const ring=portable?6:10, anchors=new Set()
  const anchor=(s,x,y)=>[x,y,-s]
  for(const start of [480,560,640]){
    const hangers={xyz:[],idx:[],point(p){return this.xyz.push(...p)/3-1}}
    const frame={...hangers,xyz:[],idx:[],quad(){}}
    bridgeDetail(frame,start,start+80,portable,anchor,[.4,.8,.44],hangers)
    const p=new Float32Array(hangers.xyz)
    assert.equal(p.length%(ring*6),0)
    assert.ok(hangers.idx.every(i=>i>=0 && i<p.length/3))
    const axes=portable?null:hangerAxes(p)
    for(let i=0;i<p.length;i+=ring*6){
      const x=Math.sign(p[i])*4.32,z=Math.round(p[i+2])
      assert.ok(-z>=start && -z<start+80)
      const key=x+'/'+z
      assert.ok(!anchors.has(key))
      anchors.add(key)
      for(let j=i;j<i+ring*6;j+=3){
        const r=Math.hypot(p[j]-x,p[j+2]-z)
        assert.ok(Math.abs(r-.073)<.00005)
        if(axes){
          const k=j/3*4
          assert.ok(Math.abs(axes[k]-x)<.00001)
          assert.equal(axes[k+1],p[j+1])
          assert.equal(axes[k+2],z)
          assert.ok(Math.abs(axes[k+3]-r)<.00005)
        }
      }
    }
  }
  assert.equal(anchors.size,58)
})
