import {windSlope} from '../wind.js'
import * as T from '../runtime/model-lib.js'
import {line,verge,roadHeight,pos,smooth,random} from '../course.js'
import {Model,instances,commit,tau} from '../runtime/wildlife-model.js'
import {springs,vents} from './wildlife-springs.js'
import {gulls} from './wildlife-gulls.js'

const {sin,cos,abs,max}=Math

// A folded blade with a dark sheath, a sunlit ridge and a curved tip.
// Width and thickness taper independently so it holds up from above.
function blade(model,x,y,z,angle,h,reach,w,root,mid,tip,bow=0){
  const c=cos(angle),s=sin(angle)
  function section(at,r,down,paint){
    const u=x+c*reach*at+down,v=z+s*reach*at+down*windSlope,t=y+h*at
    return [model.point(u+c*r*.57,t,v+s*r*.57,paint,1.12),
      model.point(u-s*r,t,v+c*r,paint,.91),model.point(u+s*r,t,v-c*r,paint,.69)]
  }
  const low=section(0,w*.71,0,root),knee=section(.58,w,bow*.23,mid)
  model.join(low,knee)
  model.join(knee,[model.point(x+c*reach*1.41+bow,y+h,z+s*reach*1.41+bow*windSlope,tip)])
}

function tussock(rand,dry){
  const g=new Model()
  const leaves=dry?[0x8e713f,0xbe9652,0xd1ad60,0x948337]:[0x5d782d,0x829c38,0xabb142,0x708731]
  for(let i=0;i<24;i++){
    const a=2.4*i,r=.14*rand(),x=cos(a)*r,z=sin(a)*r
    const l=leaves[i%4],h=.2+.41*rand()-r*.67
    blade(g,x,-.063,z,a,h,.057+.146*rand(),.014+.014*rand(),0x413b1e,l,
      dry||rand()<.25?0xffde90:0xb8c959,h*.38)
  }
  for(let i=0;i<3;i++){
    const x=rand()*.16-.08,z=rand()*.18-.09,h=.36+.23*rand()
    const base=[x,-.02,z],peak=[x+h*.32,h,z+h*.11]
    g.rod(base,peak,.005,.003,dry?0xe1b66b:0x9ca050,3)
    g.rod(peak,[peak[0]+.072,h+.093,peak[2]+.025],.013,0,dry?0xffedb5:0xddc379,4)
  }
  return g.geometry()
}

function blooms(rand,lupine){
  const g=new Model()
  for(let i=0;i<(lupine?3:5);i++){
    const x=.29*cos(i*2.39)*rand(),z=.28*sin(i*2.39)*rand()
    const height=lupine?.55+rand()*.32:.22+rand()*.16
    const a=rand()*tau,dx=height*(.13+.14*cos(a)),dz=height*(.05+.14*sin(a))
    g.rod([x,-.05,z],[x+dx,height,z+dz],.008,.003,0x75943e,3)
    if(lupine){
      // A helical raceme. Deep violet flowers below pale new buds.
      for(let b=0;b<18;b++){
        const f=b/18,l=.55+f*.45,k=.025*(1-.64*f),angle=a+2.4*b
        const hue=b>14?0xd4c4fa:b<6?0x6243b4:i===1?0x805ed0:0x886ae2
        g.oval(x+dx*l+k*cos(angle),height*l,z+dz*l+k*sin(angle),k*1.25,k*1.36,k*1.25,hue,4,1)
      }
    }else{
      const px=x+dx,pz=z+dz
      for(let j=0;j<5;j++){
        const angle=tau*j/5
        g.oval(px+.019*cos(angle),height,pz+.019*sin(angle),.017,.009,.017,
          i<3?0xfffbdf:0xffc937,3,1)
      }
      g.oval(px,height+.006,pz,.014,.013,.014,0xf3a319,4,1)
    }
    const leaves=lupine?7:4,y=lupine?.11:.01
    for(let j=0;j<leaves;j++){
      blade(g,x+dx*y/height,y,z+dz*y/height,tau*j/leaves+a,.08+.08*rand(),
        lupine?.11:.055,.027,0x214832,0x427844,0x85ad45)
    }
  }
  return g.geometry()
}

function scoria(rand){
  const g=new Model()
  for(let i=0;i<5;i++){
    const r=i===0?.12:.025+rand()*.045
    g.oval(i?.45*rand()-.225:0,-.012,i?.4*rand()-.2:0,
      r*1.38,r*.84,r,[0x464448,0x76706a,0x302d31,0x55535a,0x312f30][i],i?4:6,2,.19)
  }
  return g.geometry(true)
}

