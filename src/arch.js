import {line,mix,smooth,clamp,random} from './course.js'
import {SUN} from './alps.js'

// Sections surveyed across the spur. Each gives lateral position, soffit,
// crest, upstream offset and half-depth. The pillars continue underwater.
// The uphill end is deliberately asymmetric, with a split buttress above it.
export const archRow=line(2250.5)
const profile=[
  [-29,-15,1,-1,6],[-24,-14,5,0,9],[-21,-13,6.6,1,7],[-19,-13,11.3,.3,7],
  [-17,-12,12.6,1.3,6.8],[-15,-12,14.2,2.1,7.3],[-13,-11,15.2,2,6.1],
  [-11.4,-9,16.9,.8,6.4],[-10,-7,15.82,-.7,6.2],[-8.9,1.1,16,-.6,5.25],
  [-8.45,3.55,14.8,-1.7,5.92],[-7.36,5.4,14.1,-.8,5.13],[-6.3,7.6,13.4,.2,4.27],
  [-4.6,8.43,13.86,.52,3.84],[-3.4,8.66,13.29,.34,4.24],[-1.85,9.43,13.07,.23,4.02],
  [-.35,9.96,14.18,.21,4.33],[1.3,9.39,14.37,-.31,4.92],[2.5,9.22,15.8,-.81,5.17],
  [4.23,8.4,16.12,-.63,5.64],[5.3,7.82,18.42,-.33,5.42],[6.56,6.52,18.17,.71,6.28],
  [7.46,4.31,19.87,1.16,7.19],[8.65,2.39,21.32,.81,7.11],[9.28,-2.61,23.41,.17,6.66],
  [10.7,-6.12,24.19,.46,7.6],[12.35,-7.3,23.42,.97,8.16],[13.2,-7,20.56,1.14,8.57],
  [14.4,-6.58,18.27,.13,7.32],[15.92,-7.6,20.14,-1.13,7.6],[18.3,-8.7,20.86,-2.4,8.8],
  [20.45,-8,17.4,-1.9,9.21],[24.4,-8,15.63,-1.4,10.43],[29,-9,11.2,-1.3,11.42],
  [34,-10,8.63,.66,9.74],[42,-12,1.6,.6,6.18]
]
const {sin,cos,abs,max,min,hypot,floor}=Math
export function archPoint(x,y,z){
  const r=archRow
  return [r.x+r.c*x-r.n*z,r.h+y+r.bank*x,r.z+r.n*x+r.c*z]
}
function bedrock(x,h,z){
  // Continuous tilted seams. The wide surface planes end in darker
  // re-entrant joints. The upper surface gathers soil in sheltered pockets.
  const layer=h*.64-x*.143+.15*sin(.89*x+.37*z)+.115*sin(.53*h-.63*x)
  const joint=x*.69+z*.13-.194*h+.15*cos(h*.87)
  const k=sin(layer*3.14),q=sin(joint*2.7)
  const crack=1-smooth(.026,.29,min(abs(k),abs(q)*1.21))
  const slab=clamp(1.94*k,-1,1)*.178+clamp(1.68*q,-1,1)*.257
  const fault=.16*sin(1.82*x+1.11*h)+.109*cos(3.13*x-.38*h)+.08*sin(x*6.41+h*3.8)
  const edge=.32*sin(x*.72-h*.31)+.17*cos(h*1.14+x*.09)
  return [edge+slab+fault-.295*crack,crack]
}
export function archMesh(portable){
  const across=portable?2:3,layers=portable?16:23,cap=portable?7:10
  const stride=2*(layers+cap),last=(profile.length-1)*across
  const vertices=[],triangles=[],rand=random(41087213)
  for(let i=0;i<=last;i++){
    const j=min(profile.length-2,floor(i/across))
    const [u,base,crest,z,r]=profile[j].map((v,k)=>mix(v,profile[j+1][k],i/across-j))
    const height=crest-base
    const baseLight=.55+.45*smooth(0,7,base)
    for(let k=0;k<stride;k++){
      const way=k%(layers+cap)
      const dir=k<layers+cap?1:-1
      const rim=way>=layers
      const t=rim?(way-layers)/cap:way/layers
      const q=dir===1?(rim?1:t):(rim?0:1-t)
      const v=dir*(rim?1-2*t:1)
      const h=base+q*height
      const [chisel,crack]=bedrock(u,h,z+r*v)
      const edge=abs(v),end=abs(2*q-1)
      const micro=(rand()-.5)*.136
      const thickness=1-.145*end**5+.075*sin(h*.42+.14*u)+.05*cos(.61*h+.73*u)
      const f=u+sin(.73*h+.51*u+.36*z)*.28+.28*chisel+.16*cos(v*5.17+h)+micro
      const w=z+v*(r*thickness+chisel+.64*cos(.27*u+q*4.85)+micro)
      const y=h+(.37*cos(1.33*w+.27*u)+.185*sin(2.71*u-.61*w)+micro)*end+
        chisel*(.43+.56*end)*(q-.5)+.78*(1-edge)*q
      const pos=archPoint(f,y,w)
      // Occlusion at joint bottoms, arch intrados and cap fractures.
      const recess=.46+.54*smooth(.0,.54,edge)
      const escape=mix(recess*baseLight,1,smooth(.012,.63,q))
      const patina=.87+.13*cos(y*1.83-f*.41)+.078*sin(w*.57+y*.6)
      const ledge=1-smooth(.16,.33,abs(q-.81-.074*sin(u*1.04)))
      const seam=1-smooth(.022,.086,abs(q-.61-.072*sin(u*.53)-.046*cos(.81*u)))
      const visibility=(1-.59*crack)*escape*patina*smooth(-4,2,y)*(1-.48*seam)
      const turf=clamp(.27+.66*cos(u*1.42+y*.47)+.41*sin(u*4.3+y))
        *max(ledge*.68,smooth(.87,.98,q))
      vertices.push({pos,visibility,turf,lip:k===layers})
      if(i){
        const a=(i-1)*stride+k,b=a+stride,c=i*stride+(k+1)%stride
        triangles.push(a,b,c,a,c,c-stride)
      }
    }
  }
  return {vertices,triangles}
}
export function buildArch(batch,grass,portable){
  const {vertices,triangles}=archMesh(portable)
  const v=vertices.map(q=>q.pos)
  const sun=SUN
  // Bake directional diffuse light on each irregular face. Share normals
  // for the mineral projections so texture seams do not mark the joints.
  const normals=vertices.map(()=>[0,0,0])
  for(let i=0;i<triangles.length;i+=3){
    const a=triangles[i],b=triangles[i+1],c=triangles[i+2]
    const [x,y,z]=v[b].map((e,j)=>e-v[a][j]),[f,g,h]=v[c].map((e,j)=>e-v[a][j])
    const face=[y*h-z*g,z*f-x*h,x*g-y*f]
    for(const k of [a,b,c])for(let n=0;n<3;n++)normals[k][n]+=face[n]
  }
  const rand=random(889061)
  for(let i=0;i<vertices.length;i++){
    const {pos,visibility,turf,lip}=vertices[i]
    const n=normals[i],length=max(.001,hypot(...n)),up=n[1]/length
    const direct=clamp((n[0]*sun[0]+n[1]*sun[1]+n[2]*sun[2])/length)
    const sky=.47+.31*up
    const [x,y,z]=pos
    const pale=.83+.17*sin(y*1.63-x*.46+cos(z))
    const shade=[(sky*.84+direct*2.39)*pale,sky*.97+direct*1.52,sky*1.09+direct*.71]
    const moss=[.32,.52,.09]
    batch.point(pos,x*.219,z*.197,shade.map((k,j)=>mix(k,moss[j],turf)*visibility))
    if(turf>.31&&lip){
      // Tufts attach to the actual lip vertices on either quality tier.
      // Cross the cards at the root and let the existing wind bend the tips.
      const h=.27+rand()*.53
      for(let j=0;j<2;j++){
        const a=archRow.a+j*1.41+rand()*.28
        const dx=h*cos(a),dz=h*sin(a)
        const stem=(k,b)=>[x+k*dx,y+h*b,z+k*dz]
        grass.quad(stem(-1,-.4),stem(1,-.4),stem(1,1),stem(-1,1),
          [.17,.19,.09],[.502,.506,.999,.996],[1.33,1.08,.67])
      }
    }
  }
  for(const k of triangles)batch.idx.push(k)
}
