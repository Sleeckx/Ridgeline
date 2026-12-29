import {placeFlag} from '../course-flags.js'
import {courseHardware} from '../course-hardware.js'
import {line,pos,LENGTH,GATES} from '../course.js'
import {Mesh,Group,DoubleSide} from './model-lib.js'
import {MeshStandardNodeMaterial as Material} from './shader-lib.js'

// Shared modular gate, flag and marker geometry. Chunk independently
// of the ground, so dense hardware needn't follow the horizon draw range.
export function dressCourse(scene,{Batch,pole,beam,materials,portable},layout){
  const groups=[]
  const mats={...materials}
  if(!portable)mats.iron=new Material({vertexColors:true,side:DoubleSide,roughness:.5,metalness:.29})
  for(let base=0;base<LENGTH+140;base+=80){
    const group=new Group(),parts={}
    for(const name of ['iron','flag','post','board','finish','gate'])parts[name]=new Batch()
    for(let s=base;s<base+80;s++){
      const r=line(s)
      if(GATES.includes(s)&&s>0)courseHardware(parts,{r,u:0,type:'gate'},pos,beam)
      if(layout.flags.includes(s)){
        for(const side of [-1,1])placeFlag(parts,r,(r.w+.82)*side,3.55,pole,pos,pos)
      }
      if(layout.marker(s))for(const side of [-1,1])
        courseHardware(parts,{r,u:side*(r.w+.32),side,type:'post'},pos,beam)
      const board=layout.signs.get(s)
      if(board)courseHardware(parts,{r,u:-board*(r.w+.92),side:board,type:'board'},pos,beam)
      layout.detail?.(parts,beam,r)
    }
    for(const [name,batch] of Object.entries(parts)){
      if(!batch.idx.length)continue
      const mesh=new Mesh(batch.geometry(name),mats[name])
      mesh.name='Course '+name
      mesh.receiveShadow=mesh.castShadow=true
      group.add(mesh)
    }
    if(!group.children.length)continue
    group.userData.station=base
    groups.push(group)
    scene.add(group)
  }
  return (time,p,camera,quality)=>{
    for(const g of groups)g.visible=Math.abs(g.userData.station+40-p.s)<(quality==='Speed'?205:392)
  }
}
