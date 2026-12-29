import {Stone,column,chunk,shard,scale,ash,iron,moss} from '../runtime/rock-forms.js'
import {line,pos,smooth,mix,random} from '../course.js'

const {sqrt,abs,min,max,sin,cos,PI,hypot}=Math
const tau=2*PI

// Columnar joints continue along the roof. Clip whole prisms at the
// three collapsed chambers. The same holes admit sunlight and cast shadows.
function cathedral(batch,a,b,noise){
  const r=1.36,pitch=sqrt(3)*r
  for(let i=0;i<94;i++){
    const s=1320+i*r*1.5
    if(s<a||s>=b)continue
    const row=line(s),rand=random(i+5539)
    for(let j=-5;j<=6;j++){
      const u=(j+(i%2)*.5)*pitch+.13*sin(.73*i+j*1.1)
      const broken=noise(s*.13,u*.21),arch=noise(.064*s,.117*u)
      if(u< -10.6+broken*1.4||u>12.7)continue
      const pit=min(hypot((s-1356)/9.3,(u+1.6)/5.7),hypot((s-1412)/7.6,(u-2.4)/4.3),
                    hypot((s-1473)/10.5,(u+1.7)/5.2))
      if(pit<1+broken*.18)continue
      const [x,,z]=pos(row,u)
      const roof=row.h+max(10.85,15.2-.027*u*u+arch*2.7+broken*1.35+rand()*.75)
      const crown=row.h+23+noise(s*.069,u*.08)*3.2+rand()*1.5
      column(batch,rand,x+.1*sin(i*1.52),z+.12*cos(j*2.35),roof,crown,
        r*(1.15+.16*rand()),.34+.23*rand(),scale(moss,.63+rand()*.46),
        {angle:row.a+PI*.5+.28*arch,ceiling:true,broken:pit<1.53&&rand()<.38})
    }
  }
}

function pipes(batch,a,b,earth,noise){
  const rand=random(456713+a)
  for(let s=max(1188,a);s<min(b,1570);s+=.89+rand()*.36){
    const row=line(s),envelope=smooth(1188,1260,s)*(1-smooth(1512,1570,s))
    const rise=smooth(1296,1320,s)*(1-smooth(1510,1533,s))
    for(const side of [-1,1]){
      // Ocean-facing arcade with three irregular uninterrupted vistas.
      if(side<0 && (s<1313 || s>1518 || abs(s-1342)<10 || abs(s-1397)<17 ||
          abs(s-1452)<14 || abs(s-1490)<7))continue
      const wall=(side<0?9.22:9.78+1.4*(1-rise))+.61*noise(s*.126,side*87)
      const massif=noise(s*.062,side*217)
      for(let j=0;j<3;j++){
        const u=max(7.21,wall+j*1.3-1.6+massif*.88+.62*rand())*side
        const radius=(j===0?.34:j===1?.49:.75)+(.31+.095*j)*rand()
        const [x,y,z]=earth(row,u)
        const shelter=j>0&&rise>.8
        const joint=noise(s*.24,j*.42+24)
        const face=4.6+massif*3.4+rand()*2.2+joint*1.97+j*3.1
        const height=face*envelope+rise*(shelter?11.2:1.55)
        const top=max(y+.4,row.h+height)
        const base=min(y-2.4,row.h-1.9)
        const cap=rand()<.61?scale(moss,.37+rand()*.76):null
        const strike=row.a+.22+massif*.42+joint*.5
        column(batch,rand,x,z,base,top,radius,side*(.26+1.23*rand()+.78*joint),cap,
          {angle:strike,burial:row.h-.41,close:j===0||j===1&&height>15,broken:!shelter&&joint<-.35})
        // Partially detached splinters lie against the parent wall.
        if(!j&&rand()<.69){
          const [sx,sy,sz]=earth(row,side*(abs(u)-1.04))
          column(batch,rand,sx,sz,min(sy,row.h)-.79,sy+(.45+rand()**2*.51)*(top-y),radius*.64,
            side*(.36+1.23*rand()),null,{angle:strike+.16,broken:true,close:true})
        }
      }
    }
  }
}

