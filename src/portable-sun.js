import {windSlope} from './wind.js'

// Orthographic sunlight for the portable renderer. The low byte in material
// 15 is direct visibility. The other byte belongs to contact and wetness.
// Keep the map fixed to world texels so sub-pixel camera motion cannot move it.
const {abs,ceil,floor,min,max,sin} = Math
const length = 8, density = 7
const reach = distance => max(0,min(1,(32-distance)/9,(distance+8)/3))

function lightSpace([x,y,z]) {
  const horizontal = Math.hypot(x,z)
  const a = horizontal ? z/horizontal : 1, b = horizontal ? -x/horizontal : 0
  return {
    u:(X,Y,Z) => (a*X+b*Z)*density,
    v:(X,Y,Z) => (b*y*X+horizontal*Y-a*y*Z)*density,
    d:(X,Y,Z) => x*X+y*Y+z*Z
  }
}

// Convert the road's actual triangle chart to receiver positions. This
// preserves the slopes, bank and compressed shoulders of each 80 m slab.
function receivers(geometry,offset,start,width,height,light) {
  const {position,color} = geometry.attributes, columns = geometry.userData.columns
  const p = position.array, uv = color.array
  const points = new Float32Array((length*8+4)*120*5)
  let count=0, left=Infinity, top=Infinity, right=-Infinity, bottom=-Infinity
  let near=Infinity, far=-Infinity
  const first = offset*columns
  const center=(floor(uv[first*3+1]*11)+.5)*(width-1)/11
  for(let row=first;row<first+length*columns;row+=columns) {
    const y0=uv[3*row+2]*(height-1), y1=uv[3*(row+columns)+2]*(height-1)
    // Extend outer section rows by one sample for the bilinear footprint.
    const begin = row===0 ? ceil(y0) : floor(y0)
    const end = row+2*columns===p.length/3 ? floor(y1) : floor(y1)+1
    for(let j=0;j<columns-1;j++){
      const i=(row+j)*3, k=i+columns*3
      const x0=uv[i+1]*(width-1), x1=uv[i+4]*(width-1)
      if(x1<=x0)continue
      for(let y=begin;y>=end;y--){
        const v=(y-y0)/(y1-y0)
        const lo=x0+v*(uv[k+1]*(width-1)-x0)
        const hi=x1+v*(uv[k+4]*(width-1)-x1)
        for(let x=max(ceil(lo),ceil(center-59));x<min(hi,center+59);x++){
          const u=(x-lo)/(hi-lo)
          // The diagonal of the game's road quads runs bottom-left to top-right.
          const f=min(u,v)
          const a=1-max(u,v), b=u-f, c=v-f
          const X=p[i]*a+p[i+3]*b+p[k]*c+p[k+3]*f
          const Y=p[i+1]*a+p[i+4]*b+p[k+1]*c+p[k+4]*f
          const Z=p[i+2]*a+p[i+5]*b+p[k+2]*c+p[k+5]*f
          const s=light.u(X,Y,Z), t=light.v(X,Y,Z), d=light.d(X,Y,Z)
          left=min(left,s);right=max(right,s);top=min(top,t);bottom=max(bottom,t)
          near=min(near,d);far=max(far,d)
          points[count++]=y*width+x
          points[count++]=s
          points[count++]=t
          points[count++]=d
          points[count++]=start+(row-first)/columns+v
        }
      }
    }
  }
  left=floor(left)-2
  top=floor(top)-2
  return {points,count,left,top,w:ceil(right)-left+3,h:ceil(bottom)-top+3,near,far}
}

// Use the same physical seam weight as the raster vertex pass even when
// the print is mirrored. Strength includes the steady .36 breeze.
const bendThreshold=Math.fround(.001)
export function windVertex(x,y,z,m,flag,time,strength,out,grass=false) {
  if(m>bendThreshold){
    const amount=m*strength
    const phase=.28*(x+windSlope*z)-1.87*time
    const gust=sin(phase)+.48*sin(.57*phase-1.3*time)
    if(flag){
      const wave=(sin(8.7*m-5.4*time+1.83*y)+.36*sin(17.1*m-8.2*time-2.4*y))*m
      const along=.035*gust, cross=.078*wave+.018*gust
      x+=(along-windSlope*cross)*amount
      y+=.025*wave*amount
      z+=(windSlope*along+cross)*amount
    }else{
      const sway=.81*(grass?.062:.143)*amount*gust
      x+=sway
      z+=windSlope*sway
    }
  }
  out[0]=x;out[1]=y;out[2]=z
  return out
}
const bent=new Float64Array(3)

