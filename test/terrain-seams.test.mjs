import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {tracks} from '../src/tracks.js'

const check=fileURLToPath(new URL('../scripts/check-terrain.mjs',import.meta.url))
for(const {id,load} of tracks){
  if(!load)continue
  test(id+' terrain meshes meet across shoulders and sections',()=>{
    execFileSync(process.execPath,[check,id],{stdio:'pipe'})
  })
}
