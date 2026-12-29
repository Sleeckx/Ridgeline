import {assemblePack} from '../runtime/track-pack.js'
import {sea} from '../runtime/sea.js'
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
    decorate:wetRoad,
    effects:[e=>sea(e,waves,{reflections:[375,2120]}),breakers]
  })
}
