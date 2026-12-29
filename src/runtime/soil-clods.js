import {Model,instances,commit} from './wildlife-model.js'
import {MeshStandardMaterial,Matrix4,Euler} from './model-lib.js'

// The largest chunks of wet earth have a silhouette, spin and cast a
// shadow. Fine grit and atomized water stay in the soft particle pass.
export function soilClods(scene,capacity,soil){
  const shape=new Model()
  shape.oval(0,0,0,.92,.72,.83,0xdac6b1,7,4,.23)
  shape.oval(.48,.29,-.06,.5,.38,.55,0xdabca7,6,3,.18)
  shape.oval(-.48,-.17,.23,.55,.49,.52,0xffeee6,5,3,.25)
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.48})
  material.color.setRGB(soil[0]*.63,soil[1]*.70,soil[2]*.74)
  const mesh=instances(scene,'Tumbling soil',shape.geometry(),material,capacity)
  mesh.layers.enable(2)
  const matrix=new Matrix4(),spin=new Euler()
  return function split(data,count,stride,kind,warm){
    // Compact the translucent range in place while preserving depth order.
    let solids=0,soft=0
    for(let i=0;i<count*stride;i+=stride){
      if(data[i+7]===kind&&data[i+4]>=.017){
        const seed=data[i+3],angle=data[i+6],size=1.27*Math.sqrt(data[i+11])
        const rx=data[i+4]*size,ry=data[i+5]*size
        matrix.makeRotationFromEuler(spin.set(angle,seed*6.28+.47*angle,-.78*angle))
        const elements=matrix.elements
        for(let j=0;j<3;j++){
          elements[j]*=rx
          elements[4+j]*=ry
          elements[8+j]*=rx*(.79+.31*seed)
        }
        matrix.setPosition(data[i],data[i+1],data[i+2])
        mesh.setMatrixAt(solids++,matrix)
      }else{
        if(soft*stride!==i)data.copyWithin(soft*stride,i,i+stride)
        soft++
      }
    }
    commit(mesh,warm?1:solids)
    return soft
  }
}
