import {Matrix4} from './model-lib.js'
import {line,LOOKOUT_END} from '../course.js'

const {min,max,ceil,floor,abs,round,sqrt}=Math

// Restrict detail to the navigable coast, including the drone's views.
// Very large tracks can provide their own bounds or lower the density.
function coastBounds(){
  let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
  for(let s=-30;s<=LOOKOUT_END;s+=10){
    const {x,z}=line(s)
    west=min(west,x);east=max(east,x);north=min(north,z);south=max(south,z)
  }
  return [floor(west-298),floor(north-156),ceil(east+258),ceil(south+156)]
}

// Intersect solids with the *horizontal plane*. A top-down height map
// would dam a sea arch, a pier or the space below an overhanging cliff.
export function waterline(root,level,emit){
  root.updateMatrixWorld(true)
  const transform=new Matrix4()
  function slice(geometry,matrix){
    const {position:p}=geometry.attributes
    if(!p)return
    const m=matrix.elements,idx=geometry.index?.array,range=geometry.drawRange
    // A mirrored instance reverses the winding of the transformed triangle.
    const facing=matrix.determinant()<0?-1:1
    const end=min(idx?.length??p.count,range.start+range.count)
    const flat=!m[1]&&!m[9]&&m[5]===1&&m[13]===0
    const y=i=>flat?p.getY(i):m[1]*p.getX(i)+m[5]*p.getY(i)+m[9]*p.getZ(i)+m[13]
    const x=i=>m[0]*p.getX(i)+m[4]*p.getY(i)+m[8]*p.getZ(i)+m[12]
    const z=i=>m[2]*p.getX(i)+m[6]*p.getY(i)+m[10]*p.getZ(i)+m[14]
    for(let i=range.start;i+2<end;i+=3){
      let a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2
      let ha=y(a)-level,hb=y(b)-level,hc=y(c)-level
      const A=ha>0,B=hb>0,C=hc>0
      if(A===B&&B===C)continue
      // Rotate cyclically to put the lone vertex first, preserving winding.
      if(A===B){[a,b,c]=[c,a,b];[ha,hb,hc]=[hc,ha,hb]}
      else if(A===C){[a,b,c]=[b,c,a];[ha,hb,hc]=[hb,hc,ha]}
      const ax=x(a),az=z(a),bx=x(b)-ax,bz=z(b)-az,cx=x(c)-ax,cz=z(c)-az
      const u=ha/(ha-hb),v=ha/(ha-hc)
      const nx=(hb-ha)*cz-(hc-ha)*bz,nz=bx*(hc-ha)-cx*(hb-ha)
      const len=sqrt(nx*nx+nz*nz)
      if(len<1e-10)continue
      emit(ax+bx*u,az+bz*u,ax+cx*v,az+cz*v,facing*nx/len,facing*nz/len,facing*(bz*cx-bx*cz)/len)
    }
  }
  function visit(m){
    if(m.userData.animated||m.userData.water===true)return
    if(m.isMesh&&!m.material.transparent){
      if(m.isInstancedMesh){
        for(let i=0;i<m.count;i++){
          m.getMatrixAt(i,transform)
          slice(m.geometry,transform.premultiply(m.matrixWorld))
        }
      }else slice(m.geometry,m.matrixWorld)
    }
    for(const child of m.children)visit(child)
  }
  visit(root)
}

