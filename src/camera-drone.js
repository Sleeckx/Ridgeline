import * as T from './runtime/model-lib.js'
import {Fabrication,part,posePart} from './machine.js'

const {PI,sin,cos,hypot,atan2,min,max}=Math
const TAU=2*PI,sides=[-1,1],level=[0,0,0]
const ceramic=0xefe9dc,white=0xfffaf0,orange=0xf74708,scarlet=0xb62912
const rubber=0x16171b,carbon=0x242931,iron=0x454954,alloy=0x838991
const steel=0xc4c8cb,copper=0xc0652b,glass=0x0e2b3c,black=0x080a0c
const red=0xff1410,green=0x18ff99

// Airframe coordinates are in metres, nose along -Z. The origin of the
// yoke is the tilt axle of the camera. Its entrance pupil sits ahead of it.
const lensOffset=.078
const motors=[]
for(const side of sides)for(const end of sides){
  motors.push({x:side*.351,y:.264,z:.063+end*.236,side,end,hand:side*end})
}

// Preserve the machine surface's lighting and reflection pass. Tint the
// encapsulated LED lenses in linear light rather than adding glow sprites.
function lamp(g,gain,emit){
  const first=g.color.length
  emit()
  for(let i=first;i<g.color.length;i++)g.color[i]*=gain
}
function screw(g,at,axis,size=.004){
  const point=h=>at.map((a,i)=>a+h*axis[i])
  g.rod(point(-.003),point(.001),size,alloy,size,.31,.81,6)
  g.rod(point(.0009),point(.0015),size*.46,black,size*.46,.47,.45,6)
}