// Depth in the sun's direction increases towards the light. Resolve opacity
// before the depth write so daylight passes between individual branches.
function draw(mesh,matrix,alpha,frame,patch,light,depth,scratch) {
  const {position,uv,bend}=mesh.geometry.attributes
  const p=position.array, t=uv?.array, indices=mesh.geometry.index.array
  const {left,top,w,h}=patch
  const time=frame.time, wind=(frame.wind[0]+.36)
  const flag=mesh.material.name==='flag', foliage=mesh.material.name==='bough'
  const grass=mesh.material.name==='grass',moving=flag||foliage||grass
  for(let i=0;i<p.length;i+=3) {
    let x=p[i],y=p[i+1],z=p[i+2]
    if(matrix){
      x=p[i]*matrix[0]+p[i+2]*matrix[8]+matrix[12]
      y=y*matrix[5]+matrix[13]
      z=p[i]*matrix[2]+p[i+2]*matrix[10]+matrix[14]
    }
    // Same gust and fabric motion as the software vertex pass.
    if(moving && bend) {
      windVertex(x,y,z,bend.array[i/3],flag,time,wind,bent,grass)
      x=bent[0];y=bent[1];z=bent[2]
    }
    scratch[i]=light.u(x,y,z)-left
    scratch[i+1]=light.v(x,y,z)-top
    scratch[i+2]=light.d(x,y,z)
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const x0=scratch[a],x1=scratch[b],x2=scratch[c]
    const lo=max(0,ceil(min(x0,x1,x2))),hi=min(w-1,floor(max(x0,x1,x2)))
    if(lo>hi)continue
    const y0=scratch[a+1],y1=scratch[b+1],y2=scratch[c+1]
    const first=max(0,ceil(min(y0,y1,y2))),last=min(h-1,floor(max(y0,y1,y2)))
    if(first>last)continue
    const det=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
    if(abs(det)<.001)continue
    const dx=(y2-y0)/det,dy=(y0-y1)/det
    const z=scratch[a+2],dz1=scratch[b+2]-z,dz2=scratch[c+2]-z
    for(let y=first;y<=last;y++){
      let f=(lo-x0)*dx+(y-y0)*(x0-x2)/det,g=(lo-x0)*dy+(y-y0)*(x1-x0)/det
      for(let x=lo;x<=hi;x++,f+=dx,g+=dy){
        if(f<0||g<0||f+g>1)continue
        const k=y*w+x, d=z+f*dz1+g*dz2
        if(depth[k]>=d)continue
        if(alpha){
          const q=indices[i]*2,r=indices[i+1]*2,s=indices[i+2]*2
          const u=t[q]*(1-f-g)+t[r]*f+t[s]*g
          const v=t[q+1]*(1-f-g)+t[r+1]*f+t[s+1]*g
          const texel=floor(u*(alpha.w-1))+alpha.w*floor((1-v)*(alpha.h-1))
          if(alpha.data[texel*4+3]<(foliage?96:102))continue
        }
        depth[k]=d
      }
    }
  }
}

// Bilinearly filter comparisons, never raw depths. This preserves holes
// between needles or gallery supports while softening individual texels.
function shadow(depth,w,x,y,d) {
  const p=floor(x)+floor(y)*w, f=x-floor(x), g=y-floor(y)
  const a=(depth[p]>d)*(1-f)+(depth[p+1]>d)*f
  const b=(depth[p+w]>d)*(1-f)+(depth[p+w+1]>d)*f
  return a+(b-a)*g
}

function resolve(patch,depth,atlas,station,filming) {
  const {w,left,top}=patch
  for(const {points,count} of patch.tiles)for(let i=0;i<count;i+=5) {
    const x=points[i+1]-left,y=points[i+2]-top,d=points[i+3]+.042
    const distance=points[i+4]-station
    const hits=shadow(depth,w,x,y,d)*reach(filming?abs(distance):distance)
    const k=points[i]
    atlas[k]=(atlas[k]&0xff00)|Math.round(255*(1-hits))
  }
}

// The planks use a separate material. Restore each vertex from its source
// colour every frame, then attenuate it by this frame's projected coverage.
function deckLight(mesh,vertices,frame,patch,light,depth) {
  const {position,color}=mesh.geometry.attributes
  const {w,h,left,top}=patch, p=position.array
  for(let i=0,j=0;i<p.length;i+=3,j+=10) {
    const x=p[i],y=p[i+1],z=p[i+2]
    const u=light.u(x,y,z)-left,v=light.v(x,y,z)-top
    const fade=reach(Math.hypot(x-frame.bikeContact[0],z-frame.bikeContact[1]))
    const hits=fade && u>=0 && v>=0 && u<w-1 && v<h-1
      ? shadow(depth,w,u,v,light.d(x,y,z)+.07)*fade : 0
    vertices[j+5]=Math.sqrt(color.array[i])*(1-.59*hits)
    vertices[j+6]=Math.sqrt(color.array[i+1])*(1-.47*hits)
    vertices[j+7]=Math.sqrt(color.array[i+2])*(1-.32*hits)
  }
}

