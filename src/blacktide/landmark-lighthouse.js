import * as T from '../runtime/model-lib.js'
import {Yard,tau,sides,sin,cos,add,curve,salt,fire,iron,black,steel,brass,glass,lamp,chrome} from '../runtime/landmark-yard.js'

const slate=['salt',0x75797c], basalt=['salt',0x55595c],pine=['salt',0x295a59], brick=['fire',0xbc8765]
const polar=(a,h,r)=>[sin(a)*r,h,cos(a)*r]
const shaft=y=>4.34-y*.076

function round(g,start,profile,n=48){
  let [y,r]=start
  for(const [top,r2,c] of profile){
    for(let i=0;i<n;i++){
      const a=i*tau/n,b=(i+1)*tau/n
      const u=i*.52,v=y*.23,u1=(i+1)*.52,v1=v+Math.hypot(top-y,r2-r)*.23
      g.panel(polar(a,y,r),polar(b,y,r),polar(b,top,r2),polar(a,top,r2),c,1,
        [[u,v],[u1,v],[u1,v1],[u,v1]])
    }
    y=top;r=r2
  }
}

// The openings follow the batter of the tower. Each arch has individual
// voussoirs, a recessed fanlight, sash bars and a projecting stone sill.
function arch(g,az,base,door=false){
  const w=door?.82:.5,h=door?2.36:1.55,d=door?.31:.18
  function P(x,y,z=0){
    const p=polar(az,y+base,shaft(y+base)+z)
    return add(p,[cos(az),0,-sin(az)],x)
  }
  g.panel(P(-w,0,.048),P(w,0,.048),P(w,h,.048),P(-w,h,.048),door?pine:glass)
  for(const s of sides){
    g.beam(P(s*(w+.085),-.035,.045),P(s*(w+.085),h+.04,.045),.28,.39,salt)
    g.rod(P(s*w,0,.14),P(s*w,h,.14),.054,iron,7)
  }
  for(const [y,t] of [[0,.21],[h,.095]])g.beam(P(-w-.33,y,.11),P(w+.33,y,.11),.49,t,salt)
  if(door){
    for(let i=-4;i<=4;i++)g.rod(P(i*.168,0,.066),P(i*.168,h,.066),.019,iron,5)
    for(const y of [.37,h-.37])g.beam(P(-w,y,.092),P(.18,y,.092),.051,.095,black)
    g.rod(P(.59,1.15,.064),P(.59,1.15,.204),.065,brass)
  }else{
    g.rod(P(0,0,.09),P(0,h,.09),.041,chrome,6)
    for(const k of [.31,.68])g.rod(P(-w,h*k,.094),P(w,h*k,.094),.041,chrome,6)
  }
  const arc=(i,r,z)=>P(cos(i*tau/24)*r,h+sin(i*tau/24)*r,z)
  for(let i=0;i<12;i++){
    const t=i===5||i===6?.087:0,R=w+.23+t,z=.2+t
    g.tri(P(0,h,.051),arc(i,w,.05),arc(i+1,w,.05),glass)
    g.panel(arc(i,w,z),arc(i,R,z),arc(i+1,R,z),arc(i+1,w,z),salt,.86+.13*(i%2))
    for(const r of [w,R])g.panel(arc(i,r,z),arc(i+1,r,z),arc(i+1,r,-d),arc(i,r,-d),salt,.68)
    if(i%3===0)g.rod(P(0,h,.08),arc(i,w,.1),.033,chrome,5)
  }
}

