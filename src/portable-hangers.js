// Eight fixed, stratified subpixel projections of the actual suspension meshes.
// Run after sky so every uncovered sample already contains the scene behind it.
const offsets=[-7,1,-5,-5,-3,5,-1,-1,1,7,3,-3,5,3,7,-7]
export function portableHangers(){
  const view=new Float32Array(16)
  let marked=new Uint8Array(0), pixels, base, original, rb, green
  return (wasm,batches,colorPtr,depthPtr,width,height,focal)=>{
    if(!batches.length)return
    const buffer=wasm.memory.buffer, size=width*height
    const camera=new Float32Array(buffer,wasm.camera(),16)
    const color=new Uint32Array(buffer,colorPtr,size), z=new Float32Array(buffer,depthPtr,size)
    if(marked.length<size){
      marked=new Uint8Array(size)
      pixels=new Uint32Array(size)
    }
    view.set(camera)
    // Only copy pixels in the projected bounds of each pair of six-point
    // rings. Bounds crossing the near plane use a conservative full frame.
    let count=0
    for(const batch of batches){
      const p=new Float32Array(buffer,batch.v,batch.n*10)
      // Six quads per segment, with the seam vertex first. Successive
      // segments of one main cable share their common ring of vertices.
      const indices=new Uint32Array(buffer,batch.index,batch.count)
      for(let index=0;index<batch.count;index+=36){
        const rod=indices[index+1]*10
        let left=width,right=0,top=height,bottom=0,front=false,behind=false,outside=15
        for(let i=rod;i<Math.min(rod+120,p.length);i+=10){
          const x=p[i],y=p[i+1],b=p[i+2]
          const d=-(x*view[2]+y*view[6]+b*view[10]+view[14])
          const sx=(x*view[0]+y*view[4]+b*view[8]+view[12])*focal
          const sy=(x*view[1]+y*view[5]+b*view[9]+view[13])*focal
          const bx=(width*.5+2)*Math.max(d,.15), by=(height*.5+2)*Math.max(d,.15)
          outside&=(sx< -bx)|((sx>bx)<<1)|((sy< -by)<<2)|((sy>by)<<3)
          if(d<.15){behind=true;continue}
          front=true
          const u=sx/d+width*.5, v=height*.5-sy/d
          left=Math.min(left,Math.floor(u)-2);right=Math.max(right,Math.ceil(u)+2)
          top=Math.min(top,Math.floor(v)-2);bottom=Math.max(bottom,Math.ceil(v)+2)
        }
        if(!front||outside)continue
        if(behind){left=top=0;right=width;bottom=height}
        for(let row=Math.max(0,top);row<Math.min(height,bottom);row++){
          const end=row*width+Math.min(width,right)
          for(let k=row*width+Math.max(0,left);k<end;k++)if(!marked[k]){
            marked[k]=1
            pixels[count++]=k
          }
        }
      }
    }
    if(!count)return
    if(!base||base.length<count){
      const capacity=Math.min(size,2*count)
      base=new Uint32Array(capacity)
      original=new Float32Array(capacity)
      rb=new Uint32Array(capacity)
      green=new Uint32Array(capacity)
    }
    for(let i=0;i<count;i++){
      const k=pixels[i]
      base[i]=color[k];original[i]=z[k]
      rb[i]=green[i]=0
    }
    try{
      for(let sample=0;sample<offsets.length;sample+=2){
        // Translate projected coordinates by fractions of a pixel without
        // changing physical dimensions, depth, normals or texture UVs.
        for(let j=0;j<16;j+=4){
          camera[j]=view[j]-view[j+2]*offsets[sample]/(16*focal)
          camera[j+1]=view[j+1]+view[j+2]*offsets[sample+1]/(16*focal)
        }
        for(const b of batches)wasm.batch(b.v,b.n,b.index,b.count,b.id)
        for(let i=0;i<count;i++){
          const k=pixels[i], c=color[k]
          rb[i]+=c&0xff00ff;green[i]+=c&0xff00
          color[k]=base[i];z[k]=original[i]
        }
      }
    }finally{
      camera.set(view)
      for(let i=0;i<count;i++)marked[pixels[i]]=0
    }
    for(let i=0;i<count;i++)color[pixels[i]]=0xff000000|
      (((rb[i]+0x40004)>>>3)&0xff00ff)|(((green[i]+0x400)>>>3)&0xff00)
  }
}