export function portableSun(createCanvas) {
  const alphaMaps=new WeakMap(), tiles=new Map()
  let scratch=new Float32Array(0), depth=new Float32Array(0), light, direction
  let stands
  function alpha(material) {
    if(!material.alphaTest)return null
    const image=material.map.image
    if(!alphaMaps.has(image)){
      const w=min(384,image.width),h=min(256,image.height)
      const ctx=createCanvas(w,h).getContext('2d',{willReadFrequently:true})
      ctx.drawImage(image,0,0,w,h)
      alphaMaps.set(image,{w,h,data:ctx.getImageData(0,0,w,h).data})
    }
    return alphaMaps.get(image)
  }
  function update(patch,sections,frame,atlas,getVertices) {
    const {w,h,left,top,near,far}=patch
    if(depth.length<w*h)depth=new Float32Array(w*h)
    depth.fill(-Infinity,0,w*h)
    function cast(mesh,matrix) {
      const size=mesh.geometry.attributes.position.array.length
      if(scratch.length<size)scratch=new Float32Array(size)
      draw(mesh,matrix,alpha(mesh.material),frame,patch,light,depth,scratch)
    }
    for(const group of sections){
      if(abs(group.userData.station+40-frame.station)<80)for(const mesh of group.children)
        if(mesh.visible && mesh.name!=='Plank deck' && mesh.material?.name!=='road' && mesh.geometry?.index)cast(mesh)
      // Use the standing section's source instances, including trees just
      // outside the camera frustum whose branches project onto the road.
      for(const prop of group.userData.instances){
        const {x,y,z}=prop.sphere.center,r=prop.radius
        if(r<.17)continue
        const s=light.u(x,y,z)-left,t=light.v(x,y,z)-top,d=light.d(x,y,z)
        if(s< -r*density||s>w+r*density||t< -r*density||t>h+r*density||
           d<near-r||d>far+r+38)continue
        let overlaps=false
        for(const tile of patch.tiles){
          if(s+left+r*density>=tile.left && s+left-r*density<=tile.left+tile.w &&
             t+top+r*density>=tile.top && t+top-r*density<=tile.top+tile.h &&
             d>=tile.near-r && d<=tile.far+r+38){overlaps=true;break}
        }
        if(!overlaps)continue
        const types=stands[prop.variant][prop.tree?prop.profile:1]
        const m=prop.matrix.elements
        if(prop.tree){cast(types.bark,m);cast(types.bough,m)}
        else cast(types.rock,m)
      }
    }
    resolve(patch,depth,atlas,frame.station,frame.cameraView==="drone")
    if(getVertices)for(const group of sections)for(const mesh of group.children){
      if(mesh.name!=='Plank deck')continue
      const vertices=getVertices(mesh)
      if(vertices)deckLight(mesh,vertices,frame,patch,light,depth)
    }
  }
  return (scene,frame,atlas,width,height,getVertices) => {
    const sun=frame.sunVector
    if(!direction||sun.some((v,i)=>v!==direction[i])){
      direction=[...sun];light=lightSpace(sun);tiles.clear()
      for(let i=0;i<atlas.length;i++)atlas[i]|=255
    }
    if(!stands){
      stands=Array.from({length:4},()=>[{}, {}, {}])
      for(const mesh of scene.children.find(o=>o.userData.stands)?.children||[]){
        const {variant,detail}=mesh.userData
        stands[variant][detail][mesh.material.name]=mesh
      }
    }
    const s=frame.station
    const groups=scene.children.filter(g=>g.userData.station!=null && abs(g.userData.station+40-s)<210)
    const center=floor(s/length)*length, first=center-(frame.cameraView==="drone"?4:1)*length
    for(const [start,tile] of tiles)if(start<first||start>center+4*length){
      for(let i=0;i<tile.count;i+=5)atlas[tile.points[i]]|=255
      tiles.delete(start)
    }
    const patch={left:Infinity,top:Infinity,near:Infinity,far:-Infinity,tiles:[]}
    let right=-Infinity,bottom=-Infinity
    for(let start=first;start<=center+4*length;start+=length){
      let tile=tiles.get(start)
      if(!tile){
        const group=groups.find(g=>start>=g.userData.station && start<g.userData.station+80)
        const road=group?.children.find(m=>m.material?.name==='road')
        if(!road)continue
        tile=receivers(road.geometry,start-group.userData.station,start,width,height,light)
        tiles.set(start,tile)
      }
      patch.tiles.push(tile)
      patch.left=min(patch.left,tile.left)
      patch.top=min(patch.top,tile.top)
      patch.near=min(patch.near,tile.near)
      patch.far=max(patch.far,tile.far)
      right=max(right,tile.left+tile.w)
      bottom=max(bottom,tile.top+tile.h)
    }
    // The valley floor can sit far below the deck, so include plank
    // positions explicitly in the orthographic bounds around the crossing.
    if(getVertices)for(const group of groups)for(const mesh of group.children){
      if(mesh.name!=='Plank deck')continue
      const p=mesh.geometry.attributes.position.array
      for(let i=0;i<p.length;i+=3){
        if(!reach(Math.hypot(p[i]-frame.bikeContact[0],p[i+2]-frame.bikeContact[1])))continue
        const u=floor(light.u(p[i],p[i+1],p[i+2])),v=floor(light.v(p[i],p[i+1],p[i+2]))
        patch.left=min(patch.left,u-2);patch.top=min(patch.top,v-2)
        right=max(right,u+3);bottom=max(bottom,v+3)
      }
    }
    patch.w=right-patch.left
    patch.h=bottom-patch.top
    if(patch.tiles.length)update(patch,groups,frame,atlas,getVertices)
  }
}