// Chimneys and a wave-cut opening on the approach to the wreck. The
// wider sill of each stack disappears below the tide instead of ending at it.
const stacks=[
  [256,-185,17,43],[422,-253,23,56],[532,-128,13,35],[658,-86,9,29],
  [775,-160,15,51],[870,-94,13,39,true],[1090,-135,12,52],[1154,-56,6,26],
  [1286,-120,18,41],[1440,-89,9,27],[1574,-164,21,55],[1668,-83,9,30],
  [1754,112,12,33],[1829,-139,18,55],[1924,-92,13,35,true],[2071,-148,22,57],
  [2221,-79,8,31],[2375,-104,12,42],[2526,-171,19,59]
]
function offshore(batch,a,b){
  for(const [s,u,size,height,bridge] of stacks){
    if(s<a||s>=b)continue
    const row=line(s),x=row.x+u,z=row.z
    const rand=random(s*1223)
    // The sea stacks are 56-253 m offshore. Preserve their contours,
    // resolving larger weathering features at these much longer ranges.
    const spacing=min(2.6,1+abs(u)*.012)
    if(bridge){
      for(let i=-13;i<=13;i++)for(let j=-2;j<=2;j++){
        const q=i+.24*(j%2)+.18*(rand()-.5),r=q/7
        const hole=abs(r)<1,base=hole?10+10*sqrt(1-r*r)+rand()*2:-7
        const top=height*(1-.38*abs(q/13))+.08*height*(rand()+sin(q*.56))
        column(batch,rand,x+j*2.2+q*.48+sin(i*.28)*2.1,z+q*2.34,base,top,1.73+.54*rand(),-1.7+.66*rand(),
          scale(moss,.49+.48*rand()),{ceiling:hole,burial:0,spacing,angle:.24*sin(q*.4),broken:!hole&&rand()<.49})
      }
    }else{
      for(let i=0;i<23;i++){
        const theta=i*2.4+rand()*.51,span=sqrt(i/22),r=size*span*(.57+rand()*.66)
        const tall=height*(1-span*.78)*(.59+.52*rand())
        column(batch,rand,x+r*cos(theta),z+(1.47+.43*rand())*r*sin(theta),-7,tall,
          size*(.56+.31*rand()-.38*span),tall*.14,scale(moss,.31+.53*rand()),
          {broken:true,burial:0,spacing,angle:.51+.62*rand(),sides:6})
      }
    }
  }
}

// Erosion exposes the jointed cores of old flows in groups. Large dark
// buttresses stand on a skirt of younger, partially submerged columns.
function promontory(batch,a,b,noise,capeLip){
  const rand=random(0xd61f+a)
  for(let s=max(2347,a);s<b;s+=1.3+rand()*2.9){
    const r=line(s)
    const broken=noise(s*.068,79)
    const shelf=capeLip(s)
    for(let i=0;i<4;i++){
      const step=i===3?15+rand()*16:i*3.4+rand()*3
      const d=shelf+step+2,rad=.96+rand()*3.04
      const h=step>15?1.05+9*rand():r.h-2.7-step*(.82+rand())+broken*4.4+rand()*2.8
      if(i===3&&rand()>.43)continue
      const cap=rand()<.48&&step<11?scale(moss,.45+rand()*.63):null
      column(batch,rand,r.x-d,r.z,-7,h,rad,1.3*rand(),cap,
        {angle:.73+.49*rand(),broken:rand()>.53,sides:5})
    }
  }
}

function crags(batch,a,b,earth,noise){
  const rand=random(0x1218+a)
  for(let s=a;s<b;s+=2.4+rand()*6){
    if((s>1550&&s<1907)||abs(s-975)<72)continue
    const beach=s>=710&&s<1190
    const shelf=24+14*noise(s*.046,.81)+(beach?24:7)
    const spine=1+noise(s*.023,61)
    if(spine<.24)continue
    for(let j=0;j<4;j++){
      const row=line(s+rand()*7),d=shelf+j*3+rand()*3.4
      const [x,y,z]=earth(row,d)
      const radius=1.4+rand()*4.55
      const height=(.73+.71*rand())*radius*(.54+spine)
      const cap=rand()<.42&&!beach?scale(moss,.44+rand()*.63):null
      column(batch,rand,x,z,y-1.6*radius-8,y+height,radius,(.14+.48*noise(s*.113,31))*radius,cap,
        {angle:row.a+rand(),broken:true,sides:6,burial:y-.65*radius})
    }
  }
}

