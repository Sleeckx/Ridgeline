import {Box3,Frustum,Matrix4,Vector3} from 'three/webgpu'

// Keep one indexed draw per terrain mesh. Group neighboring cells in
// the index buffer once, then trim blocks at the two ends of the draw.
// No per-frame buffer uploads or extra draws, even on WebGL 2.
function terrainWindow(mesh,ring){
  const geometry=mesh.geometry,position=geometry.attributes.position
  const width=geometry.userData.columns-1
  const range=mesh.userData.range
  const source=geometry.index.array,ordered=new source.constructor(source.length)
  const point=new Vector3()
  function grid(start,count,cols){
    const rows=count/(cols*6),blocks=[]
    let head=start
    // Keep trail blocks in station order. Sort the surrounding peaks by
    // azimuth from uphill of the start, clustering downhill views even
    // though the inner and outer edges have different radial spacing.
    for(let y=0;y<rows;y+=8)for(let x=0;x<cols;x+=8){
      const box=new Box3()
      let angle=0
      if(ring){
        const i=Math.min(rows,y+4)*(cols+1)+Math.min(cols,x+4)
        angle=Math.atan2(position.getX(i),600-position.getZ(i))
      }
      blocks.push({box,x,y,angle,start:0})
    }
    if(ring)blocks.sort((a,b)=>a.angle-b.angle)
    for(const block of blocks){
      const {x,y,box}=block
      block.start=head
      const end=Math.min(cols,x+8),bottom=Math.min(rows,y+8)
      for(let j=y;j<bottom;j++){
        const from=start+6*(j*cols+x),to=from+6*(end-x)
        ordered.set(source.subarray(from,to),head)
        head+=to-from
        // Every cell references four corners. On the full grid use each
        // unique vertex just once. The distant index skips irregular rows.
        if(start){
          for(let i=from;i<to;i++)box.expandByPoint(point.fromBufferAttribute(position,source[i]))
        }
      }
      if(!start)for(let j=y;j<=bottom;j++)for(let i=x;i<=end;i++){
        box.expandByPoint(point.fromBufferAttribute(position,j*(cols+1)+i))
      }
      box.expandByScalar(.25)
    }
    if(head!==start+count)throw Error('Incomplete terrain draw range')
    return {blocks,end:head}
  }
  const full=grid(0,range?.full??source.length,width)
  const far=range&&grid(range.full,range.far,range.farColumns-1)
  geometry.index.array=ordered
  return clip=>{
    const {blocks,end}=range?.distant?far:full
    let lo=0,hi=blocks.length
    while(lo<hi&&!clip.intersectsBox(blocks[lo].box))lo++
    while(hi>lo&&!clip.intersectsBox(blocks[hi-1].box))hi--
    const start=blocks[lo]?.start??end
    geometry.setDrawRange(start,(blocks[hi]?.start??end)-start)
    mesh.visible=lo<hi
  }
}

// The terrain and water grids are already in world space. Compute one
// frustum per camera before Three collects its draws. The oblique lake
// reflection can see peaks outside the frame of the rider's camera.
export function terrainWindows(scene){
  const clip=new Frustum(),matrix=new Matrix4(),grids=[]
  scene.traverse(mesh=>{
    if(mesh.isMesh&&mesh.geometry.userData.columns){
      grids.push({mesh,trim:terrainWindow(mesh,mesh.material.name==='massif')})
    }
  })
  return (_renderer,_scene,camera)=>{
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    clip.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth)
    for(const {mesh,trim} of grids){
      // Water has an additional station gate. A dormant river section
      // must stay hidden even if the camera can see its bounding box.
      if(mesh.userData.watercourse&&!mesh.visible)continue
      if(mesh.parent.visible&&mesh.layers.test(camera.layers))trim(clip)
    }
  }
}
