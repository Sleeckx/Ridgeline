import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

// Each pack binds its course at import time. Check one pack per process
// so the survey and geometry caches always belong to the requested course.
const id=process.argv[2]
if(!id){
  const {tracks}=await import('../src/tracks.js')
  const packs=tracks.filter(t=>t.load)
  assert.ok(packs.length,'No registered scene packs found')
  const script=fileURLToPath(import.meta.url)
  for(const pack of packs)execFileSync(process.execPath,[script,pack.id],{stdio:'inherit'})
}else{
  globalThis.location={search:'?track='+encodeURIComponent(id)}
  const {track}=await import('../src/tracks.js')
  assert.ok(track.id===id&&track.load,'Expected a registered course pack ID')
  const {terrain}=await track.load()
  assert.equal(typeof terrain,'function',id+' must export its terrain builder')
  const {Group,DataTexture}=await import('../src/runtime/model-lib.js')
  const {checkRocks}=await import('../test-support/rock-quality.mjs')
  const scene=new Group(),assets={}
  for(const name of [...(track.textures??[]),...(track.gpuTextures??[])]){
    assets[name]=new DataTexture(new Uint8Array([31,0,97,255]),1,1)
  }
  const {sections}=terrain(scene,assets)
  assert.ok(sections?.length,id+' missing terrain sections')
  const {meshes,forms,large}=checkRocks(scene,sections,track)
  console.log(id+' passed rock checks across '+meshes+' batches, '+forms+' forms, '+large+' at least 2.5 m across')
}
