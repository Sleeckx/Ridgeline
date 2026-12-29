import {Matrix4,Quaternion,SphereGeometry,Vector3,DynamicDrawUsage} from './model-lib.js'
import {MeshStandardNodeMaterial as Material} from './shader-lib.js'
import {instances,commit} from './wildlife-model.js'
import {random,smooth} from '../course.js'

const {abs,floor,hypot,max,min,sin,sqrt}=Math
const gravity=9.81,cell=48,reach=165
const key=(i,j)=>i*65536+j

// Select the swell delivering the largest horizontal impulse into each
// face. Flat beaches run up instead of throwing water back into the air.
function impactSites(waves,field){
  const bins=new Map()
  for(const {x,z,nx,nz,slope=0} of field.contacts){
    const steep=1-smooth(.25,1.65,abs(slope))
    if(!steep||field.sample(x+nx*1.6,z+nz*1.6).distance<.92)continue
    let best=0,arrival,period
    for(const mode of waves){
      const impulse=-mode.speed*(mode.dx*nx+mode.dz*nz)
      if(impulse<=best)continue
      // An incoming crest must have an unobstructed approach.
      if(field.sample(x-2.6*mode.dx,z-2.6*mode.dz).distance<.8)continue
      best=impulse
      period=2*Math.PI/mode.omega
      // The leading slope hits just before the peak of the sine wave.
      arrival=(mode.kx*x+mode.kz*z+mode.phase-2.03)/mode.omega
    }
    if(!best)continue
    const id=key(floor(x/cell),floor(z/cell))
    if(!bins.has(id))bins.set(id,[])
    const seed=Math.imul(Math.round(x*101),73)^Math.imul(Math.round(z*101),211)
    bins.get(id).push({x,z,nx,nz,steep,arrival,period,seed})
  }
  return bins
}

// At impact the incident normal velocity drives the jet. The alongshore
// component carries it around the rock. Cache once per crest, keyed by
// absolute time so a camera cut or replay seek preserves every trajectory.
function impact(site,cycle,waves){
  const {x,z,nx,nz,arrival,period}=site
  const start=arrival+cycle*period
  let h=0,u=0,v=0
  for(const {kx,kz,phase,omega,a,dx,dz,speed} of waves){
    const wave=sin(kx*x+kz*z+phase-start*omega)
    h+=a*wave
    u+=speed*wave*dx
    v+=speed*wave*dz
  }
  const inward=-(nx*u+nz*v)
  site.cycle=cycle
  site.strength=site.steep*smooth(.16,.88,h)*smooth(.18,1.22,inward)
  site.along=nx*v-nz*u
  site.height=max(0,h)
}

export function surfSpray({scene},spectrum,field){
  const waves=spectrum.map(([kx,kz,a,phase])=>{
    const k=hypot(kx,kz),omega=sqrt(gravity*k)
    return {kx,kz,a,phase,omega,dx:kx/k,dz:kz/k,speed:a*omega}
  })
  const bins=impactSites(waves,field)
  const material=new Material({transparent:true,opacity:.46,depthWrite:false,
    roughness:.37,color:0xd9eef3,emissive:0x26373d})
  const mesh=instances(scene,'Breaking surf',new SphereGeometry(1,5,3),material,3072,false)
  mesh.userData.coursePack=true
  mesh.layers.enable(1)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  const rnd=random(77411),drops=Array.from({length:256},()=>({
    lag:rnd()*.32,along:rnd()-.5,spread:rnd()*2-1,up:.57+1.04*rnd(),
    rebound:.32+1.76*rnd(),radius:.012+.05*rnd()**2
  }))
  const pos=new Vector3(),axis=new Vector3(),up=new Vector3(0,1,0)
  const scale=new Vector3(),rot=new Quaternion(),matrix=new Matrix4()
  return (time,p,camera,quality)=>{
    const eye=camera.position
    let count=0
    const near=floor((eye.z-reach)/cell),far=floor((eye.z+reach)/cell)
    const west=floor((eye.x-reach)/cell),east=floor((eye.x+reach)/cell)
    for(let i=west;i<=east;i++)for(let j=near;j<=far;j++){
      const sites=bins.get(key(i,j))
      if(!sites)continue
      for(const site of sites){
        const {x,z,nx,nz,arrival,period}=site
        const d2=(x-eye.x)**2+(z-eye.z)**2+(field.level-eye.y)**2
        if(d2>=reach*reach)continue
        const cycle=floor((time-arrival)/period)
        const age=time-(arrival+cycle*period)
        if(age>2.2)continue
        if(site.cycle!==cycle)impact(site,cycle,waves)
        const power=site.strength
        if(power<.04)continue
        const d=sqrt(d2),fade=1-smooth(105,reach,d)
        const size=sqrt(power)*fade
        const jet=sqrt(2*gravity*min(1.35,site.height))*sqrt(power)
        // Fractional density thins distant, subpixel spray smoothly.
        const total=(quality==='Speed'?24:68)*power/(1+d2/1521)
        for(let l=0;l<total&&count<mesh.instanceMatrix.count;l++){
          const drop=drops[(site.seed+cycle*73+l)&255],t=age-drop.lag
          if(t<=0)continue
          const vy=jet*drop.up
          const h=site.height*.28+(vy-.5*gravity*t)*t
          if(h<=0)continue
          const along=site.along+drop.spread*1.32
          const vx=nx*drop.rebound-nz*along,vz=nz*drop.rebound+nx*along
          pos.set(x+.11*nx-drop.along*nz+vx*t,field.level+h,z+.11*nz+drop.along*nx+vz*t)
          // Stretch along instantaneous velocity and thin as the jet breaks up.
          const radius=drop.radius*size*(1-.38*t)*smooth(0,.14,h)*smooth(0,.06,t)*min(1,total-l)
          axis.set(vx,vy-gravity*t,vz)
          scale.set(radius,radius*(1+.34*axis.length()),radius)
          rot.setFromUnitVectors(up,axis.normalize())
          mesh.setMatrixAt(count++,matrix.compose(pos,rot,scale))
        }
      }
    }
    commit(mesh,count)
  }
}