function tower(g){
  round(g,[-2,5.08],[
    [.61,5.08,basalt],[.84,4.87,slate],[1.04,4.87,basalt],[1.13,4.26,slate],
    [6.8,shaft(6.8),salt],[11.3,shaft(11.3),fire],[16.4,shaft(16.4),salt],
    [20.9,shaft(20.9),fire],[24.34,shaft(24.34),salt],
    [24.48,2.77,salt],[24.61,2.78,basalt],[24.92,2.47,salt],[25.3,2.5,salt],
    [26.2,3.8,slate],[26.33,4.09,basalt],[26.64,4.09,iron],[26.75,3.93,steel],
    [26.75,2.29,slate],[27.73,2.29,fire],[27.8,2.4,iron],[27.97,2.4,black],[28,2.15,iron]
  ])
  g.rod([0,27.88,0],[0,28.015,0],2.19,iron,32)
  for(const y of [6.8,11.3,16.4,20.9,24.5]){
    const r=shaft(y)
    g.hoop([0,y,0],[r,0,0],[0,0,r],.049,slate,48,5)
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24
    g.beam(polar(a,24.44,2.5),polar(a,26.35,3.92),.197,.26,iron)
    g.beam(polar(a,25.39,2.46),polar(a,26.35,3.46),.18,.18,steel)
    g.rod(polar(a,26.72,3.84),polar(a,27.94,3.84),.053,black,6)
    g.rod(polar(a,27.86,3.84),polar(a,28,3.84),.085,brass,6)
  }
  for(const y of [26.91,27.36,27.9])g.hoop([0,y,0],[3.84,0,0],[0,0,3.84],y>27.5?.066:.035,iron,48,6)
  for(let j=0;j<4;j++)for(let i=0;i<3;i++)arch(g,tau*(.125+j*.25),[3.35,12.41,21.64][i])
  for(let j=0;j<4;j++)for(const y of [7.89,17.38])arch(g,tau*j/4,y)
  arch(g,tau/4,1.06,true)
  for(let i=0;i<8;i++){
    const top=1.09-i*.188
    g.box([4.79+i*.31,(top-1.6)/2,0],i?.335:1.17,top+1.6,2.31,i%2?slate:basalt)
  }
  for(const s of sides){
    for(const i of [0,3,7])g.rod([4.79+.31*i,1-i*.188,s*1.14],[4.79+.31*i,1.97-i*.188,s*1.14],.053,iron)
    g.rod([4.79,1.97,s*1.14],[7.05,.6,s*1.14],.055,iron)
  }
  // Lightning conductor runs continuously from the gallery to the earth.
  g.rod(polar(-.4,.4,4.404),polar(-.4,25.92,2.47),.049,brass)
  for(let i=2;i<26;i+=2)g.rod(polar(-.4,i,shaft(i)-.03),polar(-.4,i,shaft(i)+.109),.072,iron)
}

function lantern(g){
  const R=2.131
  for(let i=0;i<12;i++){
    const a=tau*i/12,b=a+tau/12
    g.rod(polar(a,27.9,R),polar(a,31.29,R),.087,iron,8)
    for(const y of [28,31.08])g.rod(polar(a,y-.082,R),polar(a,y+.086,R),.159,brass)
    g.rod(polar(a,28,R),polar(b,31.13,R),.025,iron,5)
  }
  for(const y of [28.58,30.52])g.hoop([0,y,0],[R,0,0],[0,0,R],.048,iron,12)
  g.rod([0,31.08,0],[0,31.26,0],2.51,black,32)
  round(g,[31.15,2.53],[
    [31.36,2.53,iron],[31.45,2.39,fire],[31.6,2.34,fire],[32.08,2.03,fire],
    [32.55,1.52,fire],[32.86,.91,fire],[33.05,.41,fire],[33.17,.4,black],
    [33.23,.57,brass],[33.5,.57,iron],[33.77,.16,black],[33.8,.028,brass]
  ],36)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    g.tube([[31.43,2.41],[31.61,2.36],[32.1,2.05],[32.57,1.54],[32.88,.93],[33.07,.42]].map(([h,r])=>polar(a,h,r)),.043,brick,5)
  }
  g.rod([0,33.18,0],[0,35.81,0],.073,brass,8,.031)
  g.rod([0,34.87,-1.34],[0,34.87,1.49],.05,iron,6)
  g.tri([0,34.51,1.07],[0,35.23,1.07],[0,34.87,1.72],brass)
  for(const k of sides)g.panel([0,34.87,-.54],[0,34.87,-1.25],[0,34.87+k*.43,-1.51],[0,34.87+k*.43,-.83],brass)
}

