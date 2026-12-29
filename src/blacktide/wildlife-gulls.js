import * as T from '../runtime/model-lib.js'
import {line,pos,smooth,mix,random} from '../course.js'
import {Model,instances,commit,tau} from '../runtime/wildlife-model.js'

const {sin,cos,abs,min,max,exp,atan2,hypot}=Math
const white=0xfffcf2,mantle=0x9aabba,ink=0x24303e,gold=0xf2ab37

// Birds face local -Z. The two flight surfaces meet at the wrist, with
// a white trailing edge and individually tapered black-tipped primaries.
function flightSurface(side,outer){
  const g=new Model()
  function loft(rows,back,belly){
    let prev
    for(const [x,y,z,chord,h] of rows){
      const ring=[]
      for(let i=0;i<8;i++){
        const a=i*tau/8
        const hue=i===0&&back===mantle?white:i<=4?back:belly
        ring.push(g.point(side*x,y+sin(a)*h+.006*sin(a)**2,z+cos(a)*chord,hue))
      }
      if(prev)g.join(prev,ring,side<0)
      prev=ring
    }
  }
  if(!outer){
    loft([[-.028,0,0,.082,.021],[.055,.019,.016,.119,.024],
      [.167,.028,.021,.11,.022],[.25,.011,-.004,.088,.016],[.30,0,-.015,.071,.011]],
      mantle,white)
    for(let i=0;i<6;i++){
      const x=.061+.034*i
      loft([[x-.015,.011,.061,.041,.004],[x+.014,.008,.077,.055,.006],
        [x+.037,.006,.097,.012,.002]],0xdbe0df,white)
    }
  }else{
    loft([[-.012,0,0,.076,.014],[.124,-.015,.025,.077,.016],
      [.227,-.042,.059,.054,.009],[.34,-.069,.107,.008,.003]],mantle,white)
    for(let i=0;i<5;i++){
      const tip=.405-.042*i,z=.09+.016*i
      loft([[.095,-.017,.006+i*.026,.022,.006],[tip-.092,-.053,z-.04,.035,.008],
        [tip-.035,-.069,z,.02,.004],[tip,-.074,z+.017,.003,.001]],i<4?ink:0x5c6e7c,ink)
      if(i<2)g.oval(side*(tip-.025),-.067,z+.003,.014,.005,.012,white,4,1)
    }
  }
  return g.geometry()
}

function bird(){
  const g=new Model()
  g.oval(0,0,0,.083,.086,.18,white,10,5)
  g.oval(0,.044,.047,.075,.05,.134,mantle,8,3)
  g.oval(0,.046,-.139,.067,.088,.09,white,9,4)
  g.oval(0,.096,-.185,.06,.062,.067,white,9,4)
  g.rod([0,.086,-.217],[0,.078,-.305],.021,.009,gold,6)
  g.rod([0,.079,-.299],[0,.065,-.313],.01,.003,0xe68c22,5)
  g.oval(0,.067,-.286,.008,.006,.009,0xc8482d,4,1)
  for(const s of [-1,1]){
    g.oval(s*.053,.107,-.209,.0085,.01,.01,0xda9b46,5,2)
    g.oval(s*.058,.107,-.21,.007,.008,.008,0x141b21,5,2)
  }
  for(let i=-2;i<=2;i++)
    g.rod([i*.013,.023,.109],[i*.047,.029,.264-.006*abs(i)],.026,.022,white,5,.25)
  return g.geometry()
}

function feet(){
  const g=new Model()
  for(const s of [-1,1]){
    const x=s*.03
    g.rod([x,0,0],[x,-.078,.014],.007,.005,0xe19048,4)
    g.oval(x,-.081,-.002,.021,.006,.032,gold,5,2)
  }
  return g.geometry()
}