function fuselage(g,portable){
  const n=portable?16:24
  // A continuous wrap of carbon under the white two-piece dorsal shell.
  g.shell([[0,.157,-.147,.01,.004],[0,.157,-.144,.063,.021],
    [0,.151,-.115,.09,.036],[0,.145,-.057,.112,.049],
    [0,.143,.073,.118,.053],[0,.146,.194,.099,.042],
    [0,.153,.249,.073,.028],[0,.154,.253,.023,.009]],
    carbon,.44,.28,true,n,.55)
  g.shell([[0,.172,-.151,.012,.003],[0,.174,-.145,.071,.016],
    [0,.178,-.098,.097,.026],[0,.182,-.034,.116,.036],
    [0,.184,.076,.124,.044],[0,.182,.144,.111,.038],
    [0,.174,.205,.099,.026],[0,.165,.246,.073,.012],
    [0,.165,.249,.015,.003]],ceramic,.257,.089,true,n,.53)
  // Two stereo forward sensors beneath a raised brow.
  g.box([0,.154,-.145],[.149,.04,.021],rubber,[-.17,0,0],.37,.11)
  for(const s of sides){
    const optical=(z,end,r,color,rough,m)=>{
      g.rod([s*.048,.155,z],[s*.048,.155,end],r,color,r,rough,m,12)
    }
    optical(-.148,-.159,.019,iron,.284,.7)
    optical(-.158,-.163,.015,black,.36,.19)
    optical(-.162,-.164,.011,glass,.095,.65)
    g.box([s*.045,.18,-.147],[.072,.01,.017],orange,[-.19,s*-.05,0],.27,.13)
    // The pair of angled cuts meet at the tip of the bonnet.
    g.box([s*.019,.202,-.103],[.049,.004,.014],orange,[-.273,-s*.52,0],.285,.12)
    g.box([s*.014,.208,-.085],[.036,.004,.008],carbon,[-.25,-s*.52,0],.33,.16)
    // Moulded cheek panels and the opposing diagonal racing cuts.
    g.shell([[s*.077,.17,-.135,.002,.003],[s*.097,.175,-.095,.008,.015],
      [s*.115,.176,-.04,.009,.019],[s*.122,.174,.065,.009,.02],
      [s*.112,.169,.128,.006,.015],[s*.097,.166,.188,.005,.009]],
      orange,.267,.116,true,10,.63)
    for(let i=0;i<3;i++){
      const z=-.009+i*.019
      g.box([s*.126,.175,z],[.009,.038,.009],i===0?white:scarlet,[.49,0,0],.28,.074)
    }
    g.box([s*.111,.149,.063],[.017,.021,.112],black,level,.57,.11)
    for(let i=0;i<7;i++){
      g.box([s*.12,.147,.019+i*.014],[.004,.017,.006],iron,[-.33,0,0],.36,.41)
    }
    g.box([s*.061,.209,.087],[.013,.028,.162],iron,[.06,0,0],.42,.53)
    if(!portable)for(const z of [.027,.143])screw(g,[s*.061,.225-(z-.027)*.067,z],[0,1,0])
  }
  // Top-entry flight battery with rubber grip, charge indicators and handle.
  g.shell([[0,.211,-.027,.023,.004],[0,.214,-.015,.052,.012],
    [0,.222,.036,.055,.019],[0,.212,.149,.054,.021],
    [0,.193,.212,.054,.016],[0,.19,.218,.048,.009]],
    iron,.36,.28,true,12,.51)
  for(let k=0;k<6;k++){
    const z=.03+k*.019
    g.box([0,.241-(z-.03)*.07,z],[.078,.005,.008],carbon,[.073,0,0],.63,.045)
  }
  g.box([0,.206,.203],[.076,.016,.034],orange,[.29,0,0],.31,.1)
  g.box([0,.159,.248],[.129,.048,.019],carbon,[.06,0,0],.49,.27)
  for(let i=0;i<4;i++)lamp(g,2,()=>g.box([(i-1.5)*.015,.173,.259],[.01,.004,.004],green,level,.17,.08))
  for(let i=-3;i<=3;i++)g.box([i*.014,.148,.258],[.005,.014,.006],black,level,.66,.05)
  // Vibration isolation platform shared with the roll gimbal.
  g.rod([0,.087,0],[0,.124,0],.058,rubber,.072,.63,.11,n)
  g.rod([0,.072,0],[0,.098,0],.039,iron,.052,.32,.61,n)
  g.oval([0,.082,0],[.052,.029,.052],carbon,level,.39,.39)
  for(const s of sides){
    g.rod([s*.05,.094,-.046],[s*.05,.122,-.046],.013,orange,.013,.47,.09)
    g.rod([s*.05,.094,.038],[s*.05,.122,.038],.013,orange,.013,.47,.09)
    // The aft antennae sit between the two rear propeller discs.
    g.rod([s*.043,.177,.216],[s*.073,.274,.32],.005,rubber,.003,.55,.09,6)
    g.rod([s*.06,.23,.273],[s*.074,.277,.323],.007,carbon,.007,.5,.12,7)
    g.rod([s*.074,.277,.323],[s*.074,.28,.326],.007,orange,.006,.34,.11,7)
    // Raked carbon landing loops clear the camera's downward field of view.
    const skid=(z,y=-.093)=>[s*.191,y,z]
    for(const end of sides){
      const shoe=skid(.058+end*.097)
      const foot=[s*.123,.117,.059+end*.078]
      g.rod([s*.081,.147,.061+end*.075],foot,.019,iron,.018,.37,.45)
      g.rod(foot,shoe,.012,carbon,.009,.42,.25)
      g.rod(foot,[s*.138,.071,.059+end*.082],.015,ceramic,.014,.29,.12)
      g.rod(skid(shoe[2]-.019),skid(shoe[2]+.019),.014,rubber,.014,.74,.02)
    }
    g.rod(skid(-.09),skid(.201),.01,iron,.01,.34,.57)
    g.rod(skid(-.09),skid(-.124,-.065),.011,orange,.009,.34,.13)
    g.rod(skid(.2),skid(.216,-.084),.011,orange,.009,.34,.13)
  }
}

// A swept, hollow-section arm with folding collar, external power cable,
// vented motor bell, visible stator winding and a navigation lamp below.
function boom(g,motor,portable){
  const {x,z,side:s,end}=motor
  const root=[s*.083,.157,.058+end*.076]
  const at=t=>[root[0]+(x-root[0])*t,.157+.032*t,root[2]+(z-root[2])*t]
  const segment=(lo,hi,r,R,color,rough,m)=>g.rod(at(lo),at(hi),r,color,R,rough,m,portable?8:12)
  segment(.01,.98,.028,.019,carbon,.379,.32)
  segment(.017,.205,.038,.032,iron,.34,.55)
  segment(.108,.199,.035,.034,orange,.25,.19)
  segment(.205,.233,.033,.031,alloy,.34,.71)
  segment(.768,.944,.025,.033,ceramic,.275,.11)
  segment(.793,.846,.028,.031,orange,.264,.14)
  const pin=t=>{const [u,v,w]=at(.122);return [u,v+t,w]}
  g.rod(pin(-.034),pin(.039),.021,iron,.019,.36,.71,10)
  g.rod(pin(.039),pin(.045),.016,ceramic,.015,.31,.31,10)
  if(!portable){
    screw(g,pin(.045),[0,1,0],.006)
    const wire=t=>{const [u,v,w]=at(t);return [u,v-.011,w+end*.022]}
    g.rod(wire(.15),wire(.839),.005,rubber,.004,.56,.14,6)
    for(const k of [.31,.671])segment(k,k+.031,.03-.009*k,.03-.009*k,iron,.41,.42)
  }
  const rotor=(lo,hi,r,R,c,rough=.34,m=.68)=>g.rod([x,lo,z],[x,hi,z],r,c,R,rough,m,portable?10:16)
  rotor(.155,.178,.028,.041,ceramic,.284,.09)
  rotor(.177,.196,.042,.041,ceramic,.284,.09)
  rotor(.196,.207,.04,.037,iron)
  rotor(.205,.235,.034,.034,copper)
  rotor(.233,.246,.038,.034,carbon)
  rotor(.244,.252,.035,.023,orange,.264,.47)
  rotor(.25,.264,.016,.013,alloy)
  const n=portable?6:10
  for(let j=0;j<n;j++){
    const a=TAU*j/n
    g.box([x+.034*sin(a),.22,z+.034*cos(a)],[.012,.03,.004],iron,[0,a,.13],.31,.72)
  }
  rotor(.146,.158,.026,.031,carbon)
  lamp(g,4,()=>rotor(.133,.147,.022,.027,s<0?red:green,.176,.05))
  rotor(.129,.133,.019,.022,rubber,.51,.06)
}

