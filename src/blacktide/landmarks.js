import * as T from '../runtime/model-lib.js'
import {line,pos,verge} from '../course.js'
import {fittings} from '../runtime/landmark-yard.js'
import {freighter,trawler,cargo} from './landmark-freighter.js'
import {lightstation} from './landmark-lighthouse.js'

export function landmarks(scene){
  const materials=fittings(),sites=[],hardware=[]
  function site(name,station,u,y,rx,ry,rz,range){
    const r=line(station),group=new T.Group()
    group.name=name
    group.position.set(...pos(r,u,y))
    group.rotation.set(rx,ry-r.a,rz,'YXZ')
    sites.push({group,limit:range*range})
    scene.add(group)
    return group
  }

  // The list and the draft are relative to sea level. The route crosses
  // the exposed cargo hold through both broken sides of the hull.
  freighter(site('Morrow 07',975,0,0,-.063,0,.028,1500),materials)
  trawler(site('Beached trawler',805,-23.5,-1.52,.08,-.37,.43,890),materials)
  cargo(site('Washed-up cargo',1095,-15,verge(line(1095),-15)-.1,-.21,.39,.13,635),materials)
  const cape=site('Blacktide Light',2438,-15,undefined,0,0,0,1450)
  const ground=(x,z)=>verge(line(2438-z),x-15)-cape.position.y
  const rotor=lightstation(cape,materials,ground)

  for(const {group} of sites){
    for(const mesh of group.children)if(mesh.userData.hardware)hardware.push(mesh)
  }

  return function update(timeSeconds,p,camera){
    for(const {group,limit} of sites){
      group.visible=!camera?.position||group.position.distanceToSquared(camera.position)<limit
    }
    for(const mesh of hardware){
      mesh.visible=!camera?.position||mesh.parent.position.distanceToSquared(camera.position)<365*365
    }
    // One revolution every ten seconds, two opposed flashes per revolution.
    rotor.rotation.y=timeSeconds*Math.PI*.2+.37
  }
}
