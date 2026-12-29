import {surfaceMix} from '../surface.js'
import * as T from './model-lib.js'
import {line} from '../course.js'
const {min,max}=Math

// Overlap by one complete row at both ends for continuous normals. Every
// section uses the same sampling density on its shared boundary.
export function ribbon(scene,start,end,step,columns,sample,material,name,{race=false,lod=false}={}){
  const rows=Math.round((end-start)/step)
  const size=(rows+3)*columns
  const xyz=new Float32Array(size*3),uv=new Float32Array(size*2),rgb=new Float32Array(size*3)
  const chart=race?new Float32Array(size*2):null
  const indices=new (size>65535?Uint32Array:Uint16Array)((rows+2)*(columns-1)*6)
  let k=0,t=0
  for(let j=-1;j<=rows+1;j++){
    const station=start+j*step,r=line(station)
    for(let i=0;i<columns;i++,k++){
      const [p,c,u,v,roadU]=sample(r,i,station)
      xyz.set(p,k*3);rgb.set(c,k*3)
      uv[k*2]=u;uv[k*2+1]=v
      if(chart){chart[k*2]=roadU;chart[k*2+1]=r.s/7}
      if(j>=0&&i){
        const l=k-columns
        indices[t++]=l-1;indices[t++]=l;indices[t++]=k
        indices[t++]=l-1;indices[t++]=k;indices[t++]=k-1
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.userData.columns=columns
  geo.setAttribute('position',new T.BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  if(chart)geo.setAttribute('uv1',new T.BufferAttribute(chart,2))
  geo.setIndex(new T.BufferAttribute(indices,1))
  geo.computeVertexNormals()
  const first=(columns-1)*6,count=rows*first
  geo.setDrawRange(first,count)
  if(lod){
    // At a distance, decimate only along the trail. The ends retain all
    // vertices and the lane and banks always change detail in lockstep.
    const coarse=new indices.constructor(count+first*Math.ceil(rows/6))
    coarse.set(indices.subarray(first,first+count))
    let dest=count
    for(let j=0;j<rows;j+=6){
      const next=min(j+6,rows)
      for(let i=1;i<columns;i++){
        const x=(j+1)*columns+i,y=(next+1)*columns+i
        coarse[dest++]=x-1;coarse[dest++]=x;coarse[dest++]=y
        coarse[dest++]=x-1;coarse[dest++]=y;coarse[dest++]=y-1
      }
    }
    geo.setIndex(new T.BufferAttribute(coarse,1))
    geo.userData.near=count
    geo.setDrawRange(0,count)
  }
  geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,material)
  mesh.name=name;mesh.receiveShadow=true
  scene.add(mesh)
  return mesh
}

export function terrainVisibility(sections){
  function detailRange(mesh,far){
    const g=mesh.geometry,count=g.userData.near
    if(!count)return
    if(far)g.setDrawRange(count,g.index.count-count)
    else g.setDrawRange(0,count)
  }
  function update(timeSeconds,p,camera,quality){
    const ultra=quality==='Ultra',range=ultra?1270:950
    for(const {a,b,lane,banks,detail} of sections){
      const dist=max(0,a-p.s,p.s-b)
      const far=dist>(ultra?285:220)
      lane.visible=dist<range
      detailRange(lane,far)
      for(const bank of banks){
        bank.visible=lane.visible
        bank.castShadow=dist<285
        detailRange(bank,far)
      }
      for(const chunk of detail){
        chunk.visible=dist<(chunk.userData.range||range)
        chunk.castShadow=chunk.visible&&dist<260&&chunk.userData.shadows!==false
      }
    }
  }
  return Object.assign(update,{sections})
}

// Both renderers see identical substrate UVs, colors and normals across
// each boundary. Keep the tread chart separate so textures with dissimilar
// repeat periods never stretch across the blending band.
export function joinTrail(lane,banks,variation){
  const geo=lane.geometry,{position,color,normal,uv,uv1}=geo.attributes
  const n=geo.userData.columns
  const blend=new Float32Array(position.count*2)
  const [left,right]=banks.map(b=>b.geometry)
  const a=left.attributes,b=right.attributes
  for(let j=0;j<position.count/n;j++){
    const l=(j+1)*left.userData.columns-1,r=j*right.userData.columns
    const first=j*n,last=first+n-1
    // Keep the bank itself continuous when the next section is paved.
    // The last trail vertices share the bank's lighting normal exactly.
    normal.copyAt(first,a.normal,l)
    normal.copyAt(last,b.normal,r)
    for(let i=first;i<=last;i++){
      const leftSide=i-first<n/2,bank=leftSide?a:b,edge=leftSide?l:r
      const t=uv1.getX(i)*2-1,s=uv1.getY(i)*7
      const [paint,film]=surfaceMix(t,variation?.(s,t))
      blend[i*2]=paint;blend[i*2+1]=film
      const k=i*3,base=3*edge
      for(let channel=0;channel<3;channel++){
        const c=bank.color.array[base+channel]
        color.array[k+channel]=c+(color.array[k+channel]-c)*paint
      }
      if(i===first||i===last)uv.setXY(i,bank.uv.getX(edge),bank.uv.getY(edge))
    }
  }
  geo.setAttribute('surfaceMix',new T.BufferAttribute(blend,2))
}
