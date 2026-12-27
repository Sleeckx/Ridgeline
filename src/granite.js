import * as T from 'three/webgpu'
import {random,clamp,smooth,mix} from './course.js'
const {abs,min,max,sin,cos,sqrt,floor,PI}=Math
const TAU=2*PI
// Weld a subdivided cube before weathering it. Intersections of mineral planes
// form the angular faces. Parallel joints are cut into the silhouette itself.
function quarry(variant,lod){
  const next=random(893193+702*variant),rand=()=>next()*2-1
  const joint=.21+rand()*.16,tilt=rand()*.47,angle=rand()*PI,shift=next()*5.17
  const planes=[]
  for(let i=0;i<11;i++){
    const a=angle+i*2.399,y=rand()*.87,r=sqrt(1-y*y)
    planes.push([cos(a)*r,y,sin(a)*r,.79+.21*next()])
  }
  const axes=[.90+next()*.15,.74+next()*.17,.89+next()*.19]
  const grid=[12,6,2][lod],points=[],index=[],colors=[],st=[],dict=new Map(),faces=[]
  function sample(X,Y,Z){
    const key=(X+grid)*4096+(Y+grid)*64+Z+grid
    if(dict.has(key))return dict.get(key)
    const n=1/sqrt(X*X+Y*Y+Z*Z)
    let x=X*n,y=Y*n,z=Z*n
    let extent=max(abs(x)/axes[0],abs(y)/axes[1],abs(z)/axes[2])
    for(const [a,b,c,h] of planes)extent=max(extent,(a*x+b*y+c*z)/h)
    const radius=1/(.92*extent+.08)
    x*=radius;y*=radius;z*=radius
    const stripe=y+x*tilt+z*joint+.075*sin(x*3.1+z*3.3+shift)
    const chip=sin(stripe*9.38+shift)
    const fracture=(1-smooth(.007,.16,abs(chip)))*(.036+.056*max(0,sin(x*9-z*5)))
    const shear=sin(stripe*12.7-shift)
    const grain=.047*sin(x*5+z*4.3+shift)*cos(y*6.4+z*3.1)
      +.033*cos(x*9.3-z*7.1+y*4.7+angle)+.014*cos(z*24-x*17+y*12)
    const k=1+grain-fracture
    x=x*k+tilt*.12*y+.043*shear
    y=y*k-.027*chip+.066*x+.054*z
    z=z*k+.024*shear
    const id=points.length/3
    points.push(x,y,z);dict.set(key,id)
    const ao=(.24+.76*smooth(-.32,.42,y))*(1-fracture*4.83)*(.947+.053*shear)
    colors.push(ao,ao*.983,ao*.974)
    st.push((abs(x)>.73?z:x)*.52,(abs(y)>.56?z:y)*.52)
    return id
  }
  for(let face=0;face<6;face++){
    const axis=face%3,sign=face<3?1:-1
    const ring=[]
    faces.push(ring)
    for(let j=0;j<=grid;j++)for(let i=0;i<=grid;i++){
      const coords=[0,0,0]
      coords[axis]=sign*grid
      coords[(axis+1)%3]=(2*i-grid)*sign
      coords[(axis+2)%3]=2*j-grid
      const k=ring.push(sample(...coords))-1
      if(i&&j){
        const a=ring[k-grid-2],b=ring[k-grid-1],c=ring[k],d=ring[k-1]
        if((i+j)%2)index.push(a,b,d,b,c,d)
        else index.push(a,b,c,a,c,d)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(st,2))
  geometry.setIndex(index);geometry.computeVertexNormals();geometry.computeBoundingSphere()
  return {geometry,faces,grid}
}

// Each 2x2 face is subdivided to 6x6, then 12x12. The alternating diagonal
// pattern is nested at both ratios. Bake the position, normal and occlusion
// on the parent triangle for every new vertex. At zero weight the finer
// surface is exactly planar within each parent triangle, including at seams.
export function granite(variant,lod){
  const {geometry:rock,grid,faces}=quarry(variant,lod)
  const n=rock.attributes.position.count
  const low=new Float32Array(4*n),normal=new Float32Array(3*n)
  if(lod===2){
    normal.set(rock.attributes.normal.array)
    for(let i=0;i<n;i++){
      for(let k=0;k<3;k++)low[i*4+k]=rock.attributes.position.array[i*3+k]
      low[i*4+3]=rock.attributes.color.getX(i)
    }
  }else{
    const coarse=quarry(variant,lod+1)
    const g=coarse.grid,ratio=grid/g,attrs=coarse.geometry.attributes
    for(let face=0;face<6;face++)for(let j=0;j<=grid;j++)for(let i=0;i<=grid;i++){
      const k=faces[face][j*(grid+1)+i]
      const u=min(floor(i/ratio),g-1),v=min(floor(j/ratio),g-1)
      const x=i/ratio-u,y=j/ratio-v,c=(u+v)%2?max(0,x+y-1):min(x,y)
      const id=v*(g+1)+u,base=coarse.faces[face]
      const a=base[id],b=base[id+1],e=base[id+g+2],d=base[id+g+1]
      const at=(array,l)=>array[3*a+l]*(1-x-y+c)+array[3*b+l]*(x-c)+array[3*e+l]*c+array[3*d+l]*(y-c)
      for(let t=0;t<3;t++){
        low[k*4+t]=at(attrs.position.array,t)
        normal[k*3+t]=at(attrs.normal.array,t)
      }
      low[k*4+3]=at(attrs.color.array,0)
    }
  }
  rock.setAttribute('parentRock',new T.BufferAttribute(low,4))
  rock.setAttribute('parentNormal',new T.BufferAttribute(normal,3))
  return {rock}
}
export function stoneDetail(size){
  // The lowest mesh is the permanent silhouette. Only interior detail
  // converges with distance. A large rock must never grow out of the trail.
  const progress=1+smooth(.048,.116,size)+smooth(.166,.301,size)
  const lod=progress>2?0:progress>1?1:2
  return {lod,density:clamp(progress-2+lod)}
}