function meadows(group){
  const rand=random(225570)
  const species=[[],[],[],[],[]]
  function plant(type,s,u,size){
    if(abs(u)<5.48||abs(u)>11.25||s>1557&&s<1903||s>1294&&s<1521||s>952&&s<1018)return
    if(s>2415&&s<2464&&u< -8)return
    if(s<394&&vents.some(([a,b])=>(s-a)**2+(u-b)**2<6.25))return
    const row=line(s),h=verge(row,u)
    if(abs(u)<row.w+.7||h<.28||h<roadHeight(row,-row.w)-2.5)return
    const low=verge(row,u-.18),high=verge(row,u+.18)
    if(abs(h-low)>.25||abs(h-high)>.25)return
    // Fit the patch, including individual pebbles, to the local ground
    // plane. The foliage still grows vertically in world space.
    const across=(high-low)/.36
    const along=(verge(line(s+.2),u)-verge(line(s-.2),u))/.4
    const gx=across*row.c+along*row.n,gz=across*row.n-along*row.c
    const [x,y,z]=pos(row,u,h)
    const angle=type<2?(rand()-.5)*1.3:rand()*tau
    species[type].push({s,x,y:y-.016,z,size,gx,gz,c:cos(angle),n:sin(angle),phase:.28*(x+windSlope*z),seed:rand()*tau})
  }
  // Patch size, species and spacing follow distinct drifts. Black sand
  // is mostly exposed, with marram on the inland dune margin.
  for(let s=-22;s<2525;s+=.72+.77*rand()){
    const side=rand()<.49?-1:1,beach=s>710&&s<1170
    const dist=5.8+rand()**2*(side<0?(s>2340?9:2.6):6.8)
    const patch=sin(.068*s+side*2)+.55*cos(.237*s)+.47*sin(.14*s-side)
    const dry=beach||patch<-.31||s>1910&&s<2020
    if(!beach||(side>0&&dist>7&&rand()<.55)){
      const lush=patch>.36
      for(let i=0;i<(lush?5:3);i++){
        const u=(dist+rand()*1.28-.64)*side
        plant(+dry,s+2.8*rand(),u,.69+.77*rand())
      }
      if(!beach&&rand()<(lush?.36:.12)){
        const flowers=rand()<.56?2:3
        for(let i=0;i<3;i++)plant(flowers,s+2.6*rand(),side*(dist+.7*rand()),.8+.46*rand())
      }
    }
    for(let i=0;i<(beach?5:2);i++)
      plant(4,s+rand()*1.25,(rand()<.5?-1:1)*(5.53+rand()**2*3),.52+1.15*rand())
  }

  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
  const models=[tussock(rand,false),tussock(rand,true),blooms(rand,true),blooms(rand,false),scoria(rand)]
  const names=['Lyme grass','Golden marram','Arctic lupines','Sea campion','Basalt gravel']
  const beds=species.map((plants,i)=>{
    plants.sort((a,b)=>a.s-b.s)
    let capacity=0,first=0
    for(let j=0;j<plants.length;j++){
      while(plants[j].s-plants[first].s>200)first++
      capacity=max(capacity,j-first+1)
    }
    const mesh=instances(group,names[i],models[i],material,capacity)
    const bed={plants,mesh,first:0,count:0,shadows:0}
    mesh.onBeforeShadow=()=>{mesh.count=bed.shadows}
    mesh.onAfterShadow=()=>{mesh.count=bed.count}
    return bed
  })
  return (time,p,camera,quality)=>{
    const range=quality==='Ultra'?1:quality==='High'?.88:quality==='Speed'?.58:.76
    const back=camera?.userData?.filming?43:29
    for(let i=0;i<beds.length;i++){
      const bed=beds[i],{plants,mesh}=bed,front=range*(i===4?64:i<2?94:72)
      const m=mesh.instanceMatrix.array
      let first=bed.first
      while(first>0&&plants[first-1].s>=p.s-back)first--
      while(first<plants.length&&plants[first].s<p.s-back)first++
      bed.first=first
      let end=first
      while(end<plants.length&&plants[end].s<=p.s+front)end++
      // Fill from each end so the nearer casters occupy a single prefix
      // of the display buffer, with no second upload during the sun pass.
      const lit=range*(i===4?16:36)
      let shadows=0,tail=end-first
      for(let j=first;j<end;j++){
        const b=plants[j],d=b.s-p.s,k=16*(abs(d)<lit?shadows++:--tail)
        const fade=1-smooth(.71,1,d<0?-d/back:d/front)
        const scale=b.size*max(.001,fade),a=scale*b.c,z=scale*b.n
        const phase=b.phase-1.87*time
        const tilt=i===4?0:scale*(.115*(sin(phase)+.48*sin(.57*phase-1.3*time))+.04*sin(b.seed-time*4))
        m[k]=a;m[k+1]=a*b.gx-z*b.gz;m[k+2]=-z;m[k+3]=0
        m[k+4]=tilt;m[k+5]=scale;m[k+6]=tilt*windSlope;m[k+7]=0
        m[k+8]=z;m[k+9]=z*b.gx+a*b.gz;m[k+10]=a;m[k+11]=0
        m[k+12]=b.x;m[k+13]=b.y;m[k+14]=b.z;m[k+15]=1
      }
      bed.count=end-first
      bed.shadows=shadows
      mesh.castShadow=shadows>0
      commit(mesh,bed.count)
    }
  }
}

export function wildlife(scene,assets,engine){
  const group=new T.Group()
  group.name='Blacktide · Living coast'
  const turf=meadows(group), birds=gulls(group), steam=springs(group,engine?.light,assets?.rock)
  scene.add(group)
  return function update(timeSeconds,p,camera,quality){
    turf(timeSeconds,p,camera,quality)
    birds(timeSeconds,p,camera,quality)
    steam(timeSeconds,p,camera,quality)
  }
}
