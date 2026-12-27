// Lay out small patches of a regular grid for the portable renderer. Keep
// every original triangle, diagonal and vertex attribute. Only shared edge
// values are duplicated. The GPU keeps one indexed grid with shared vertices.
export const PATCH_WORDS=10
export function terrainTiles(source,index,cols,alloc,memory,verticalMotion=0){
  const rows=source.length/(10*cols)
  const tiles=[],stride=10,side=10
  let vertices=0
  for(let y=0;y<rows-1;y+=side)for(let x=0;x<cols-1;x+=side){
    const w=Math.min(side,cols-1-x)+1,h=Math.min(side,rows-1-y)+1
    tiles.push({x,y,w,h})
    vertices+=w*h
  }
  const ptr=alloc(vertices*stride*4),idx=alloc(index.length*4),info=alloc(tiles.length*PATCH_WORDS*4)
  const positions=new Float32Array(memory.buffer,ptr,vertices*stride)
  const triangles=new Uint32Array(memory.buffer,idx,index.length)
  const bounds=new Float32Array(memory.buffer,info,tiles.length*PATCH_WORDS)
  const records=new Uint32Array(memory.buffer,info,tiles.length*PATCH_WORDS)
  let a=0,b=0,c=0
  for(const {x,y,w,h} of tiles){
    records[c]=a;records[c+1]=w*h;records[c+2]=b;records[c+3]=(w-1)*(h-1)*6
    let x0=1e6,y0=1e6,z0=1e6,x1=-1e6,y1=-1e6,z1=-1e6
    for(let j=0;j<h;j++){
      const origin=(y+j)*cols+x
      positions.set(source.subarray(origin*stride,(origin+w)*stride),a*stride)
      for(let i=0;i<w;i++){
        const k=(origin+i)*stride,px=source[k],py=source[k+1],pz=source[k+2]
        x0=Math.min(x0,px);y0=Math.min(y0,py);z0=Math.min(z0,pz)
        x1=Math.max(x1,px);y1=Math.max(y1,py);z1=Math.max(z1,pz)
      }
      a+=w
      if(j===h-1)continue
      const first=((y+j)*(cols-1)+x)*6
      for(let k=first;k<first+(w-1)*6;k++){
        const id=index[k]-origin
        triangles[b++]=j*w+(id>=cols?w+id-cols:id)
      }
    }
    bounds[c+4]=(x0+x1)*.5;bounds[c+5]=(y0+y1)*.5;bounds[c+6]=(z0+z1)*.5
    bounds[c+7]=.5*(x1-x0)+.03
    bounds[c+8]=.5*(y1-y0)+.03+verticalMotion
    bounds[c+9]=.5*(z1-z0)+.03
    c+=PATCH_WORDS
  }
  return {ptr,idx,info,count:tiles.length}
}