// Low ridges left by the tide, with smaller, flatter shards on the
// seaward side. Leave openings around the hulk and the cargo yard.
function shingle(gravel,cliffs,a,b,earth,noise){
  const rand=random(0x3413+a)
  for(let s=max(733,a);s<min(b,1172);s+=.77+rand()*2.45){
    if(abs(s-975)<60)continue
    const seaward=rand()<.46
    if(seaward&&(abs(s-805)<18||abs(s-1095)<11))continue
    const side=seaward?-1:1
    const ridges=noise(s*.039,96)
    const bank=seaward?12+ridgeOffset(s):19+11*ridges+rand()*12
    const size=.47+.64*rand()+.17*ridges
    for(let i=0;i<11;i++){
      const row=line(s+rand()*4)
      const d=max(6.7,bank+4.4*(rand()-rand()))
      const rad=size*(i===0?2.1:.15+rand()**2*.63)
      const root=earth(row,side*max(5.3+rad*2.36,d))
      if(root[1]<-.1)continue
      const h=rad*(.26+rand()*.52)
      chunk(i===0?cliffs:gravel,rand,root,rad,h,rad*1.49,0)
    }
  }
  function ridgeOffset(s){return 3*noise(s*.021,71)}
}

// Talus accumulates in fans at the toes of the larger cooling joints.
// Vary both the fall direction and the relative height of the flat shards.
function talus(batch,a,b,earth,noise,vents){
  const rand=random(0xbb15+a)
  for(let station=a;station<b;station+=.75+rand()*2.68){
    if(station>1553&&station<1907||abs(station-975)<27)continue
    const cave=station>1184&&station<1545,beach=station>713&&station<1188
    const side=rand()<(cave?.22:.41)?-1:1
    if(station>2403&&side<0||!cave&&noise(station*.063,side*33)<-.28)continue
    const n=cave?19:9
    const centre=cave?5.86+rand()*1.47:5.3+rand()**2*4.4
    const strike=rand()*tau
    const hue=scale(rand()>.26?ash:iron,.56+rand()*.68)
    for(let i=0;i<n;i++){
      const s=station+rand()*3.2
      const row=line(s),size=.068+rand()**2.5*(cave?.736:.419)
      const d=max(row.w+size*1.87+.37,centre+(rand()-rand())*2.23)
      const root=earth(row,d*side)
      if(root[1]<.04||s<408&&vents.some(([x,,z])=>hypot(root[0]-x,root[2]-z)<2.78+size))continue
      const thickness=.28+rand()*(beach?.34:.91)
      if(size>.26&&i%2===0)chunk(batch,rand,root,size,size*thickness,size*1.05,beach?0:.8)
      else shard(batch,rand,root,size,size*thickness,size*(.48+rand()*.7),strike+rand()*1.23,hue)
    }
  }
}

export function basalt(scene,a,b,{rock,earth,vegetation,noise,vents,capeLip}){
  const detail=[],rand=random(0x71b4+a),joint=new Stone(),cliffs=new Stone(),gravel=new Stone()
  function add(batch,name,range,shadow,portableRange){
    const mesh=batch.finish(scene,rock,name,range,shadow)
    if(!mesh)return
    if(portableRange)mesh.userData.portableRange=portableRange
    detail.push(mesh)
  }
  offshore(joint,a,b)
  add(joint,'Sea stacks',2250,false)
  const cave=new Stone()
  cathedral(cave,a,b,noise)
  pipes(cave,a,b,earth,noise)
  add(cave,'Basalt cathedral',1270)
  promontory(cliffs,a,b,noise,capeLip)
  crags(cliffs,a,b,earth,noise)
  shingle(gravel,cliffs,a,b,earth,noise)
  for(let i=0;i<(b-a)*6;i++){
    const s=mix(a,b,rand()),row=line(s),side=rand()<.5?1:-1
    if(s>1553&&s<1907 || s>2410&&side<0 || abs(s-975)<72)continue
    const beach=s>=710&&s<1190
    const big=i%4===0
    const radius=(big?.82+rand()**2*3.08:.16+.78*rand()**2)*(beach?.4:1)
    const d=5.18+radius*1.69+(big?rand()**1.5*24:rand()**2*5.2)
    const root=earth(row,side*d)
    if(root[1]<-1 || s<408 && vents.some(([x,,z])=>hypot(root[0]-x,root[2]-z)<2.7+radius))continue
    if(big && s<1188 && side>0 && !beach && noise(s*.022,d*.07)>.17){
      column(cliffs,rand,root[0],root[2],root[1]-radius*2.1,root[1]+radius*(.54+rand()),
        radius*.66,.63,scale(moss,.53+rand()*.53),{broken:true,angle:s*.13})
    }else{
      chunk(big?cliffs:gravel,rand,root,radius,radius*(.44+rand()*.85),radius*.92,vegetation(s)*.82)
    }
  }
  talus(gravel,a,b,earth,noise,vents)
  add(cliffs,'Lava outcrops',770,true,310)
  add(gravel,'Scoria',278,true,95)
  return detail
}
