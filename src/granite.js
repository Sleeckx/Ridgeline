import * as T from 'three/webgpu'
import {random,clamp,smooth,mix} from './course.js'
const {abs,min,max,sin,cos,sqrt,floor,PI}=Math
const TAU=2*PI
// Weld a subdivided cube before weathering it. Intersections of mineral planes
// form the angular faces. Parallel joints are cut into the silhouette itself.
export function granite(variant,lod){
  const next=random(893193+702*variant),rand=()=>next()*2-1
  const joint=.21+rand()*.16,tilt=rand()*.47,angle=rand()*PI,shift=next()*5.17
  const planes=[]
  for(let i=0;i<11;i++){
    const a=angle+i*2.399,y=rand()*.87,r=sqrt(1-y*y)
    planes.push([cos(a)*r,y,sin(a)*r,.79+.21*next()])
  }
  const axes=[.90+next()*.15,.74+next()*.17,.89+next()*.19]
  const grid=[12,6,2][lod],points=[],index=[],colors=[],st=[],dict=new Map()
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
  return {rock:geometry}
}
