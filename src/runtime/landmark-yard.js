import * as T from './model-lib.js'

export const {sin,cos,hypot,PI,sqrt,abs,min,max}=Math
export const tau=2*PI,sides=[-1,1]
export const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
export const sub=(a,b)=>add(a,b,-1)
export const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
export const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
export const unit=a=>scale(a,1/(hypot(...a)||1))
export const mix=(a,b,k)=>a+(b-a)*k
export const clamp=x=>min(1,max(0,x))
export const curve=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
export function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// The number is a linear tint applied to the material's own painted
// surface. Metalwork and glass are direct sRGB colours.
export const red=['oxide',0xffffff],navy=['navy',0xffffff],salt=['salt',0xffffff]
export const fire=['fire',0xffffff],iron=0x303738,black=0x131b1c,steel=0x878a81
export const rust=0x75351e,umber=0x513423,brass=0xb88144,linen=0xe6d7b6,glass=0x17343a
export const lamp=['lamp',0xffb358],chrome=0xc5c9b8
const ink=new T.Color()

function texture(data,w,h,srgb=false){
  const t=new T.DataTexture(data,w,h,T.RGBAFormat)
  if(srgb)t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.needsUpdate=true
  return t
}

// Periodic, layered salt bloom, pitting, flaking paint and vertical runs.
// A separate, linear tangent normal map follows the flaked paint edges.
function weathered(){
  const n=512,rand=seeded(3819407)
  const palettes=[
    ['oxide',[165,56,31],.91],['navy',[34,62,70],1],
    ['salt',[231,226,207],.22],['fire',[217,59,32],.18]
  ]
  const output=palettes.map(()=>new Uint8Array(n*n*4))
  const bumps=new Float32Array(n*n),normals=new Uint8Array(n*n*4)
  const field=new Float32Array(n*n)
  for(let i=0;i<field.length;i++)field[i]=rand()
  function noise(x,y,sx,sy=sx){
    const u=x*sx,v=y*sy
    const a=u|0,b=v|0,du=u-a,dv=v-b
    const k=du*du*(3-2*du),j=dv*dv*(3-2*dv)
    const i0=b*n,i1=((b+1)%sy)*n,p=(a+1)%sx
    return mix(mix(field[i0+a],field[i0+p],k),mix(field[i1+a],field[i1+p],k),j)
  }
  for(let i=0;i<n*n;i++){
    const x=(i%n)/n,y=(i/n|0)/n
    const broad=noise(x,y,5,4),patch=noise(x,y,14,9)
    const flake=noise(x,y,46,38),grain=noise(x,y,142),fine=rand()
    const drip=noise(x,y,84,3)*.65+noise(x,y,224,6)*.35
    const runoff=clamp((drip-.53)*3.2)
    const mask=.26*broad+.22*patch+.16*flake+.104*grain+.21*drip+.046*fine
    const worn=clamp((mask-.583)*13+runoff*.26)
    const pit=clamp((grain-.78)*5.5)*fine
    const scab=clamp(worn*3+.4*pit)
    const lum=.71+.20*patch+.24*grain+.17*(fine-.5)-.28*pit-.16*runoff
    bumps[i]=.55*(1-scab)+.16*grain+.12*flake+.057*fine-.18*pit
    for(let k=0;k<palettes.length;k++){
      const buf=output[k],base=palettes[k][1],wear=palettes[k][2]
      // Limewash holds salt spotting but has little exposed iron to bleed.
      const f=clamp(k>=2?.87+.088*broad+.081*grain-.046*pit-.03*runoff:lum*.84+.18)
      const rust=clamp(wear*(scab*.63+runoff*.34+worn*.19))
      buf[4*i]=mix(base[0],mix(208,93,worn),rust)*f
      buf[4*i+1]=mix(base[1],mix(97,44,worn),rust)*f
      buf[4*i+2]=mix(base[2],mix(43,27,worn),rust)*f
      buf[4*i+3]=255
    }
  }
  for(let i=0;i<n*n;i++){
    const nx=i%n===n-1?i-n+1:i+1,ny=(i+n)%(n*n)
    const x=(bumps[i]-bumps[nx])*1.9,y=(bumps[i]-bumps[ny])*1.9
    const s=127/sqrt(x*x+y*y+1)
    normals[4*i]=128+x*s;normals[4*i+1]=128+y*s;normals[4*i+2]=128+s;normals[4*i+3]=255
  }
  const normalMap=texture(normals,n,n)
  return Object.fromEntries(palettes.map(([name,,strength],k)=>{
    const map=texture(output[k],n,n,true)
    map.name='Weathered · '+name
    const mat=new T.MeshStandardMaterial({map,normalMap,
      normalScale:new T.Vector2(strength*.79,strength*.79),
      side:T.DoubleSide,roughness:.8,metalness:k<2?.23:.058,vertexColors:true})
    mat.name='Weathered · '+name
    return [name,mat]
  }))
}

