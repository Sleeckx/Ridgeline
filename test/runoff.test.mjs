import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../src/runtime/model-lib.js'
import {directWaterMeshes,lakeMeshes,fordRocks} from '../src/runtime/renderer.js'
import {moistureAtlas,storeRiverHeights} from '../src/runtime/rider-mirror.js'
import {sendTrack,tireMoisture} from '../src/runtime/index.js'
import {line} from '../src/course.js'
import {falls,plunge,millrace,terraces,runnel} from '../src/wildwater.js'
import {cascades} from '../src/basin.js'
import {channels} from '../src/eagle-runoff.js'
import {rockHeight} from '../src/runtime/rock-collision.js'
import {heightAt,contacts} from '../test-support/mesh-height.mjs'

test('every Eagle Pass waterfall has a checked receiving body',()=>{
  const direct=[plunge,terraces,millrace]
  const sources=[...falls,...cascades].filter(f=>!direct.includes(f)).map(f=>f.s)
  assert.deepEqual(new Set(channels.map(c=>c.source)),new Set(sources))
  for(const f of falls.filter(f=>f.form==='fork'))assert.ok(channels.filter(c=>c.source===f.s).length>1)
})

test('packing the river tile beside the tyre masks retains both height bytes and the trail',()=>{
  const atlas=moistureAtlas({width:6,height:1,data:new Uint8Array(24).fill(17)},
    {width:2,height:5,data:new Uint8Array(10).fill(23)})
  const {x,y}=storeRiverHeights(atlas,{width:2,height:2,
    data:[0,1,2,255,0,3,4,255,0,5,6,255,0,7,8,255]})
  for(const [j,row] of [[0,[1,3,2,4]],[1,[5,7,6,8]]]){
    const i=x+(y+j)*atlas.width
    assert.deepEqual([...atlas.data.slice(i,i+4)],row)
  }
  assert.deepEqual([...atlas.data.slice(0,8)],[17,17,17,17,17,17,23,23])
  assert.equal(atlas.data[(y+1)*atlas.width+6],23)
})

for(const portable of [false,true])test('continuous downhill sheet from spray to exposed outlet on '+(portable?'software':'GPU'),()=>{
  const root=new Group(),mats={lake:{},river:{},spill:{}}
  directWaterMeshes(root,mats,portable)
  lakeMeshes(root,mats,portable)
  const roads=[]
  sendTrack(portable,({station,pieces})=>{
    if(channels.some(({source})=>Math.abs(station+40-source)<55))roads.push(pieces.find(m=>m.name==='road'))
  })
  const bed=heightAt(roads)
  const outlets=root.children.filter(m=>m.material!==mats.spill)
  // An edge with only one adjacent triangle is a boundary. A closed
  // pool must intersect its banks all the way around that boundary.
  for(const m of outlets.filter(m=>m.userData.closedBasin)){
    const {position:p}=m.geometry.attributes,ix=m.geometry.index.array
    const edges=new Set()
    for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
      const a=ix[i+j],b=ix[i+(j+1)%3]
      if(!edges.delete(b*p.count+a))edges.add(a*p.count+b)
    }
    for(const key of edges){
      const k=key%p.count
      assert.ok(bed(p.getX(k),p.getZ(k))>p.getY(k),m.name+' has an exposed edge at '+k)
    }
  }
  const water=heightAt(outlets)
  let count=0
  for(const m of root.children)for(const flow of m.userData.streams??[]){
    count++
    const {source,offset,columns,rows,branch}=flow
    const path=channels.find(c=>c.source===source&&c.branch===branch)
    const f=[...falls,...cascades].find(f=>f.s===source)
    const label=source+' m branch '+branch+' to '+flow.outlet
    const g=m.geometry,{position:p,color,uv}=g.attributes
    const index=g.index.array.filter(i=>i>=offset&&i<offset+columns*rows)
    const channel={attributes:g.attributes,index}
    const stream=heightAt([channel])
    assert.equal(index.length,6*(columns-1)*(rows-1),label+' missing triangles')
    const {instances,prototype}=fordRocks(source)
    const rock=rockHeight(instances,prototype)
    const solid=(x,z)=>Math.max(rock(x,z),bed(x,z))
    const hits=contacts(g,stream,solid)
    const end=contacts(channel,water,solid,true)
    assert.ok(hits.some(([x,z])=>Math.abs(runnel(f,x,z)-branch)<.8),label+' misses the falling curtain')
    assert.ok(end.length,label+' disappears under land before the shoreline')
    // Follow visible water instead of assuming a fixed centre line.
    // A branch can split around a rock and reunite on the low side.
    const distance=(i,points)=>points.some(([x,z])=>Math.hypot(p.getX(i)-x,p.getZ(i)-z)<.31)
    let wet=1,exit=false,left=false,right=false
    const connected=new Set()
    for(let row=1;row<rows;row++){
      const centre=offset+row*columns+(columns>>1)
      assert.ok(uv.getY(centre)>uv.getY(centre-columns),label+' reverse animation at '+row)
      for(let j=1;j<columns-1;j++){
        const i=offset+row*columns+j,x=p.getX(i),y=p.getY(i),z=p.getZ(i)
        if(color.getX(i)<.1||y<=solid(x,z))continue
        const adjacent=[i-columns-1,i-columns,i-columns+1].some(a=>{
          if(!connected.has(a)||y>p.getY(a)+.012)return false
          const h=solid((x+p.getX(a))/2,(z+p.getZ(a))/2)
          return (p.getY(a)+y)*.5>h
        })
        if(!adjacent&&!distance(i,hits))continue
        connected.add(i)
        if(distance(i,end))exit=true
      }
      const x=p.getX(centre),z=p.getZ(centre)
      const [s,skew]=path.crossing
      let r=line(s)
      const u=(x-r.x)*r.c+(z-r.z)*r.n
      if(Math.abs(u)<r.w*.94){
        left||=u<-.8*r.w;right||=u>.8*r.w
        r=line(s+skew*u/r.w)
        const station=r.s+(x-r.x)*r.n-(z-r.z)*r.c
        wet=Math.min(wet,tireMoisture(station,u).puddle)
      }
    }
    const last=offset+(rows-1)*columns+(columns>>1)
    assert.ok(exit,label+' no continuous path past rocks')
    assert.ok(left&&right&&wet>.12,label+' is not wet under the tyres')
    assert.ok(p.getY(last)<water(p.getX(last),p.getZ(last))-.2,label+' stops short')
  }
  assert.equal(count,channels.length)
})