// Distance, outward normal and bank slope at each point of the tide.
// Use a narrow exact band at the cut, then propagate across the surf zone.
// Only static geometry is surveyed. Wave phase, flow and wetting remain live.
export function shoreField(root,{bounds=coastBounds(),level=0,step=.4,radius=12}={}){
  const [x0,z0,x1,z1]=bounds
  step=max(step,(x1-x0)/8191,(z1-z0)/8191)
  const width=ceil((x1-x0)/step)+1,height=ceil((z1-z0)/step)+1
  const data=new Uint8Array(width*height*4),packed=new Uint32Array(data.buffer)
  packed.fill(0x808080ff)
  const contacts=[],sites=new Set(),scale=step*255/radius
  const lo=new Int32Array(height).fill(width),hi=new Int32Array(height)
  waterline(root,level,(ax,az,bx,bz,nx,nz,slope)=>{
    if(max(ax,bx)<x0||min(ax,bx)>x1||max(az,bz)<z0||min(az,bz)>z1)return
    const dx=bx-ax,dz=bz-az,len=sqrt(dx*dx+dz*dz)
    if(len<1e-6)return
    const n=ceil(len/(step*.72))
    const g=round(127.5+127.5*nx),b=round(127.5+127.5*nz)
    const a=round(127.5+127.5*slope/(1+abs(slope)))
    for(let i=0;i<=n;i++){
      const x=ax+dx*i/n,z=az+dz*i/n
      const u=(x-x0)/step,v=(z-z0)/step
      if(u<1||v<1||u>=width-2||v>=height-2)continue
      const id=floor(x)*65536+floor(z)
      if(!sites.has(id)){
        sites.add(id)
        contacts.push({x,z,nx,nz,slope})
      }
      for(let j=floor(v);j<=floor(v)+1;j++){
        lo[j]=min(lo[j],floor(u));hi[j]=max(hi[j],floor(u)+1)
        for(let k=floor(u);k<=floor(u)+1;k++){
          const q=4*(j*width+k),sx=k-u,sz=j-v
          const t=max(-i/n,min(1-i/n,(sx*dx+sz*dz)*step/(len*len)))
          const d=round(scale*sqrt((sx-t*dx/step)**2+(sz-t*dz/step)**2))
          if(d>=data[q])continue
          data[q]=d;data[q+1]=g;data[q+2]=b;data[q+3]=a
        }
      }
    }
  })
  const reach=ceil(radius/step)+1
  // Round cumulative distances so fractional texel costs don't accumulate
  // into a visible error in the width of the breaker band.
  const length=max(width,height)
  const straight=Uint32Array.from({length},(_,i)=>round(i*scale))
  const diagonal=Uint32Array.from({length:height},(_,j)=>round(j*Math.SQRT2*scale))
  // Two chamfer sweeps. Skip empty rows and deep water altogether.
  for(const sign of [1,-1]){
    for(let j=sign>0?1:height-2;j>0&&j<height-1;j+=sign){
      let left=width,right=0
      for(let l=max(0,j-reach);l<=min(height-1,j+reach);l++){
        left=min(left,lo[l]);right=max(right,hi[l])
      }
      if(right<left)continue
      left=max(1,left-reach);right=min(width-2,right+reach)
      const dz=abs(straight[j]-straight[j-sign]),diag=abs(diagonal[j]-diagonal[j-sign])
      for(let k=sign>0?left:right;k>=left&&k<=right;k+=sign){
        const q=j*width+k,up=q-sign*width
        let nearest=q,d=data[4*q]
        const horizontal=data[4*(q-sign)]+abs(straight[k]-straight[k-sign])
        const vertical=data[4*up]+dz
        const side=data[4*(up-1)]<data[4*(up+1)]?up-1:up+1
        const corner=data[4*side]+diag
        if(horizontal<d){nearest=q-sign;d=horizontal}
        if(vertical<d){nearest=up;d=vertical}
        if(corner<d){nearest=side;d=corner}
        if(nearest!==q){packed[q]=packed[nearest];data[4*q]=d}
      }
    }
  }
  function sample(x,z){
    const i=round((x-x0)/step),j=round((z-z0)/step)
    if(i<0||j<0||i>=width||j>=height)return {distance:radius,nx:0,nz:0,slope:0}
    const q=(j*width+i)*4,s=data[q+3]/127.5-1
    return {distance:data[q]*radius/255,nx:data[q+1]/127.5-1,nz:data[q+2]/127.5-1,slope:s/max(.01,1-abs(s))}
  }
  return {x0,z0,width,height,level,radius,step,data,sample,contacts}
}