function optic(rotor,materials){
  const g=new Yard(materials),prism=['lamp',0xffe6a3]
  g.rod([0,-1.55,0],[0,1.56,0],.25,brass)
  for(const k of sides){
    g.rod([0,k*1.18,0],[0,k*1.28,0],1.27,brass,24)
    g.rod([0,0,k*.54],[0,0,k*1.07],1.16,prism,32,1.02)
    for(let j=1;j<=7;j++){
      const r=j*.148
      g.hoop([0,0,k*(1.134-j*.007)],[r,0,0],[0,r,0],.044,j===7?brass:lamp,24)
    }
    g.rod([0,0,k*1.03],[0,0,k*1.27],.28,prism,24,.154)
    for(let i=-6;i<6;i++){
      const a=i*tau/32,b=(i+1)*tau/32
      const p=(a,y)=>[k*1.24*cos(a),y,1.24*sin(a)]
      g.panel(p(a,-1.2),p(a,1.2),p(b,1.2),p(b,-1.2),i%2?brass:iron)
    }
  }
  g.finish(rotor,'Fresnel turntable',false)
  // Two opposed cones with a soft core. Depth testing hides the light behind
  // masonry and the lantern posts. The falloff is encoded in vertex alpha.
  const xyz=[],rgba=[],index=[],n=18
  for(const k of sides)for(const aperture of [.019,.031,.046,.066,.09]){
    const start=xyz.length/3
    for(const [z,falloff] of [[1.14,1],[9,.88],[42,.43],[90,.17],[163,0]]){
      const r=.7+aperture*z
      for(let j=0;j<n;j++){
        const a=tau*j/n,i=xyz.length/3
        xyz.push(r*sin(a),r*cos(a)*.89,k*z)
        rgba.push(1,.75,.39,falloff*(.019-.13*aperture))
        const b=j===n-1?i-n+1:i+1
        if(i>=start+n)index.push(i-n,b-n,b,i-n,b,i)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  geo.setIndex(index)
  const mat=new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,
    depthWrite:false,blending:T.AdditiveBlending})
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Twin rotating beams'
  rotor.add(mesh)
}

function windowFrame(g,p,shutters=false){
  const beam=(x,y,u,v,r,c,d=.125)=>g.beam(p(x,y,d),p(u,v,d),r,r,c)
  g.panel(p(-.59,0,.076),p(.59,0,.076),p(.59,1.55,.076),p(-.59,1.55,.076),glass)
  for(const s of sides){
    beam(s*.605,-.04,s*.605,1.56,.106,salt)
    if(!shutters)continue
    for(let i=0;i<4;i++){
      const x=s*(.76+i*.118)
      g.beam(p(x,-.004,.079),p(x,1.55,.079),.117,.117,pine,1-.06*(i%3))
    }
    for(const y of [.23,1.24])beam(s*.666,y,s*1.186,y,.063,iron,.144)
  }
  for(const y of [0,1.55])g.beam(p(-.746,y,.116),p(.746,y,.116),.29,.116,salt)
  for(const y of [.51,1.01])beam(-.6,y,.6,y,.04,chrome)
  beam(0,0,0,1.54,.064,chrome)
}

function cottage(g,x,z,a,b,h,keeper){
  const top=h+a*.68,p=(u,y,v)=>[u+x,y,z+v]
  g.box(p(0,-.61,0),2*a+.21,2.24,2*b+.21,basalt)
  g.box(p(0,.51,0),2*a+.35,.2,2*b+.35,slate)
  g.box(p(0,h*.5+.27,0),2*a,h-.53,2*b,salt)
  // Battered weatherboards overlap the masonry plinth.
  const boards=Math.floor((h-.58)/.187)
  for(let i=0;i<boards;i++){
    const y=.58+i*(h-.58)/boards
    g.box(p(0,y,0),2*a+.055,.038,2*b+.058,salt,.74)
  }
  for(const s of sides){
    const gable=(u,y,d)=>p(u,y,s*(b+d))
    g.tri(gable(-a*s,h,0),gable(a*s,h,0),gable(0,top,0),salt)
    for(const k of sides){
      g.box(p(k*a,h*.5+.27,s*b),.176,h-.38,.176,salt)
      if(keeper)windowFrame(g,(u,y,d)=>gable(u+k*a*.484,y+1.41,d))
    }
    if(!keeper)windowFrame(g,(u,y,d)=>gable(u,y+1.29,d),true)
    const lip=s*(a+.42),roof=fire
    const end=b+.483
    const P=(u,y,v)=>p(u,y,v*end)
    const eave=h-.28
    g.panel(P(lip,eave,s),P(lip,eave,-s),P(0,top,-s),P(0,top,s),roof)
    g.beam(P(lip,eave,-1),P(lip,eave,1),.124,.233,salt)
    g.rod(P(lip+s*.104,eave-.04,-1),P(lip+s*.104,eave-.04,1),.087,iron,8)
    for(const k of sides){
      g.beam(P(lip,eave-.05,k),P(0,top-.05,k),.122,.224,salt)
      const outlet=lip+s*.104,d=(u,y,v=0)=>p(u,y,k*(b-.18+v))
      g.tube([d(outlet,eave),d(outlet,eave-.25),d(s*(a+.15),eave-.51),
        d(s*(a+.15),.75),d(s*(a+.28),.38),d(s*(a+.28),-.58)],.071,iron,6)
    }
    const seams=Math.ceil(2*end/.485)
    for(let i=0;i<=seams;i++){
      const f=2*i/seams-1
      g.beam(P(lip,eave+.023,f),P(0,top+.023,f),.057,.069,brick)
    }
    for(const k of sides)windowFrame(g,(u,y,d)=>p(s*(a+d),y+1.27,u+k*.586*b),keeper)
    const vent=(u,y,d)=>gable(u,y+h+.46,d)
    g.panel(vent(-.48,0,.04),vent(.48,0,.04),vent(.48,.53,.04),vent(-.48,.53,.04),black)
    for(let j=0;j<5;j++)g.beam(vent(-.54,j*.113,.078),vent(.54,j*.113,.078),.101,.055,pine)
  }
  g.rod(p(0,top,-b-.546),p(0,top,b+.546),.113,brick,9)
  const chimney=(y,dx=0)=>p(-a*.39+dx,y,b*.43)
  g.box(chimney(top),.88,2.62,.83,brick)
  for(let j=0;j<9;j++)g.box(chimney(top-.36+.183*j),.9,.034,.845,slate)
  for(const y of [1.1,1.34])g.box(chimney(top+y),1.04,.126,1.023,basalt)
  for(const k of sides){
    g.rod(chimney(top+1.37,.23*k),chimney(top+1.98,.23*k),.152,brick)
    g.rod(chimney(top+1.95,.23*k),chimney(top+2,.23*k),.192,iron)
  }
  // The storm porch faces the road, isolated from the main roof gutters.
  const f=(u,y,v)=>p(a+u,y,v)
  g.box(f(.054,1.692,0),.084,2.32,1.25,pine)
  for(let i=-4;i<=4;i++)g.box(f(.1,1.74,i*.127),.024,2.207,.019,iron)
  for(const k of sides){
    g.box(f(.14,1.7,k*.676),.187,2.334,.14,salt)
    g.box(f(1.34,1.73,k*1.274),.14,2.26,.14,pine)
    g.beam(f(1.34,2.31,k*1.274),f(.685,2.965,k*1.274),.109,.112,pine)
    g.beam(f(.11,1.57,k*1.274),f(1.34,1.57,k*1.274),.111,.113,pine)
    for(let i=0;i<6;i++)g.box(f(.22+i*.187,1.039,k*1.277),.05,.954,.05,salt)
    g.beam(f(-.064,3.35,k*1.39),f(1.642,2.731,k*1.39),.144,.201,salt)
    const light=y=>f(.221,y,k*.941)
    g.rod(light(2.49),light(2.65),.103,lamp)
    g.rod(light(2.65),light(2.81),.19,iron,8,.039)
    g.rod(f(0,2.5,k*.941),light(2.5),.096,iron)
  }
  g.beam(f(-.05,3.36,0),f(1.67,2.748,0),2.79,.138,fire)
  g.box(f(.778,-.057,0),1.48,1.316,2.79,slate)
  for(let i=0;i<6;i++)g.box(f(1.557+i*.3,-.56-.093*i,0),.388,1.964-.186*i,2.106,i%2?slate:basalt)
  g.box(f(.136,2.875,0),.198,.14,1.52,salt)
  g.rod(f(.084,1.54,.427),f(.247,1.54,.427),.054,brass)
}

function perimeter(g,ground){
  const posts=(a,b,n)=>{
    const point=(j,h)=>{
      const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n
      return [x,ground(x,z)+h,z]
    }
    for(let i=0;i<=n;i++){
      g.box(point(i,.271),.198,1.736,.198,salt)
      g.box(point(i,1.115),.238,.1,.238,pine)
      if(i)for(const y of [.337,.859])g.beam(point(i-1,y),point(i,y),.116,.156,salt)
    }
  }
  for(const s of sides){
    posts([-7.01,s*20.78],[7.74,s*20.78],7)
    posts([7.74,s*2.35],[7.74,s*20.71],9)
    const y=ground(7.74,s*2.35)
    g.box([7.74,y+.278,s*2.35],.515,2.32,.515,basalt)
    g.box([7.74,y+1.44,s*2.35],.598,.137,.598,slate)
    const post=h=>[7.74,y+h,s*2.35]
    g.rod(post(1.46),post(1.62),.207,iron)
    g.rod(post(1.57),post(1.9),.139,lamp)
    g.rod(post(1.9),post(2.11),.223,iron,8,.055)
  }
  posts([-6.98,20.72],[-6.98,-20.71],19)
  // A pair of lifesaving rings on a post near the launch path.
  for(const z of [-5.45,6.32]){
    const x=6.48,h=ground(x,z)
    g.box([x,h+.749,z],.143,2.14,.176,iron)
    g.box([x+.081,h+1.117,z],.092,1.129,1.167,pine)
    const p=t=>[x+.239,h+1.17+.433*cos(t),z+.433*sin(t)]
    for(let i=0;i<8;i++)g.tube(curve(5,t=>p((i+t)*tau/8)),.088,i%2?fire:salt,7,false)
    g.hoop([x+.236,h+1.17,z],[0,.557,0],[0,0,.557],.021,chrome,24,4)
  }
}

export function lightstation(group,materials,ground){
  const g=new Yard(materials,true)
  tower(g)
  lantern(g)
  cottage(g,-.68,-12.49,3.68,5.47,4.31,true)
  cottage(g,-2.14,13.07,2.76,3.632,3.68,false)
  perimeter(g,ground)
  g.finish(group,'Cape station')
  const rotor=new T.Group()
  rotor.name='Fresnel drive'
  rotor.userData.animated=true
  rotor.position.y=29.54
  group.add(rotor)
  optic(rotor,materials)
  return rotor
}