function cradle(portable){
  const g=new Fabrication()
  g.rod([0,.071,0],[0,.088,0],.036,alloy,.037,.31,.81,14)
  g.box([0,.076,0],[.17,.016,.035],carbon,level,.37,.38)
  for(const s of sides){
    g.rod([s*.072,.077,0],[s*.093,.052,0],.013,carbon,.012,.38,.45)
    g.box([s*.093,.03,0],[.018,.06,.035],carbon,level,.36,.46)
    const pin=(a,b,r,c)=>g.rod([s*a,0,0],[s*b,0,0],r,c,r*.98,.32,.64,portable?10:16)
    pin(.057,.092,.02,alloy)
    pin(.078,.106,.029,iron)
    pin(.105,.11,.026,orange)
    pin(.109,.116,.02,black)
    if(!portable)screw(g,[s*.116,0,0],[s,0,0],.007)
  }
  return g.build()
}

function cinemaCamera(portable){
  const g=new Fabrication(),n=portable?16:24
  g.shell([[0,0,.022,.051,.035],[0,0,.029,.065,.05],
    [0,0,.09,.064,.049],[0,0,.117,.052,.04],
    [0,0,.122,.049,.036]],carbon,.39,.21,true,n,.48)
  g.box([0,0,.12],[.095,.072,.01],rubber,level,.57,.07)
  g.box([0,.002,.025],[.12,.083,.012],iron,level,.38,.53)
  // Filter thread, thin identification ring, recessed front element,
  // diaphragm and rear glass all sit behind the optical centre at z=0.
  const lens=(a,b,r,R,c,rough,m)=>g.rod([0,0,a],[0,0,b],r,c,R,rough,m,n)
  lens(.034,.012,.045,.047,black,.38,.43)
  lens(.019,.013,.0475,.0475,orange,.28,.35)
  lens(.012,.006,.047,.046,carbon,.31,.58)
  lens(.006,.004,.044,.043,alloy,.27,.68)
  lens(.004,.003,.042,.04,black,.45,.26)
  g.ring([0,0,.004],.0395,.0039,rubber,.345,.33,n,6,level)
  lens(.003,.002,.036,.034,glass,.094,.72)
  g.oval([0,0,.004],[.031,.031,.004],0x14334c,level,.085,.72)
  lens(.001,.0006,.02,.018,0x07121b,.095,.61)
  g.ring([0,0,.001],.015,.0009,0x164449,.16,.53,n,5,level)
  // Bright red recording tally, separate from the port/starboard lights.
  g.rod([.048,.033,.028],[.048,.033,.014],.011,rubber,.011,.4,.24,10)
  lamp(g,5,()=>g.rod([.048,.033,.015],[.048,.033,.011],.008,red,.007,.167,.041,10))
  for(let i=0;i<6;i++)g.box([-.037+i*.014,.005,.125],[.006,.032,.005],iron,[0,0,-.27],.46,.32)
  for(const s of sides){
    g.rod([s*.061,0,.078],[s*.071,0,.078],.029,rubber,.025,.37,.23,12)
    if(!portable)for(let k=0;k<5;k++)g.box([s*.064,-.018+k*.009,.046],[.004,.004,.024],black,level,.6,.16)
  }
  return g.build()
}

