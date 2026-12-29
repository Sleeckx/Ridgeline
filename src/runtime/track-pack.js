import {sea} from './sea.js'
import {Group} from './model-lib.js'
import {dressCourse} from './course-dressing.js'
import {lightModels} from './track-models.js'
import {portablePack} from './portable-pack.js'

// A track supplies model builders and optional effects. Both rendering
// paths consume the same geometry, animation clock and visibility decisions.
export function assemblePack(engine,{models,layout,decorate,effects=[],ocean}){
  const root=new Group()
  const ticks=models.map(build=>build(root,engine.assets,engine)).filter(Boolean)
  if(layout)ticks.push(dressCourse(root,engine,layout))
  if(engine.portable)ticks.push(portablePack(root,engine,ocean?.waves))
  else{
    root.traverse(node=>{if(node.isMesh)node.userData.coursePack=true})
    lightModels(root,engine,decorate)
    engine.scene.add(root)
    // Survey the finished static scene once, before adding any water
    // or particles. No obstacle list needs to be maintained by the track.
    if(ocean)ticks.push(sea(engine,ocean.waves,{...ocean,root}))
    for(const effect of effects){
      const update=effect(engine)
      if(update)ticks.push(update)
    }
  }
  return {update(time,p,camera,quality,frame){
    for(const tick of ticks)tick(time,p,camera,quality,frame)
  }}
}
