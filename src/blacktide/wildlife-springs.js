import {windSlope} from '../wind.js'
import * as T from '../runtime/model-lib.js'
import {line,pos,smooth,random} from '../course.js'
import {Model,instances,commit,tau} from '../runtime/wildlife-model.js'

// Match the pads cut into the surveyed lava field in terrain.js.
export const vents=[[34,8.5],[123,-6.8],[236,8.4],[331,-6.6],[389,8.4]]
const {sin,cos,abs}=Math
const surface=.177

function caldera(group,stone,water,seed){
  const rand=random(1344+seed)
  const g=new Model(),pool=new Model(),phase=rand()*tau,sides=48
  const radii=[]
  for(let i=0;i<sides;i++){
    const a=i*tau/sides
    radii.push(.95+.059*sin(3*a+phase)+.064*cos(5*a-phase)+.063*rand())
  }
  function ring(model,previous,r,y,jitter,hue){
    const row=[]
    for(let i=0;i<sides;i++){
      const a=i*tau/sides,d=r*radii[i]
      row.push(model.point(d*.88*cos(a),y+jitter*(rand()-.25),d*sin(a),hue,.86+.22*rand()))
    }
    if(previous)model.join(previous,row)
    return row
  }
  // The sinter rim has individual mineral layers and an undercut inner
  // wall. Both bank and water follow the same irregular pool boundary.
  let edge
  for(const [r,y,dh,c] of [[1.48,-.14,.074,0x645039],[1.33,.047,.067,0x925332],
    [1.25,.072,.054,0xbc7436],[1.12,.162,.083,0xebbf55],[1.04,.186,.045,0xf6da85],
    [.97,.245,.073,0xf0dda8],[.89,.23,.05,0xffefcf],[.85,.222,.036,0xe3e6cb],
    [.83,.165,.025,0x7dafa1],[.77,-.03,.024,0x324d49]]){
    edge=ring(g,edge,r,y,dh,c)
  }
  for(let i=0;i<64;i++){
    const a=tau*rand(),r=.95+.41*rand(),l=.029+rand()**2*.134
    const c=[0x443c38,0x706453,0xf0b14f,0xebc77b,0x3e3f44,0x674537][i%6]
    g.oval(r*.91*cos(a),.135-(r-1)*.39,r*sin(a),l*1.14,l*.84,l,c,5,2,.19)
  }
  for(let i=0;i<12;i++){
    const a=rand()*tau,r=.86+.06*rand()
    g.oval(r*.87*cos(a),.17,r*sin(a),.066,.12+rand()*.05,.102,0xf5ebca,5,2,.13)
  }
  edge=null
  for(const [r,c] of [[.88,0xe3fff0],[.8,0x9fe5d6],[.64,0x68cec7],[.49,0x46acad],
    [.26,0x2698a4],[.093,0x197281]]){
    edge=ring(pool,edge,r,surface,0,c)
  }
  pool.join(edge,[pool.point(0,surface,0,0x215b64)])
  const bank=new T.Mesh(g.geometry(true),stone),poolMesh=new T.Mesh(pool.geometry(),water)
  bank.name='Sulfur and silica';poolMesh.name='Hot spring'
  bank.receiveShadow=bank.castShadow=poolMesh.receiveShadow=true
  group.add(bank,poolMesh)
}

