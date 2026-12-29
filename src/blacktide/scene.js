import {assemblePack} from '../runtime/track-pack.js'
import {survey} from './survey.js'
import {breakers} from './spray.js'
import {landmarks} from './landmarks.js'
import {waves,wetRoad} from './water.js'
import {terrain} from './terrain.js'
import {wildlife} from './wildlife.js'
import {layout} from './hardware.js'

export {terrain,layout}

export function assemble(engine){
  return assemblePack(engine,{
    models:[terrain,wildlife,landmarks],
    layout,
    ocean:{waves,reflections:[375,2120],crossingSpan:survey.span},
    decorate:wetRoad,
    effects:[breakers]
  })
}