export function fittings(){
  const materials=weathered()
  materials.metal=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.58,metalness:.39,vertexColors:true})
  materials.lamp=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,color:new T.Color(2.9,2.4,1.9)})
  return materials
}

const circles=new Map()
function ringAngles(n){
  let angles=circles.get(n)
  if(!angles){
    angles=[]
    for(let i=0;i<=n;i++)angles.push(cos(i*tau/n),sin(i*tau/n))
    circles.set(n,angles)
  }
  return angles
}

// One indexed draw per finish per landmark. No per-bolt objects, material
// clones or world matrices. Coordinates, including the UV axes, are local.
export class Yard{
  constructor(materials,classify=false){
    this.classify=classify
    this.materials=materials
    this.batches=new Map()
  }
  buffer(paint,detail=false){
    const key=Array.isArray(paint)?paint[0]:this.classify&&detail?'hardware':'metal'
    ink.setHex(Array.isArray(paint)?paint[1]:paint)
    let out=this.batches.get(key)
    if(!out){
      out={xyz:[],rgb:[],norm:[],uv:[],ix:[]}
      this.batches.set(key,out)
    }
    return out
  }
  point(b,p,n,u,v,tint=1){
    const i=b.xyz.length/3
    b.xyz.push(...p);b.norm.push(...n);b.uv.push(u,v)
    b.rgb.push(ink.r*tint,ink.g*tint,ink.b*tint)
    return i
  }
  panel(a,b,c,d,paint,tint=1,uv){
    const batch=this.buffer(paint),offset=batch.xyz.length/3
    const n=unit(cross(sub(b,a),sub(c,a)))
    const floor=abs(n[1])>.72,edge=abs(n[0])>abs(n[2])
    if(!n[0]&&!n[1]&&!n[2])return
    const points=d?[a,b,c,d]:[a,b,c]
    for(let i=0;i<points.length;i++){
      const p=points[i],u=uv?uv[i][0]:(floor||!edge?p[0]:p[2])*.133
      const v=uv?uv[i][1]:(floor?p[2]:p[1])*.131
      this.point(batch,p,n,u,v,tint)
    }
    batch.ix.push(offset,offset+1,offset+2)
    if(d)batch.ix.push(offset,offset+2,offset+3)
  }
  tri(a,b,c,paint,tint=1){this.panel(a,b,c,null,paint,tint)}
  beam(a,b,width,height,paint,tint=1){
    const axis=unit(sub(b,a))
    const across=unit(cross(abs(axis[1])>.98?[0,0,1]:[0,1,0],axis))
    const up=cross(axis,across)
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(add(p,across,i*width*.5),up,j*height*.5))
    const A=ring(a),B=ring(b)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      this.panel(A[j],B[j],B[i],A[i],paint,tint)
    }
    this.panel(A[0],A[3],A[2],A[1],paint,tint)
    this.panel(B[0],B[1],B[2],B[3],paint,tint)
  }
  box([x,y,z],w,h,d,c,tint=1){
    this.beam([x,y,z-d*.5],[x,y,z+d*.5],w,h,c,tint)
  }
  // Constant or tapered radii along an arbitrary bent centreline.
  tube(path,r,c,n=8,cap=true){
    const end=path.length-1
    const small=(typeof r==='number'?r:r[0])<.074
    const b=this.buffer(c,small)
    const closed=end>2&&!cap&&hypot(...sub(path[0],path[end]))<1e-5
    const angles=ringAngles(n)
    let up,length=0,previous=0
    for(let i=0;i<=end;i++){
      const p=path[i]
      const dir=closed&&(i===0||i===end)?unit(sub(path[1],path[end-1])):
        unit(sub(path[min(end,i+1)],path[max(0,i-1)]))
      if(!up)up=abs(dir[1])>.95?[1,0,0]:[0,1,0]
      const right=unit(cross(up,dir))
      up=cross(dir,right)
      const radius=typeof r==='number'?r:r[i]
      const first=b.xyz.length/3
      let slope=0
      if(typeof r!=='number'){
        const lo=max(0,i-1),hi=min(end,i+1)
        slope=(r[lo]-r[hi])/(hypot(...sub(path[hi],path[lo]))||1)
      }
      if(i)length+=hypot(...sub(path[i-1],p))
      const here=j=>{
        const norm=add(scale(right,angles[2*j]),up,angles[2*j+1])
        return [add(p,norm,radius),slope?unit(add(norm,dir,slope)):norm]
      }
      for(let j=0;j<=n;j++){
        const [q,norm]=here(j)
        const k=this.point(b,q,norm,j/n*max(.1,radius*tau*.13),length*.13)
        if(i&&j)b.ix.push(previous+j-1,previous+j,k,previous+j-1,k,k-1)
      }
      previous=first
      if(cap&&(i===0||i===end)){
        const axis=i?dir:scale(dir,-1),base=first+n+1
        for(let j=0;j<n;j++){
          const p=(first+j)*3
          b.xyz.push(b.xyz[p],b.xyz[p+1],b.xyz[p+2])
          b.norm.push(...axis)
          b.rgb.push(ink.r,ink.g,ink.b)
          b.uv.push(radius*angles[2*j]*.13,radius*angles[2*j+1]*.13)
        }
        for(let j=1;j<n-1;j++){
          if(i)b.ix.push(base,base+j,base+j+1)
          else b.ix.push(base,base+j+1,base+j)
        }
      }
    }
  }
  rod(a,b,r,c,n=8,r2=r){
    // Fine seams and welded rails terminate in another part. Their tiny
    // hidden end disks otherwise outnumber the facets of the hull.
    this.tube([a,b],r===r2?r:[r,r2],c,n,r>.05||r!==r2)
  }
  wire(a,b,sag,r=.027,c=black,n=13){
    this.tube(curve(n,t=>add(add(a,sub(b,a),t),[0,-4*sag*t*(1-t),0])),r,c,5,false)
  }
  hoop(origin,u,v,r,c,n=24,facets=6){
    this.tube(curve(n,t=>add(add(origin,u,cos(t*tau)),v,sin(t*tau))),r,c,facets,false)
  }
  finish(parent,label,cast=true){
    for(const [key,b] of this.batches){
      const geo=new T.BufferGeometry()
      for(const [name,data,size] of [['position',b.xyz,3],['normal',b.norm,3],['color',b.rgb,3],['uv',b.uv,2]]){
        geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
      }
      geo.setIndex(b.ix)
      geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,this.materials[key==='hardware'?'metal':key])
      if(key==='hardware')mesh.userData.hardware=true
      mesh.name=label+' · '+key
      mesh.receiveShadow=key!=='lamp'
      mesh.castShadow=cast&&mesh.receiveShadow
      parent.add(mesh)
    }
    this.batches.clear()
  }
}
