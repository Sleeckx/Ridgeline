import {createCanvas,loadImage} from '@napi-rs/canvas'
import {conifer} from '../src/conifers.js'
import {granite} from '../src/granite.js'
import {localInstances} from '../src/stands.js'
import {archMesh,archRow} from '../src/arch.js'
import {SUN_AZIMUTH as sun} from '../src/alps.js'
const {cos,sin,min,max,ceil,floor,abs}=Math
const image=await loadImage('dist/assets/bough.webp')
const w=image.width,h=image.height
const canvas=createCanvas(w,h),ctx=canvas.getContext('2d')
ctx.drawImage(image,0,0)
const alpha=ctx.getImageData(0,0,w,h).data
const models=Array.from({length:4},(_,i)=>({trees:[0,1,2].map(profile=>conifer(i,profile)),...granite(i,1)}))
// Rasterize the same plant and mineral meshes along the sun vector at double
// linear resolution. Drape the result into the banked track chart at export.
export function solarMask(width,height,ppm,project){
  const W=2*width,H=2*height,visibility=new Uint8Array(W*H)
  const X=new Float32Array(8192),Y=new Float32Array(8192),D=new Float32Array(8192)
  function raster(geometry,matrix,r,u,needles,opacity){
    const p=geometry.attributes.position.array,st=geometry.attributes.uv.array,t=geometry.index.array
    if(p.length>3*X.length)throw Error('Shadow caster exceeds scratch space')
    const m=matrix.elements,k=project(r),a=r.a-sun,dx=sin(a)*k,dz=-cos(a)*k
    for(let i=0;i<p.length;i+=3){
      const vx=p[i]*m[0]+p[i+2]*m[8],vz=p[i]*m[2]+p[i+2]*m[10]
      const du=vx*r.c+vz*r.n+u,ds=vx*r.n-vz*r.c
      const dh=m[13]+p[i+1]*m[5]-r.h-r.bank*du-r.gr*ds
      X[i/3]=(36+du+dx*dh)*ppm*2
      Y[i/3]=(81+r.s+ds+dz*dh)*ppm*2
      D[i/3]=dh
    }
    for(let i=0;i<t.length;i+=3){
      const a=t[i],b=t[i+1],c=t[i+2]
      if(max(D[a],D[b],D[c])<-.05)continue
      const x0=X[a],y0=Y[a],x1=X[b],y1=Y[b],x2=X[c],y2=Y[c]
      const left=max(0,ceil(min(x0,x1,x2))),right=min(W-1,floor(max(x0,x1,x2)))
      if(left>right)continue
      const top=max(0,ceil(min(y0,y1,y2))),bottom=min(H-1,floor(max(y0,y1,y2)))
      if(top>bottom)continue
      const det=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
      if(abs(det)<.01)continue
      const q=1/det,du=(y2-y0)*q,dv=(y0-y1)*q
      for(let y=top;y<=bottom;y++){
        let f=(left-x0)*du+(y-y0)*(x0-x2)*q,g=(left-x0)*dv+(y-y0)*(x1-x0)*q
        for(let x=left;x<=right;x++,f+=du,g+=dv){
          if(f<0||g<0||f+g>1)continue
          if(needles){
            const u=st[2*a]*(1-f-g)+st[2*b]*f+st[2*c]*g,v=st[2*a+1]*(1-f-g)+st[2*b+1]*f+st[2*c+1]*g
            if(alpha[4*(floor(u*w)+w*floor((1-v)*h))+3]<112)continue
          }
          const id=y*W+x
          if(opacity>visibility[id])visibility[id]=opacity
        }
      }
    }
  }
  function cast(trees,stones){
    const records=trees.concat(stones)
    localInstances({trees,stones}).forEach(({variant,tree,matrix,profile},i)=>{
      const {r,u,w}=records[i],mesh=models[variant]
      if(tree){
        raster(mesh.trees[profile].bark,matrix,r,u,false,236)
        raster(mesh.trees[profile].bough,matrix,r,u,true,230)
      }else if(w>.075)raster(mesh.rock,matrix,r,u,false,242)
    })
  }
  function composite(ctx){
    // Same geometry as the track, kept in the local frame for projection.
    const {vertices,triangles}=archMesh(false),r=archRow
    const array=vertices.flatMap(({pos:[x,y,z]})=>[x-r.x,y-r.h,z-r.z])
    const geometry={attributes:{position:{array},uv:{}},index:{array:triangles}}
    raster(geometry,{elements:[1,0,0,0,0,1,0,0,0,0,1,0,r.x,r.h,r.z,1]},r,0,false,253)
    const data=ctx.getImageData(0,0,width,height),p=data.data
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const index=(j*width+i)*4,k=2*j*W+i*2
      const sum=visibility[k]+visibility[k+1]+visibility[k+W]+visibility[k+W+1]
      p[index]=p[index]*(1-sum/1020)
    }
    ctx.putImageData(data,0,0)
  }
  return {cast,composite}
}
