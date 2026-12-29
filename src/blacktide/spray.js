import {InstancedMesh,Matrix4,SphereGeometry,Vector3,Quaternion} from '../runtime/model-lib.js'
import {MeshStandardNodeMaterial as Material} from '../runtime/shader-lib.js'
import {line,random,smooth} from '../course.js'
import {waves} from './water.js'

// Anchor bursts to the time a physical crest strikes the exposed seawall.
// Each droplet keeps its own launch time and follows a ballistic arc.
const modes=waves.map(([x,z,a,phase])=>[x,z,a,phase,Math.sqrt(9.81*Math.hypot(x,z))])
function crest(x,z,t){
  let h=0
  for(const [kx,kz,a,phase,omega] of modes)h+=a*Math.sin(kx*x+kz*z+phase-t*omega)
  return smooth(.29,.83,h)
}
export function breakers({scene}){
  const geometry=new SphereGeometry(1,5,3)
  const material=new Material({transparent:true,opacity:.6,depthWrite:false,roughness:.36,color:0xdfefea,emissive:0x37484e})
  const spray=new InstancedMesh(geometry,material,2400)
  spray.frustumCulled=false
  spray.name='Wave impact'
  spray.userData.coursePack=true
  scene.add(spray)
  const sites=[],seeds=[],rnd=random(90274)
  for(let s=1581;s<1879;s+=2.9+rnd()*3){
    const row=line(s)
    sites.push({s,x:row.x-3.96,z:row.z,offset:rnd()})
  }
  for(let k=0;k<178;k++)seeds.push([rnd(),rnd(),rnd(),rnd(),rnd()])
  const matrix=new Matrix4(),pos=new Vector3(),rot=new Quaternion(),size=new Vector3()
  return (time,p,camera,quality)=>{
    let n=0
    if(p.s>1440&&p.s<2020)for(const site of sites){
      const d=Math.abs(site.s-p.s)
      if(d>117)continue
      const {x,z,offset}=site
      const period=.68,latest=Math.floor((time-offset)/period)*period+offset
      for(const start of [latest,latest-period]){
        const power=crest(x,z,start)
        if(power<.045)continue
        const age=time-start,scale=(quality==='Speed'?.4:1)*(1-.69*smooth(22,108,d))
        const count=Math.floor(power*scale*seeds.length)
        for(let i=0;i<count&&n<spray.instanceMatrix.count;i++){
          const [a,b,c,h,f]=seeds[i],t=age-a*.28
          if(t<0)continue
          const v=(2.1+4.4*b)*power
          const y=.44+(v-4.905*t)*t
          if(y<.26)continue
          const r=(.012+.036*f*f)*(1.12-.67*t)
          pos.set(x+(c*4.9-1.6)*t,y,z+(h-.5)*(3.1+t*1.6)+.54*t)
          rot.set(0,0,(.54-c)*.55,1).normalize()
          size.set(r,r*(1+.37*Math.abs(v-9.81*t)),r)
          spray.setMatrixAt(n++,matrix.compose(pos,rot,size))
        }
      }
    }
    spray.visible=n>0
    spray.count=n
    if(n){spray.instanceMatrix.clearUpdateRanges();spray.instanceMatrix.addUpdateRange(0,n*16);spray.instanceMatrix.needsUpdate=true}
  }
}