export function gulls(group){
  const rand=random(80971),flocks=[]
  function flock(s,u,count,circling=false){
    const row=line(s)
    const birds=[]
    for(let i=0;i<count;i++){
      const station=s+(i-count*.5)*1.12,local=line(station)
      const point=pos(local,u+(rand()-.5)*1.42)
      const a=rand()*tau
      birds.push({x:point[0],y:point[1]+.149,z:point[2],delay:.36*rand(),seed:a,
        scale:.89+rand()*.31,phase:i*.139+rand()*.068,
        speed:9+rand()*3,spread:rand()*1.5,lean:rand()*.35})
    }
    flocks.push({row,birds,circling,start:Infinity})
  }
  for(const [s,u,n] of [[65,6.45,5],[272,-6,5],[603,-5.95,4],[777,-6.5,7],
    [866,6.2,6],[1104,-6.8,8],[1224,-6.13,4],[1544,-6.25,4],[1929,-6.25,5],
    [2092,6.2,4],[2224,-6.12,5],[2362,6.12,6]])flock(s,u,n)
  for(const [s,n] of [[72,4],[481,4],[918,5],[1175,4],[1614,6],[1788,5],[2050,4],[2393,5]])
    flock(s,-17,n,true)

  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.79,side:T.DoubleSide})
  const shapes=[bird(),feet(),flightSurface(-1,false),flightSurface(-1,true),
    flightSurface(1,false),flightSurface(1,true)]
  const names=['Gulls','Webbed feet','Port wing','Port primaries','Starboard wing','Starboard primaries']
  const parts=shapes.map((g,i)=>instances(group,names[i],g,material,32))
  const root=new T.Object3D(),joint=new T.Object3D(),wrist=new T.Matrix4(),tip=new T.Matrix4()
  function pose(i,x,y,z,yaw,pitch,bank,scale,phase,spread,power){
    root.position.set(x,y,z)
    root.rotation.set(pitch,yaw,bank,'YXZ')
    root.scale.setScalar(scale)
    root.updateMatrix()
    parts[0].setMatrixAt(i,root.matrix)
    joint.position.set(0,-.056,.023)
    joint.rotation.set(-spread*1.48,0,0)
    joint.scale.setScalar(1)
    joint.updateMatrix()
    parts[1].setMatrixAt(i,tip.multiplyMatrices(root.matrix,joint.matrix))
    for(let hand=0;hand<2;hand++){
      const side=hand*2-1,index=hand*2+2,fold=1-spread
      const beat=sin(phase)*power
      joint.position.set(side*.046,.021,-.039)
      joint.rotation.set(.16*beat,-side*(1.38*fold+.055),side*(.14+.77*beat-.24*fold),'YZX')
      joint.scale.set(1-.62*fold,1,1-.67*fold)
      joint.updateMatrix()
      wrist.multiplyMatrices(root.matrix,joint.matrix)
      parts[index].setMatrixAt(i,wrist)
      joint.position.set(side*.286,0,-.015)
      joint.rotation.set(-.11*beat,-side*(.095+power*.22*(1+cos(phase))),side*(-.17+power*.54*sin(phase-1.42)),'YZX')
      joint.scale.setScalar(1)
      joint.updateMatrix()
      parts[index+1].setMatrixAt(i,tip.multiplyMatrices(wrist,joint.matrix))
    }
  }

  let previous=-Infinity,lastS=-100
  return (time,p,camera,quality)=>{
    let count=0
    const reset=time<previous||p.s<lastS-22
    previous=time;lastS=p.s
    for(const flock of flocks){
      const {row,birds,circling}=flock,d=row.s-p.s
      if(reset||d>80)flock.start=Infinity
      if(d>188||d< -107)continue
      if(!circling&&flock.start===Infinity&&d<min(46,17+1.12*(p.v||0)))
        flock.start=time-max(0,14-d)/max(p.v||0,12)
      for(const b of birds){
        let x,y,z,yaw,pitch,bank,power,phase,spread=1
        if(circling){
          if(d< -84||d>167)continue
          const a=time*.42+b.phase+row.s*.73
          const height=row.h+11+2.6*sin(a*2+b.seed*.38)+b.spread
          x=row.x-25+17*cos(a)+2.2*sin(b.seed)
          y=height
          z=row.z+26*sin(a)+b.spread*2
          yaw=atan2(17*sin(a),-26*cos(a))
          bank=-.3-.14*cos(a)
          pitch=.11*cos(a*2)
          phase=time*13.4+b.seed
          power=.041+.52*smooth(.42,.91,sin(time*1.08+b.seed))
          spread=1
        }else{
          const age=max(0,time-flock.start-b.delay)
          if(age>10)continue
          const run=age-.53*(1-exp(-age/.53))
          const launch=smooth(0,.68,age)
          const rush=run*b.speed,fan=.73+b.lean
          x=b.x-rush*fan+sin(run*.83+b.seed)-sin(b.seed)
          z=b.z-rush*(.72-b.lean)-6*sin(run*.58)
          y=b.y+(7+b.spread)*(1-exp(-age*.74)) + launch*(1.14*sin(run*1.14+b.seed)+run*.42)
          const dir=atan2(fan*b.speed-.83*cos(run*.83+b.seed),
            b.speed*(.72-b.lean)+3.48*cos(run*.58))
          yaw=mix(.7+.4*sin(b.seed+time*.86),dir,launch)
          pitch=mix(.04+.12*cos(time*2.1+b.seed),.085+.43*exp(-age*.92)+.055*cos(run),launch)
          bank=.22*launch*sin(run*1.18+b.seed)
          phase=age*15+4*sin(min(1.57,age*1.7))+b.seed
          spread=smooth(0,.28,age)
          power=spread*mix(.95,.11+.35*smooth(.27,.97,cos(run*2+b.seed)),smooth(1,3.8,age))
        }
        const fade=circling?1-smooth(134,167,d)-smooth(60,84,-d):1-smooth(135,184,d)-smooth(82,106,-d)
        if(fade<=0||count>=parts[0].instanceMatrix.count)continue
        pose(count++,x,y,z,yaw,pitch,bank,b.scale*fade,phase,spread,power)
      }
    }
    for(const mesh of parts)commit(mesh,count)
  }
}
