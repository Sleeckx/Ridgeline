import test from 'node:test'
import assert from 'node:assert/strict'
import {assemblePack} from '../src/runtime/track-pack.js'
import {ribbon,terrainVisibility} from '../src/runtime/terrain.js'
import {Group,MeshStandardMaterial} from '../src/runtime/model-lib.js'
import {pos} from '../src/course.js'

test('an independent road pack reuses materials, LOD and the renderer clock',()=>{
  const scene=new Group(),material=new MeshStandardMaterial({vertexColors:true})
  const sections=[],updates=[]
  let decorated=0
  function trail(root){
    const sample=(row,column)=>[pos(row,column-2),[.8,.7,.5],column,row.s,column/4]
    for(const a of [0,36]){
      const b=a+36
      const lane=ribbon(root,a,b,.5,5,sample,material,'test lane',{race:true,lod:true})
      sections.push({a,b,lane,banks:[],detail:[]})
    }
    return terrainVisibility(sections)
  }
  const pack=assemblePack({scene,assets:{},light:{}},{
    models:[trail],
    decorate(){decorated++},
    effects:[()=>time=>updates.push(time)]
  })
  const [{lane:a},{lane:b}]=sections
  assert.equal(scene.children.length,1)
  assert.equal(a.material,b.material)
  assert.ok(a.material.isNodeMaterial&&a.receiveShadow&&a.layers.isEnabled(1))
  assert.equal(decorated,1)
  for(const name of ['position','normal','uv1']){
    const attr=a.geometry.attributes[name],other=b.geometry.attributes[name]
    const row=attr.itemSize*5
    assert.deepEqual(attr.array.slice(-row*2,-row),other.array.slice(row,row*2))
  }
  const count=a.geometry.drawRange.count
  pack.update(3,{s:0},null,'Ultra',{})
  assert.equal(a.geometry.drawRange.start,0)
  pack.update(7,{s:500},null,'Ultra',{})
  assert.ok(a.visible&&a.geometry.drawRange.count<count)
  pack.update(9,{s:1550},null,'Ultra',{})
  assert.ok(!a.visible)
  assert.deepEqual(updates,[3,7,9])
})

test('course scene modules stay lazy and share the existing Three renderer',async()=>{
  const {build}=await import('esbuild')
  const {tracks}=await import('../src/tracks.js')
  const {metafile}=await build({
    entryPoints:['src/game.js','src/render-worker.js'],outdir:'dist/test',write:false,
    bundle:true,format:'esm',splitting:true,metafile:true
  })
  const outputs=Object.values(metafile.outputs)
  for(const {id,load} of tracks){
    if(!load)continue
    const entry='src/'+id+'/scene.js'
    const pack=outputs.find(o=>o.entryPoint===entry)
    assert.ok(pack,'Expected a separate entry for '+entry)
    assert.equal(outputs.filter(o=>entry in o.inputs).length,1)
    assert.ok(!Object.keys(pack.inputs).some(path=>path.includes('node_modules/three/')))
  }
  assert.equal(outputs.filter(o=>'src/runtime/landscape.js' in o.inputs).length,1)
  assert.ok(!Object.keys(metafile.inputs).some(path=>path.includes('node_modules/three/build/')))
})

test('even a full puddle and its tread texture fade gradually to dry rock on either bank',async()=>{
  const {surfaceMix}=await import('../src/surface.js')
  for(const side of [-1,1])for(const noise of [-3,-.4,0,.2,5]){
    let previous=[1,1]
    for(let i=0;i<=200;i++){
      const lateral=side*i/200
      const mix=surfaceMix(lateral,noise)
      for(let j=0;j<2;j++){
        assert.ok(mix[j]>=0&&mix[j]<=previous[j])
        assert.ok(previous[j]-mix[j]<.065,'hard material transition at '+lateral)
      }
      if(i<=100)assert.deepEqual(mix,[1,1])
      if(i>=184)assert.equal(mix[1],0)
      previous=mix
    }
    assert.deepEqual(previous,[0,0])
    assert.deepEqual(surfaceMix(side*1.1,noise),[0,0])
  }
})