// Three curling streams each have a denser core. The conical cross
// sections move with the ascending gas. Opacity falls towards both ends
// and the outer skin so that the sunlit edges dissolve into the sky.
function plume(group,material,phase){
  const sides=9,layers=19,streams=3,shells=2
  const xyz=new Float32Array(streams*shells*layers*sides*3)
  const rgba=[],index=[]
  const cx=[],cz=[]
  for(let i=0;i<sides;i++){cx.push(cos(i*tau/sides));cz.push(sin(i*tau/sides))}
  for(let b=0;b<streams;b++)for(let h=0;h<shells;h++)for(let j=0;j<layers;j++){
    const t=j/(layers-1),base=rgba.length/4
    const opacity=(b?.125:.29)*(h?.36:1)*(1-smooth(.065,1,t))*smooth(0,.1,t)
    for(let i=0;i<sides;i++){
      const light=.9+.07*cz[i]-.07*cx[i]
      rgba.push(.94*light,.987*light,light,opacity)
      if(!j)continue
      const a=base+i,c=base+(i+1)%sides
      index.push(a-sides,a,c,a-sides,c,c-sides)
    }
  }
  const geo=new T.BufferGeometry(),positions=new T.BufferAttribute(xyz,3)
  geo.setAttribute('position',positions)
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  geo.setIndex(index)
  geo.boundingSphere=new T.Sphere(new T.Vector3(4,4,1.5),17)
  const mesh=new T.Mesh(geo,material)
  mesh.name='Geothermal steam'
  group.add(mesh)
  return time=>{
    const height=6.9+1.25*sin(phase)+.4*sin(time*1.3+phase)
    const span=layers*sides*3
    for(let b=0;b<streams;b++){
      const seed=phase+b*2.35
      for(let j=0;j<layers;j++){
        const t=j/(layers-1),y=t*height*(b===0?1:.86)
        const pulse=1.44*y-2.74*time+seed
        const wobble=.36*sin(pulse)+.11*sin(pulse*1.92+.84)
        const along=.225*y+.13*y*y+t*(wobble+sin(time*.61+seed)*.6)
        const drift=t*(1.15*cos(seed+y*.51)+.33*sin(pulse*1.18))
        const x=along-windSlope*drift+.145*sin(seed)
        const z=along*windSlope+drift+.146*cos(seed)
        const width=((b?.058:.105)+(.96+.29*sin(seed))*t+t*t*.57)*(1+.56*wobble)
        const base=(b*shells*layers+j)*sides*3
        for(let i=0;i<sides;i++){
          const a=base+i*3,r=width*(1+.18*sin(2.5*i+.74*pulse))
          const dx=cx[i]*r,dz=cz[i]*r,dy=-dx*(.18+t*.66)-dz*.24
          xyz[a]=x+dx;xyz[a+1]=surface+y+dy;xyz[a+2]=z+dz
          xyz[a+span]=x+dx*1.46;xyz[a+span+1]=surface+y+dy*1.46;xyz[a+span+2]=z+dz*1.46
        }
      }
    }
    positions.needsUpdate=true
  }
}

export function springs(group){
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.71})
  const water=new T.MeshStandardMaterial({vertexColors:true,roughness:.155,metalness:.1,emissive:0x062224})
  const mist=new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false})
  const foam=new T.MeshStandardMaterial({color:0xc2f8e9,roughness:.15,metalness:.17})
  const bubbles=instances(group,'Boiling water',new T.SphereGeometry(1,7,5),foam,90,false)
  const waves=instances(group,'Spring ripples',new T.TorusGeometry(1,.024,4,24).rotateX(-Math.PI/2),foam,28,false)
  const pools=vents.map(([s,u],i)=>{
    const anchor=new T.Group()
    anchor.name='Fumarole '+s
    anchor.position.fromArray(pos(line(s),u))
    caldera(anchor,stone,water,s)
    const flow=plume(anchor,mist,i*1.7)
    group.add(anchor)
    return {s,anchor,flow}
  })
  const matrix=new T.Matrix4()
  return (time,p,camera,quality)=>{
    let pulseCount=0,rippleCount=0
    for(const {s,anchor,flow} of pools){
      const d=s-p.s
      anchor.visible=d> -90&&d<(quality==='Speed'?140:250)
      if(!anchor.visible)continue
      flow(time)
      if(abs(d)>49)continue
      const {x,y,z}=anchor.position
      for(let i=0;i<15;i++){
        const f=(2.65*time+i*.318+s*.57)%1,theta=i*2.4+s
        const r=.37*(.4+.6*sin(8.17*i)**2)
        const width=.018+.024*sin(Math.PI*f)
        const cx=x+r*cos(theta),cz=z+r*sin(theta)
        matrix.makeScale(width,width*.86,width)
        matrix.setPosition(cx,y+surface-.046+.068*sin(Math.PI*f),cz)
        bubbles.setMatrixAt(pulseCount++,matrix)
        if(i>=5)continue
        const phase=(time*.95+.27*i+.46*s)%1,rr=.02+phase*.21
        matrix.makeScale(rr,rr,rr)
        matrix.setPosition(cx,y+surface+.001-.005*phase*phase,cz)
        waves.setMatrixAt(rippleCount++,matrix)
      }
    }
    commit(bubbles,pulseCount)
    commit(waves,rippleCount)
  }
}