// Opposite-handed, twisted blades. The sweep and pitch decrease towards
// the tips. No alpha discs are required for off-axis shots or reflections.
function propeller(hand,portable){
  const g=new Fabrication(),n=portable?6:10
  // radius, half-chord, thickness radius, pitch, aft sweep, paint
  const blade=[
    [.007,.009,.005,.12,0,iron],[.032,.012,.004,.39,.001,carbon],
    [.071,.021,.003,.34,.001,carbon],[.124,.019,.0027,.24,.003,carbon],
    [.181,.015,.0021,.158,.008,carbon],[.2,.013,.002,.131,.011,ceramic],
    [.207,.012,.0019,.118,.013,orange],[.22,.008,.0017,.096,.018,orange],
    [.223,.001,.0008,.08,.019,orange]
  ]
  const color=new T.Color()
  for(const s of sides){
    for(let i=0;i<blade.length;i++){
      const [x,width,h,tilt,sweep,paint]=blade[i]
      const c=cos(tilt),b=sin(tilt)*hand
      const first=g.xyz.length/3
      color.setHex(paint)
      for(let j=0;j<n;j++){
        const a=j*TAU/n,y=cos(a),z=sin(a)
        const ny=y*width,nz=z*h,scale=1/hypot(ny,nz)
        g.xyz.push(s*x,c*y*h-b*z*width,s*(c*z*width+b*y*h+sweep*hand))
        g.normal.push(0,(c*ny-b*nz)*scale,s*(b*ny+c*nz)*scale)
        g.color.push(color.r,color.g,color.b)
        g.st.push(.39,.17)
        if(i){
          const p=first+j,q=first+(j+1)%n
          g.indices.push(p-n,q-n,q,p-n,q,p)
        }
      }
      if(i===blade.length-1)for(let k=1;k+1<n;k++)g.indices.push(first,first+k,first+k+1)
    }
  }
  g.rod([0,-.009,0],[0,.008,0],.021,iron,.018,.29,.71,portable?10:16)
  g.rod([0,.007,0],[0,.014,0],.014,orange,.009,.32,.32,10)
  screw(g,[0,.014,0],[0,1,0],.005)
  return g.build()
}

export function filmingDrone(scene,material,portable=false){
  const group=new T.Group()
  group.name='Filming drone'
  group.visible=false
  scene.add(group)
  const add=(name,geometry)=>{
    const mesh=part(group,geometry,material)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    mesh.layers.enable(1)
    mesh.layers.enable(2)
    return mesh
  }
  const shell=new Fabrication()
  fuselage(shell,portable)
  for(const motor of motors)boom(shell,motor,portable)
  const body=add('Airframe',shell.build())
  const yoke=add('Stabiliser',cradle(portable))
  const camera=add('Gimbal camera',cinemaCamera(portable))
  const clockwise=propeller(1,portable),counter=propeller(-1,portable)
  const rotors=motors.map(({hand},i)=>add('Propeller '+(i+1),hand>0?clockwise:counter))
  const cameraMatrix=new T.Matrix4(),hull=new T.Matrix4(),local=new T.Matrix4(),world=new T.Matrix4()
  const euler=new T.Euler(),pivot=new T.Vector3(),eye=new T.Vector3()
  function draw(p){
    const drone=p.drone
    group.visible=!!drone
    if(!drone)return
    const t=p.filmTime??p.time??0
    eye.fromArray(drone.eye)
    const dx=drone.target[0]-eye.x,dy=drone.target[1]-eye.y,dz=drone.target[2]-eye.z
    const distance=hypot(dx,dz)
    const yaw=distance>1e-8?atan2(-dx,-dz):0
    const pitch=atan2(dy,distance)
    cameraMatrix.makeRotationFromEuler(euler.set(pitch,yaw,0,'YXZ')).setPosition(eye)
    posePart(camera,cameraMatrix)
    // Position the moving tilt axle relative to the lens. Transport the
    // level yoke and airframe with it, never moving the supplied viewpoint.
    pivot.set(0,0,lensOffset).applyMatrix4(cameraMatrix)
    posePart(yoke,local.makeRotationY(yaw).setPosition(pivot))
    const roll=max(-.35,min(.35,drone.bank||0))+.009*sin(2.94*t)
    const lean=-.051+.015*sin(2.17*t+.3)+.008*sin(4.3*t)
    hull.makeRotationFromEuler(euler.set(lean,yaw,roll,'YXZ')).setPosition(pivot)
    posePart(body,hull)
    for(let i=0;i<motors.length;i++){
      const {x,y,z,hand}=motors[i]
      // Use race time so the rotors stay in sync during replay and pause.
      const turn=hand*((253.7+i*2.7)*t+.73*sin(t*3.86+i)+i*1.22)
      local.makeRotationY(turn).setPosition(x,y,z)
      posePart(rotors[i],world.multiplyMatrices(hull,local))
    }
  }
  return {draw,group}
}
