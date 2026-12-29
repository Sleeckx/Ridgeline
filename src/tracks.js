import {moves,portraits,revealWindow,vistas} from './blacktide/shots.js'
import {survey} from './blacktide/survey.js'

// One immutable course per session. A link can open a course directly,
// and a fresh session frees the old GPU allocations before the next load.
export const tracks=[
  {id:'eagle',name:'Eagle Pass',region:'Alpine ridge',descent:320},
  {id:'blacktide',name:'Blacktide',region:'Iceland',descent:97,rockForms:true,survey,moves,portraits,revealWindow,vistas,homeShot:2,
    textures:['rock','dirt','floor','iron','gneiss'],gpuTextures:['gneiss-xy','ripples'],
    load:()=>import('./blacktide/scene.js')}
]
export function resolveTrack(search){
  const id=new URLSearchParams(search).get('track')
  return tracks.find(x=>x.id===id)||tracks[0]
}
export const track=resolveTrack(globalThis.location?.search)
export const route=track.survey
