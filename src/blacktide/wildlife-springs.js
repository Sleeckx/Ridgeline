import * as T from '../runtime/model-lib.js'
import {line,pos,random} from '../course.js'
import {Model,instances,commit,tau} from '../runtime/wildlife-model.js'

// Match the pads cut into the surveyed lava field in terrain.js.
export const vents=[[34,8.5],[123,-6.8],[236,8.4],[331,-6.6],[389,8.4]]
const {sin,cos,abs}=Math
const surface=.177

function caldera(group,stone,water,seed){
  const rand=random(1344+seed)
  const g=new Model(),pool=new Model(),phase=rand()*tau,sides=128
  const radii=[]
  for(let i=0;i<sides;i++){
    const a=i*tau/sides
    radii.push(.95+.059*sin(3*a+phase)+.064*cos(5*a-phase)+.021*rand()+.042*sin(11*a+phase)**2)
  }
  function ring(model,previous,r,y,jitter,hue){
    const row=[]
    for(let i=0;i<sides;i++){
      const a=i*tau/sides,d=r*radii[i]
      row.push(model.point(d*.88*cos(a),y+jitter*(rand()*.45+.28*sin(a*8+phase)+.17*sin(a*17)+.08),d*sin(a),hue,.86+.22*rand()))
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
  for(let i=0;i<175;i++){
    const a=tau*rand(),r=.95+.41*rand(),l=.01+rand()**2*.085
    const c=[0x443c38,0x706453,0xf0b14f,0xebc77b,0x3e3f44,0x674537][i%6]
    g.oval(r*.91*cos(a),.135-(r-1)*.39,r*sin(a),l*1.14,l*.84,l,c,8,4,.23)
  }
  for(let i=0;i<28;i++){
    const a=rand()*tau,r=.86+.06*rand()
    g.oval(r*.87*cos(a),.17,r*sin(a),.044,.074+rand()*.044,.068,0xf5ebca,8,3,.18)
  }
  edge=null
  for(const [r,c] of [[.88,0xe3fff0],[.8,0x9fe5d6],[.64,0x68cec7],[.49,0x46acad],
    [.26,0x2698a4],[.093,0x197281]]){
    edge=ring(pool,edge,r,surface,0,c)
  }
  pool.join(edge,[pool.point(0,surface,0,0x215b64)])
  const crust=g.geometry(),uv=[]
  for(let i=0;i<g.points.length;i+=3){
    const x=g.points[i],y=g.points[i+1],z=g.points[i+2]
    uv.push(.5+.264*x+.118*y,.5+.264*z+.153*y)
  }
  crust.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const bank=new T.Mesh(crust,stone),poolMesh=new T.Mesh(pool.geometry(),water)
  bank.name='Sulfur and silica';poolMesh.name='Hot spring'
  bank.receiveShadow=bank.castShadow=poolMesh.receiveShadow=true
  group.add(bank,poolMesh)
  // Use the actual waterline, including the irregular mineral lip, as
  // the emission boundary. Place boiling cells throughout this basin.
  const cells=Array.from({length:6},(_,i)=>{
    const a=phase+i*2.4,r=i===0?.12:.35+.26*rand()
    return [.88*r*cos(a),r*sin(a),.11+.073*rand()]
  })
  return {radii:radii.map(r=>.81*r),aspect:.88,cells}
}

export function springs(group,light,rock){
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.71})
  if(rock){
    stone.map=stone.bumpMap=rock
    stone.bumpScale=.046
    stone.color.setRGB(2.4,2.1,1.82)
  }
  const water=new T.MeshStandardMaterial({vertexColors:true,roughness:.155,metalness:.1,emissive:0x062224})
  const foam=new T.MeshStandardMaterial({color:0x9bd5cb,roughness:.085,metalness:.29})
  const bubbles=instances(group,'Boiling water',new T.SphereGeometry(1,10,7),foam,90,false)
  const waves=instances(group,'Spring ripples',new T.TorusGeometry(1,.042,6,40).rotateX(-Math.PI/2),foam,28,false)
  const pools=vents.map(([s,u])=>{
    const anchor=new T.Group()
    anchor.name='Fumarole '+s
    anchor.position.fromArray(pos(line(s),u))
    const pool=caldera(anchor,stone,water,s)
    // Emit directly from the boiling pool in world space. The atmospheric
    // pass integrates each plume up to the nearest opaque surface.
    if(light){
      const origin=anchor.position.clone()
      origin.y+=surface
      light.steam??=[]
      light.steam.push({origin,...pool})
    }
    group.add(anchor)
    return {s,anchor,cells:pool.cells}
  })
  const matrix=new T.Matrix4()
  return (time,p,camera,quality)=>{
    let pulseCount=0,rippleCount=0
    for(const {s,anchor,cells} of pools){
      const d=s-p.s
      anchor.visible=abs(d)<(quality==='Speed'?140:250)
      if(!anchor.visible)continue
      if(abs(d)>49)continue
      const {x,y,z}=anchor.position
      for(let i=0;i<24;i++){
        const f=(2.65*time+i*.318+s*.57)%1,theta=i*2.4+s
        const [cx0,cz0,radius]=cells[i%cells.length]
        const r=i<cells.length?.008:radius*(.29+.48*sin(8.17*i)**2)
        const width=(.013+.018*sin(Math.PI*f))*(.78+.22*cos(theta))
        const cx=x+cx0+r*cos(theta),cz=z+cz0+r*sin(theta)
        matrix.makeScale(width,width*.83,width)
        matrix.setPosition(cx,y+surface-.026+.032*sin(Math.PI*f),cz)
        bubbles.setMatrixAt(pulseCount++,matrix)
        if(i>=cells.length)continue
        const phase=(time*.95+.27*i+.46*s)%1,rr=.02+phase*radius*1.16
        matrix.makeScale(rr,rr,rr)
        matrix.setPosition(cx,y+surface+.001-.005*phase*phase,cz)
        waves.setMatrixAt(rippleCount++,matrix)
      }
    }
    commit(bubbles,pulseCount)
    commit(waves,rippleCount)
  }
}
