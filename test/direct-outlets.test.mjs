import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../src/runtime/model-lib.js'
import {directWaterMeshes} from '../src/runtime/renderer.js'
import {sendTrack,millracePoint} from '../src/runtime/index.js'
import {falls,plunge,terraces,millrace,runnel} from '../src/wildwater.js'
import {heightAt,contacts} from '../test-support/mesh-height.mjs'

for(const portable of [false,true])test('Eagle Pass water outlets meet the exposed pools on '+(portable?'software':'GPU'),()=>{
  const root=new Group(),lake={name:'lake'},river={name:'river'},spill={name:'spill'}
  directWaterMeshes(root,{lake,river,spill},portable)
  const sheets=root.children.filter(m=>m.material===spill)
  const sheet=f=>sheets[falls.indexOf(f)].geometry
  const water=heightAt(root.children.filter(m=>m.material===lake||m.material===river))
  const roads=[]
  sendTrack(portable,({station,pieces})=>{
    if([plunge,terraces,millrace].some(f=>Math.abs(station+40-f.s)<65)){
      roads.push(pieces.find(m=>m.name==='road'))
    }
  })
  const ground=heightAt(roads)

  // Both ribbons in the gorge and all three braids of the final terrace
  // should enter the water. A single stray splash cannot satisfy this.
  for(const [f,offsets] of [[plunge,[0,7.5]],[terraces,[-5.5,0,6.25]]]){
    const hits=contacts(sheet(f),water,ground)
    for(const d of offsets){
      assert.ok(hits.some(([x,z])=>Math.abs(runnel(f,x,z)-d)<1),f.form+' misses pool at '+d+' m')
    }
  }

  // The wheel's tailwater is a separate grid inside the same spill mesh.
  // Check its two junctions and the entire channel between them.
  const g=sheet(millrace),{attributes}=g
  const index=g.index.array.filter(i=>Math.abs(attributes.color.getZ(i)-2.4)<.01)
  const channel=heightAt([{attributes,index}])
  assert.ok(contacts(g,channel,ground).length,'Wheel discharge misses the channel')
  for(let i=0;i<=120;i++){
    const u=6.7-i*.1,[x,y,z]=millracePoint(u),h=channel(x,z),bed=ground(x,z)
    assert.ok(Number.isFinite(bed)&&h>bed&&Math.abs(h-y)<.05,'Buried or missing millrace at '+u+' m')
  }
  const [x,,z]=millracePoint(-5.05)
  assert.ok(contacts(g,water,ground,true).some(([a,b])=>Math.hypot(a-x,b-z)<.5),'Millrace misses river')
})
