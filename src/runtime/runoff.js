import {solveFlow} from './flow.js'
import {smooth,mix} from '../course.js'

const {abs,sin,max,min,ceil}=Math

// Sample the exact two triangles in a terrain cell. The analytic shoulder
// can be several centimetres underneath a coarse portable triangle.
export function groundSampler(readRow,step){
  const rows=new Map()
  function row(s){
    if(!rows.has(s))rows.set(s,readRow(s))
    return rows.get(s)
  }
  return (s,q,fromBank=false)=>{
    const s0=Math.floor(s/step)*step,t=(s-s0)/step
    const a=row(s0),b=row(s0+step)
    const offset=r=>fromBank?-1+q/r.w:q
    const x=offset(a),y=offset(b)
    let i=0
    while(i+2<a.columns&&x>a.drain[4*(i+1)])i++
    const frac=(r,u)=>(u-r.drain[4*i])/(r.drain[4*i+4]-r.drain[4*i])
    const f=mix(frac(a,x),frac(b,y),t)
    return [0,1,2].map(j=>{
      const k=i*3+j
      return (1-max(f,t))*a.xyz[k]+max(0,f-t)*a.xyz[k+3]+
        min(f,t)*b.xyz[k+3]+max(0,t-f)*b.xyz[k]
    })
  }
}

// A contiguous sheet from the plunge line to below the receiving surface.
// Follow the bed downhill. Sweep upstream from the outlet so low spots
// fill to their spill level and cannot make the current climb out of a rut.
export function addChannel(batch,path,ground,portable,rock,impacts){
  const {landing:[mouth,lip],crossing:[ford,skew],end,width,exit}=path
  const start=lip+.33,cols=portable?18:32,rows=ceil((start-end)*(portable?22:38))
  const dx=width*2/cols,dz=(start-end)*3.5/rows
  const bed=new Float64Array((cols+1)*(rows+1)),feed=new Float64Array(bed.length)
  const points=[],offset=batch.xyz.length/3
  for(let j=rows;j>=0;j--){
    const q=mix(start,end,j/rows),fan=smooth(1,lip,q),spill=smooth(1.02,1.65,-q)
    const station=mix(mix(ford+skew*q,mouth,fan),exit,spill)
    const spread=width*(1+.085*sin(6.7*q+ford)+.058*sin(15*q))*(1+fan*1.35+spill*.56)
    for(let i=0;i<=cols;i++){
      const side=2*i/cols-1,k=j*(cols+1)+i
      const s=station+side*spread+.074*sin(8*q+ford)+.035*sin(18*q+side)
      const xyz=ground(s,q)
      const stone=rock(xyz[0],xyz[2])
      bed[k]=max(stone,xyz[1])
      if(j===0)feed[i]=dx*.018*(1-side*side)
      if(fan>.4){
        let near=Infinity
        for(const [x,,z] of impacts)near=min(near,(x-xyz[0])**2+(z-xyz[2])**2)
        // The narrow impact footprint feeds the facing side of a rock
        // even when an upstream cell above it would drain around the rock.
        feed[k]+=dx*dz*.145*Math.exp(-near/.14)*(1-side*side)
      }
      points[k]={xyz,q,side,fan,spill,across:side*spread*1.73,raised:bed[k]-xyz[1]}
    }
  }
  const {level,flux,speed,lateral}=solveFlow(bed,cols+1,dx,dz,feed)
  const travel=new Float64Array(rows+1),fall=new Float64Array(cols+1)
  const velocity=new Float64Array(cols+1)
  for(let j=0;j<=rows;j++){
    let total=0,momentum=0
    for(let i=0;i<=cols;i++){
      const k=j*(cols+1)+i,p=points[k],{xyz,side,fan,spill,q}=p
      const turbulence=max(fan,spill)
      const depth=min(.11,flux[k]/(dx*max(.35,speed[k])))
      const white=smooth(1.05,2.4,speed[k])+.48*abs(lateral[k])
      const wet=smooth(.001,.021,flux[k]/dx)
      const bank=smooth(.69,1,abs(side))
      // Bury the edge on the dry side of a boulder. Water on the
      // upstream side pools against it, or runs over it if overtopped.
      // Water accelerates away from the convex lip as it drops
      // into the receiving pool. Include clearance for wave crests.
      const height=level[k]+.023+.35*depth+.019*turbulence+.033*fan+.056*smooth(1.07,1.34,-q)
      xyz[1]=mix(xyz[1]-.02,height,p.raised>.025?wet:1)
      // A stream leaving a ledge follows a ballistic arc until its
      // next collision. It cannot turn a right angle at a cliff edge.
      const prev=points[k-cols-1]
      if(prev&&(fall[i]||prev.raised>.06)&&prev.opacity>.12){
        const dist=Math.hypot(xyz[0]-prev.xyz[0],xyz[2]-prev.xyz[2])
        if(!fall[i])velocity[i]=max(.82,min(1.76,speed[k-cols-1]))
        const dt=dist/velocity[i]
        const y=prev.xyz[1]-9.81*dt*(fall[i]+dt*.5)
        if(y>xyz[1]){
          xyz[1]=y
          fall[i]+=dt
        }else fall[i]=0
      }else fall[i]=0
      p.foam=min(1,.068+.55*fan+.49*white+.19*spill+.038*sin(12*q+4*side)+fall[i])
      p.opacity=(.71+.21*turbulence)*(1-bank)*smooth(0,.27,start-q)
        *(p.raised>.025?wet:.66+.34*wet)
      if(fall[i]){
        const sheet=smooth(.001,.057,flux[k]/dx)
        p.opacity=max(p.opacity*(.54+.43*sheet),prev.opacity*.83)
        p.foam*=.52+.43*sheet
      }
      p.across-=lateral[k]*.14
      total+=flux[k]
      momentum+=speed[k]*flux[k]
    }
    if(j)travel[j]=travel[j-1]+dz*.55/max(.68,momentum/total)
  }
  batch.grid(cols,rows,(u,v)=>{
    const p=points[Math.round(v*rows)*(cols+1)+Math.round(u*cols)]
    return batch.write(p.xyz,p.across,travel[Math.round(v*rows)],p.opacity,p.foam,2.4)
  })
  return {source:path.source,branch:path.branch,offset,columns:cols+1,rows:rows+1,outlet:path.outlet}
}
