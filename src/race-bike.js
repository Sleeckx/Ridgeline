import {REAR_TEETH} from './tire.js'
import {Color,Vector3} from './runtime/model-lib.js'
import {Vector2} from 'three/src/math/Vector2.js'
import {CatmullRomCurve3} from 'three/src/extras/curves/CatmullRomCurve3.js'
import {ShapeUtils} from 'three/src/extras/ShapeUtils.js'
import {Fabrication,STEEL,ALLOY,INK,RUBBER,IVORY} from './machine.js'

const {PI,sin,cos,hypot,abs,min,max}=Math
const FLAME=0xf45206,RED=0xc82700,AMBER=0xffac20,CHALK=0xfff9e9
const FOAM=0x141418,BASALT=0x27272c,WEAVE=0x38383e,SOOT=0x0b0b0e
const TITANIUM=0x897a67,CHROME=0xd0d5da,GOLD=0xca872e,BRONZE=0x8c603a
const pair=[-1,1],zero=[0,0,0],vec=p=>new Vector3(...p)
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i])
const sub=(a,b)=>add(a,b,-1)
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const unit=v=>v.map(x=>x/hypot(...v))
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const dye=new Color()

// Each pivot gets a single indexed mesh. Shallow stamped edges and painted
// graphics use the same local planes as the parent cowl, including its rake.
class Shop extends Fabrication{
  constructor(portable){super();this.lite=portable}
  point(p,n,c,r,m){
    const i=this.xyz.length/3
    dye.setHex(c)
    this.xyz.push(...p);this.normal.push(...n);this.color.push(dye.r,dye.g,dye.b)
    this.st.push(r,m)
    return i
  }
  face(a,b,c,d,normal,color,r=.3,m=.08){
    const n=unit(cross(sub(b,a),sub(c,a)))
    const flip=dot(normal,n)<0
    const front=flip?n.map(v=>-v):n
    const i=this.xyz.length/3
    for(const p of [a,b,c,d])this.point(p,front,color,r,m)
    if(flip)this.indices.push(i,i+2,i+1,i,i+3,i+2)
    else this.indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  plate(plane,outline,color,lift=0,depth=0,r=.29,m=.07,bevel=0){
    const contour=outline.map(([u,v])=>new Vector2(u,v))
    const faces=ShapeUtils.triangulateShape(contour,[])
    const u=outline.reduce((n,p)=>n+p[0],0)/outline.length
    const v=outline.reduce((n,p)=>n+p[1],0)/outline.length
    const facing=unit(cross(sub(plane(1,0,0),plane(0,0,0)),sub(plane(0,1,0),plane(0,0,0))))
    const flip=dot(facing,sub(plane(0,0,1),plane(0,0,0)))<0
    const normal=flip?facing.map(n=>-n):facing
    const top=outline.map(([x,y])=>plane(x,y,lift))
    const base=outline.map(([x,y])=>plane(x,y,lift-depth))
    const cap=(points,front)=>{
      const offset=this.xyz.length/3
      for(const p of points)this.point(p,front?normal:normal.map(n=>-n),color,r,m)
      for(const [a,b,c] of faces)this.indices.push(offset+a,offset+(front!==flip?b:c),offset+(front!==flip?c:b))
    }
    cap(top,true)
    if(!depth)return
    cap(base,false)
    const shoulder=bevel?outline.map(([x,y])=>plane(x+(x-u)*bevel,y+(y-v)*bevel,lift-depth*.32)):top
    const sign=ShapeUtils.isClockWise(contour)!==flip?-1:1
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length
      const side=cross(sub(top[j],top[i]),normal).map(x=>x*sign)
      if(bevel)this.face(top[i],shoulder[i],shoulder[j],top[j],side,color,r,m)
      this.face(shoulder[i],base[i],base[j],shoulder[j],side,color,r,m)
    }
  }
  // Continuous bent tubing without a stack of visible cylinder end caps.
  pipe(points,radius,color,rough=.3,metal=.8,facets=10,steps=0){
    const path=steps?new CatmullRomCurve3(points.map(vec)).getPoints(steps).map(v=>v.toArray()):points
    const n=this.lite?min(facets,7):facets
    let up
    for(let i=0;i<path.length;i++){
      const t=unit(sub(path[min(i+1,path.length-1)],path[max(0,i-1)]))
      if(!up)up=abs(t[1])<.9?[0,1,0]:[1,0,0]
      const side=unit(cross(up,t))
      up=cross(t,side)
      const radiusAt=typeof radius==='number'?radius:radius(i/(path.length-1))
      const first=this.xyz.length/3
      for(let j=0;j<n;j++){
        const a=2*PI*j/n
        const norm=add(side.map(x=>x*cos(a)),up,sin(a))
        const p=this.point(add(path[i],norm,radiusAt),norm,color,rough,metal)
        if(i){
          const q=first+(j+1)%n
          this.indices.push(p-n,q-n,q,p-n,q,p)
        }
      }
    }
  }
  bolt(a,axis,r=.007,color=CHROME){
    this.rod(add(a,axis,-r*.68),add(a,axis,r*.36),r,color,r,.29,.88,6)
    if(!this.lite)this.rod(add(a,axis,r*.26),add(a,axis,r*.41),r*.44,ALLOY,r*.44,.54,.73,6)
  }
}

// Cut-corner racing numerals. Plane coordinates run left-to-right as seen
// from outside the bike, so "01" stays legible on either side of the tank.
function number(g,plane,x,y,height,c=CHALK,lift=.002,shear=.147){
  const digit=(path)=>g.plate((u,v,l)=>plane(x+height*(u+shear*v),y+height*v,l),
    path,c,lift,0,.32,.045)
  digit([[-.59,0],[-.59,.34],[-.45,.5],[-.016,.5],[.064,.39],[.064,0],[-.158,0],[-.158,.285],[-.37,.285],[-.37,0]])
  digit([[-.59,0],[-.59,-.34],[-.466,-.5],[-.064,-.5],[.064,-.388],[.064,0],[-.158,0],[-.158,-.285],[-.37,-.285],[-.37,0]])
  digit([[.134,.334],[.33,.5],[.548,.5],[.548,-.5],[.295,-.5],[.295,.215],[.134,.111]])
}

// Injection-moulded fenders with folded side returns, ridged centre spine,
// pinstripes and a continuous, recessed underside. Stripe boundaries are
// shared edges between the panels, including the swept ends of each decal.
function mudguard(g,back){
  const rows=back?[
    [.245,.899,.102,.41],[.414,.961,.123,.46],[.555,.993,.128,.47],
    [.605,1.001,.127,.48],[.671,1.013,.124,.58],[.72,1.02,.12,.65],
    [.842,1.036,.109,.69],[.877,1.038,.106,.64],[.914,1.035,.10,.41],
    [.947,1.026,.092,.04],[.972,1.017,.082,.01]
  ]:[
    [-1.125,.887,.061,.01],[-1.11,.899,.087,.05],[-1.045,.914,.099,.23],
    [-.968,.916,.101,.39],[-.861,.91,.095,.46],[-.714,.89,.091,.47],
    [-.623,.876,.095,.52],[-.538,.866,.1,.51],[-.42,.823,.076,.31],[-.344,.767,.066,.23]
  ]
  const colors=back?[FLAME,INK,FLAME,FLAME,INK,INK,INK,FLAME,FLAME,FLAME]:
    [FLAME,FLAME,FLAME,INK,INK,INK,FLAME,FLAME,RED]
  const profile=(i,s)=>{
    const [z,y,w,opening]=rows[i],k=max(.24,opening)
    const positions=[0,.73*k,.94*k,k,min(.79,k+.13),.839,.952,1]
    const drop=[0,.001,.003,.004,.006,.008,.019,.042]
    const sweep=back?(i===rows.length-1?.031:i===rows.length-2?.019:0):
      i===0?-.029:i===1?-.018:0
    return positions.map((x,j)=>[s*w*x,y-drop[j]*(.72+.28*w/.12),z-sweep*x*x])
  }
  for(const s of pair){
    const base=p=>[p[0],p[1]-.009,p[2]]
    for(let i=0;i+1<rows.length;i++){
      const a=profile(i,s),b=profile(i+1,s)
      const accent=colors[i]===INK
      const colorsAt=accent?[INK,INK,CHALK,RED,FLAME,FLAME,RED]:
        [colors[i],colors[i],colors[i],FLAME,FLAME,FLAME,RED]
      for(let j=0;j+1<a.length;j++){
        const normal=[s*.2,1,0]
        g.face(a[j],a[j+1],b[j+1],b[j],normal,colorsAt[j],.236,.058)
        g.face(base(a[j]),base(a[j+1]),base(b[j+1]),base(b[j]),[0,-1,0],BASALT,.67,.05)
        for(const [points,d] of [[a,i===0?-1:0],[b,i===rows.length-2?1:0]]){
          if(d)g.face(points[j],points[j+1],base(points[j+1]),base(points[j]),[0,0,d],RED)
        }
      }
      g.face(a[7],b[7],base(b[7]),base(a[7]),[s,0,0],INK)
    }
  }
  if(back){
    const panel=(x,y,l)=>[x,1.02855-.1311*y+l,.785-y]
    number(g,panel,0,0,.098,CHALK,.00135)
    g.plate(panel,[[-.032,-.057],[.053,-.057],[.058,-.052],[-.025,-.052]],FLAME,.0015)
    for(const s of pair){
      g.bolt([s*.048,1.008,.645],[0,1,-.15],.0078)
      g.plate((u,v,l)=>[s*u,1.035-.263*v-.123*u+l,.916+v],
        [[.008,.002],[.078,-.014],[.056,.004],[.008,.012]],INK,.0037)
    }
  }
}

function seatAndFairings(g){
  mudguard(g,true)
  g.shell([[0,.879,-.397,.062,.067],[0,.881,-.27,.125,.11],[0,.844,-.106,.116,.099],
    [0,.83,.082,.111,.094],[0,.856,.238,.117,.091],[0,.921,.46,.115,.055],
    [0,.946,.56,.091,.021]],FLAME,.28,.06,true,20,.59)
  // Airbox, rubber roost flap, filler and vent hose.
  g.shell([[0,.766,.106,.105,.115],[0,.793,.226,.13,.112],[0,.855,.33,.109,.077]],BASALT,.58,.04,true,12,.54)
  g.box([0,.716,.313],[.152,.227,.014],RUBBER,[-.27,0,0],.83,.012)
  g.rod([0,.975,-.318],[0,1.015,-.318],.051,INK,.047,.45,.13,14)
  g.rod([0,1.013,-.318],[0,1.019,-.318],.039,ALLOY,.037,.31,.8,12)
  g.pipe([[0,1.012,-.318],[0,1.089,-.33],[0,1.082,-.4],[0,1.023,-.418]],.005,INK,.7,.01,6,9)
  // Grip ribs follow the changing crown of the saddle.
  const pad=[[0,.978,-.271,.073,.017],[0,.949,-.177,.095,.031],[0,.929,-.019,.107,.04],
    [0,.938,.168,.111,.045],[0,.965,.373,.122,.046],[0,.991,.513,.117,.034],
    [0,1.001,.562,.104,.024],[0,.998,.592,.092,.008],[0,.997,.596,.086,.002]]
  g.shell(pad,FOAM,.856,.014,true,24,.56)
  for(let i=0;i<8;i++){
    const z=.224+i*.043
    const y=z<.373?.983+(z-.168)*.1366:1.011+(z-.373)*.1
    const w=z>.51?.099:.108
    g.pipe([[-w,y-.013,z],[-.085,y-.002,z],[-.05,y,z],[0,y,z-.006],[.05,y,z],[.085,y-.002,z],[w,y-.013,z]],.0052,i%3===0?RED:WEAVE,.87,.018,7)
  }
  for(const s of pair){
    g.pipe(pad.slice(1,-1).map(([x,y,z,rx,ry])=>[s*rx*.91,y+ry*.68,z]),.0039,RED,.81,.02,6)
    // Radiator vanes, frame windows and forward-swept tank shroud.
    g.box([s*.088,.751,-.277],[.08,.223,.055],ALLOY,[.28,-s*.2,0],.32,.81)
    for(let i=0;i<9;i++)g.box([s*.088,.663+i*.023,-.337+i*.0065],[.081,.008,.025],
      STEEL,[.37,-s*.2,0],.31,.75)
    const shroud=(u,v,l)=>[s*(.158-u*.088+(v-.8)*.067+l),v,-.233-u]
    const panel=(pts,c,l=.002,h=0)=>g.plate(shroud,pts,c,l,h,.278,.078,h?.027:0)
    panel([[-.24,.862],[-.118,.933],[.061,.958],[.169,.919],[.128,.793],
      [.046,.641],[-.031,.718],[-.056,.775],[-.182,.8]],FLAME,0,.046)
    panel([[-.216,.856],[-.108,.919],[.138,.908],[.032,.816],[-.089,.811]],INK)
    panel([[-.161,.873],[.119,.898],[-.045,.857],[-.113,.85]],CHALK,.0033)
    panel([[-.083,.838],[.139,.894],[.074,.832],[-.027,.825]],RED,.0034)
    panel([[.014,.791],[.144,.895],[.116,.797],[.036,.696],[.065,.788]],IVORY)
    panel([[-.09,.801],[.036,.809],[-.025,.78]],BASALT)
    for(let i=0;i<3;i++)panel([[.039-i*.026,.751+i*.004],[.058-i*.026,.778+i*.004],[.044-i*.026,.773+i*.004]],INK)
    for(const [u,v] of [[-.105,.901],[.066,.825],[.044,.699]])g.bolt(shroud(u,v,.005),[s,0,0])
    // White race board and rear side vents bracket the silencer.
    const race=(u,v,l)=>[s*(.151-u*.048+.034*(v-.85)+l),v,.326+u]
    const board=(pts,c,l=.002,d=0)=>g.plate(race,pts,c,l,d,.293,.057,d?.039:0)
    board([[-.231,.884],[-.181,.791],[-.092,.711],[.023,.733],[.239,.901],
      [.266,.95],[.102,.96],[-.074,.923]],CHALK,0,.042)
    board([[-.182,.877],[-.107,.756],[.006,.772],[.209,.945],[.096,.943],[-.061,.913]],INK)
    board([[.018,.751],[.081,.781],[.24,.931],[.189,.904]],FLAME,.003)
    board([[.051,.803],[.14,.86],[.215,.935],[.12,.893]],RED,.0032)
    board([[-.196,.86],[-.132,.775],[-.137,.804]],FLAME)
    number(g,(u,v,l)=>race(-s*u-.035,v,l),0,.843,.116,CHALK,.004)
    for(const [u,v] of [[-.192,.871],[.192,.915]])g.bolt(race(u,v,.005),[s,0,0])
    for(let i=0;i<3;i++)g.plate(race,[[-.011+i*.028,.926+i*.004],[.02+i*.028,.943+i*.004],[.003+i*.028,.937+i*.004]],INK,.003)
  }
}

function frameAndMotor(g){
  const rail=(path,r,c=FLAME)=>g.pipe(path,r,c,.318,.57,12)
  g.rod([0,.851,-.465],[0,1.033,-.395],.053,ALLOY,.049,.35,.76,12)
  for(const s of pair){
    const x=[s,0,0]
    rail([[s*.04,.977,-.409],[s*.078,.806,-.337],[s*.125,.528,-.241],
      [s*.128,.423,-.204],[s*.121,.362,-.163],[s*.119,.354,.105],[s*.114,.395,.15],
      [s*.109,.621,.141],[s*.083,.796,.111]],.023)
    rail([[s*.04,.946,-.396],[s*.098,.844,-.199],[s*.11,.697,.082],[s*.107,.621,.159]],.034,RED)
    rail([[s*.118,.602,.142],[s*.091,.746,.362],[s*.079,.931,.582]],.017,ALLOY)
    rail([[s*.112,.768,.102],[s*.09,.924,.507],[s*.072,.942,.591]],.014,STEEL)
    g.rod([s*.091,.395,.076],[s*.135,.395,.076],.049,ALLOY,.042,.32,.78,14)
    g.bolt([s*.139,.395,.076],x,.022,STEEL)
    g.pipe([[s*.058,.636,-.211],[s*.089,.608,-.288],[s*.123,.644,-.328],[s*.113,.724,-.327]],.012,RUBBER,.64,.04,8,10)
    // Serrated footrest, peg hinge and shift/brake lever.
    g.rod([s*.113,.388,.08],[s*.208,.388,.08],.019,ALLOY,.013,.32,.81)
    for(const d of pair)g.box([s*.18,.388,.08+d*.03],[.092,.024,.012],STEEL,zero,.39,.79)
    for(const a of [.141,.183,.22])g.box([s*a,.39,.08],[.012,.025,.062],ALLOY,zero,.38,.72)
    if(!g.lite)for(let i=0;i<6;i++)for(const d of pair){
      g.box([s*(.14+i*.016),.4,.08+d*.03],[.011,.011,.01],STEEL,[0,0,.68],.38,.83)
    }
    g.pipe([[s*.136,.427,.022],[s*.168,.405,-.03],[s*.167,.398,-.092],[s*.192,.398,-.108]],.008,STEEL,.34,.81,8)
    g.rod([s*.174,.398,-.108],[s*.216,.398,-.108],.012,INK,.011,.63,.03)
    // Concentric cast side covers with stepped rims and socket heads.
    const caseY=s>0?.48:.493,caseZ=s>0?-.048:-.06,r=s>0?.101:.091
    const cap=(u,v,r1,r2,c,rough=.39)=>g.rod([s*u,caseY,caseZ],[s*v,caseY,caseZ],
      r1,c,r2,rough,.81,g.lite?14:24)
    cap(.066,.121,r,r,ALLOY)
    cap(.118,.132,r+.001,r-.01,STEEL)
    cap(.129,.143,r-.01,r-.018,TITANIUM)
    cap(.14,.147,r-.032,r-.035,ALLOY)
    cap(.145,.15,.032,.029,STEEL)
    g.bolt([s*.151,caseY,caseZ],x,.016,TITANIUM)
    for(let i=0;i<8;i++){
      const a=i*PI/4,y=caseY+cos(a)*(r-.017),z=caseZ+sin(a)*(r-.017)
      g.bolt([s*.143,y,z],x,.0069)
      if(!g.lite)g.rod([s*.145,caseY+cos(a)*.033,caseZ+sin(a)*.033],[s*.139,y,z],.005,TITANIUM,.009,.42,.71,6)
    }
    for(let i=0;i<3;i++)g.rod([s*.125,.538+i*.025,-.119],[s*.128,.56+i*.025,-.047],.005,STEEL,.004,.37,.67,6)
    g.bolt([s*.125,.627,.14],x,.0125)
  }
  g.oval([0,.493,-.023],[.12,.132,.197],ALLOY,zero,.384,.8)
  g.box([0,.623,-.136],[.19,.212,.147],ALLOY,[-.277,0,0],.46,.65)
  for(let i=0;i<8;i++)g.box([0,.542+i*.0199,-.107-i*.006],[.23,.009,.167],STEEL,[-.27,0,0],.31,.78)
  g.box([0,.709,-.158],[.215,.063,.17],TITANIUM,[-.27,0,0],.39,.7)
  g.rod([-.114,.713,-.151],[.115,.713,-.151],.042,ALLOY,.042,.341,.81,12)
  // Formed bash plate with a kicked-up leading lip.
  g.box([0,.333,-.051],[.249,.026,.338],BASALT,[-.011,0,0],.48,.46)
  g.box([0,.385,-.244],[.23,.141,.029],BASALT,[-.47,0,0],.49,.45)
  for(let i=-2;i<=2;i++)g.box([i*.036,.383,-.262],[.014,.086,.009],SOOT,[-.47,0,0],.67,.11)
}

function muffler(g){
  g.pipe([[.057,.623,-.171],[.09,.582,-.281],[.15,.569,-.282],[.171,.568,-.167],
    [.163,.56,.052],[.165,.631,.233],[.171,.71,.36],[.179,.75,.451]],
    t=>.025+.005*t,TITANIUM,.278,.81,14,g.lite?19:36)
  const point=z=>[.177,.728+(z-.371)*.324,z]
  const axis=unit(sub(point(.9),point(.5)))
  const surface=(z,r,a)=>add(add(point(z),[1,0,0],cos(a)*r),[0,axis[2],-axis[1]],sin(a)*r)
  // The barrel and rolled lip share a swept axis. Return the inner wall
  // into the tip instead of using a solid dark disc on the outlet.
  const profile=[
    [.365,.027,TITANIUM],[.392,.034,TITANIUM],[.422,.057,STEEL],[.449,.067,CHROME],
    [.456,.068,STEEL],[.712,.071,STEEL],[.781,.073,CHROME],[.797,.071,ALLOY],
    [.82,.067,WEAVE],[.862,.052,BASALT],[.882,.046,WEAVE],[.884,.042,STEEL],
    [.903,.04,CHROME],[.905,.036,STEEL],[.899,.033,ALLOY],[.846,.032,SOOT],[.77,.028,SOOT]
  ]
  const n=g.lite?16:28
  for(let i=1;i<profile.length;i++){
    const [z,r,c]=profile[i-1],[next,rr]=profile[i]
    const metallic=(c===WEAVE||c===BASALT) ? .24 : c===SOOT ? .11 : .871
    const rough=c===WEAVE ? .389 : c===SOOT ? .85 : .254
    for(let j=0;j<n;j++){
      const a=j*PI*2/n,b=(j+1)*PI*2/n
      const A=surface(z,r,a),B=surface(z,r,b),C=surface(next,rr,b),D=surface(next,rr,a)
      g.face(A,B,C,D,cross(sub(B,A),sub(D,A)),c,rough,metallic)
    }
  }
  g.rod(point(.747),point(.792),.052,SOOT,.049,.94,.04,14)
  for(const [z,r] of [[.451,.07],[.531,.07],[.768,.075]]){
    g.rod(point(z-.008),point(z+.008),r,ALLOY,r,.31,.79,16)
    if(z>.75||!g.lite)for(let j=0;j<8;j++){
      const a=PI*j/4
      g.bolt(surface(z,r+.002,a),[cos(a),sin(a)*axis[2],-sin(a)*axis[1]],.0048)
    }
  }
  // Heat shield over the header, with raised braided ribs and louvres.
  const guard=(u,v,l)=>[.198+l,.622+.379*u+v,.2+u-.32*v]
  g.plate(guard,[[-.158,-.017],[-.121,.032],[.141,.053],[.197,.02],[.14,-.037],[-.11,-.041]],BASALT,0,.024,.375,.235,.044)
  for(let i=0;i<5;i++){
    const u=-.092+.048*i
    g.plate(guard,[[u-.013,.017],[u+.023,.025],[u+.006,-.013],[u-.028,-.02]],SOOT,.002,0,.7,.04)
    g.plate(guard,[[u-.013,.017],[u+.023,.025],[u+.02,.02],[u-.016,.011]],WEAVE,.003,0,.42,.38)
  }
  for(const u of [-.126,.14])g.bolt(guard(u,0,.003),[1,0,0],.008)
  g.rod([.092,.93,.545],[.152,.84,.523],.015,ALLOY,.022,.38,.76)
  const tag=(u,v,l)=>[.248+l,.815+v+u*.324,.642+u-.324*v]
  g.plate(tag,[[-.092,-.021],[-.076,.023],[.092,.023],[.076,-.021]],INK,.001,.012,.342,.32,.013)
  for(let i=0;i<3;i++){
    const u=i*.045-.067
    g.plate(tag,[[u,-.013],[u+.017,.013],[u+.052,.013],[u+.032,-.013]],i===2?FLAME:CHALK,.002)
  }
}

export function chassis(portable=false){
  const g=new Shop(portable)
  frameAndMotor(g)
  seatAndFairings(g)
  muffler(g)
  return g.build()
}

// Both calipers straddle the left rotor at x=-.05. The rear caliper
// carrier follows the swing arm. The front follows the sliding axle.
function caliper(g,y,z){
  const mount=(u,v,l)=>[-.081-l,y+v,z+u]
  const points=[[-.044,-.039],[-.046,.026],[-.029,.044],[.011,.036],[.036,.016],[.031,-.027],[.014,-.044]]
  g.plate(mount,points,TITANIUM,0,.042,.37,.69,.083)
  for(const h of [-.018,.018]){
    g.rod(mount(.003,h,-.007),mount(.003,h,.009),.018,ALLOY,.016,.32,.71,10)
    g.bolt(mount(.003,h,.011),[-1,0,0],.0078)
  }
  g.rod(mount(-.024,.029,-.006),mount(-.024,.05,-.016),.007,CHROME,.005,.23,.84)
}

export function swingArm(portable=false){
  const g=new Shop(portable)
  for(const s of pair){
    const arm=(z,y,l)=>[s*(.122-z*.014+l),y,z]
    const profile=[[.056,.43],[.129,.466],[.226,.466],[.417,.42],[.746,.368],
      [.755,.32],[.706,.296],[.263,.335],[.082,.348],[.046,.372]]
    g.plate(arm,profile,STEEL,0,.04,.364,.69,.027)
    g.plate(arm,[[.128,.442],[.24,.446],[.579,.376],[.612,.345],[.268,.356],[.143,.38]],ALLOY,.0018,0,.4,.78)
    g.plate(arm,[[.151,.431],[.245,.43],[.558,.37],[.336,.369],[.199,.391]],BASALT,.003)
    g.plate(arm,[[.187,.417],[.244,.422],[.482,.377],[.371,.38]],FLAME,.0038)
    for(const z of [.261,.307,.353]){
      const y=.44-(z-.24)*.19
      g.plate(arm,[[z,y],[z+.032,y-.006],[z+.004,y-.033],[z-.015,y-.031]],CHALK,.004)
    }
    const axle=(x,z=.715)=>[s*x,.334,z]
    g.box(axle(.097,.691),[.044,.065,.114],ALLOY,[.053,0,0],.29,.73)
    g.box(axle(.119,.709),[.012,.05,.077],STEEL,zero,.36,.78)
    g.rod(axle(.121),axle(.131),.026,ALLOY,.026,.29,.8,14)
    g.bolt(axle(.134),[s,0,0],.019)
    g.rod(axle(.11,.585),axle(.11,.662),.006,STEEL,.006,.26,.74)
    g.bolt(axle(.11,.634),[0,0,1],.011)
    g.rod([s*.081,.409,.196],[s*.036,.409,.196],.041,ALLOY,.033,.31,.76)
  }
  g.rod([-.102,.409,.196],[.102,.409,.196],.027,CHROME,.027,.29,.73)
  g.rod([-.122,.334,.715],[.122,.334,.715],.016,STEEL,.016,.23,.81)
  g.rod([.043,.395,.076],[.068,.395,.076],.046,ALLOY,.045,.36,.77,18)
  caliper(g,.411,.64)
  g.pipe([[-.068,.447,.622],[-.077,.415,.557],[-.083,.432,.361],[-.096,.463,.206],[-.085,.451,.114]],.005,INK,.64,.04,7,14)
  g.plate((u,v,l)=>[.091+l,v,u],[[.467,.323],[.509,.272],[.54,.222],[.595,.207],
    [.649,.212],[.574,.286],[.562,.321]],INK,0,.046,.53,.18,.035)
  for(const [z,y] of [[.512,.295],[.577,.232]])g.bolt([.094,y,z],[1,0,0])
  return driveChain(g)
}

export function rearShock(portable=false){
  const g=new Shop(portable)
  const piston=(y,h,r,c,rough=.266,m=.85,r2=r)=>g.rod([0,y,0],[0,h,0],r,c,r2,rough,m,portable?10:16)
  piston(0,.271,.019,CHROME,.116,.967)
  piston(.119,.364,.034,TITANIUM)
  piston(.058,.093,.028,AMBER,.6,.03,.021)
  piston(.353,.418,.041,ALLOY)
  for(const y of [.044,.351,.378]){
    piston(y,y+.014,.059,STEEL)
    piston(y+.014,y+.022,.053,ALLOY)
  }
  for(const y of [0,.43]){
    g.rod([-.034,y,0],[.034,y,0],.029,ALLOY,.029,.33,.79,12)
    g.rod([-.04,y,0],[.04,y,0],.017,STEEL,.017,.26,.86,12)
    for(const s of pair)g.bolt([.044*s,y,0],[s,0,0],.013)
    piston(y,y+(y===0?.051:-.029),.025,ALLOY)
  }
  const count=portable?80:168
  const coil=Array.from({length:count+1},(_,i)=>{
    const t=i/count,a=t*PI*16
    return [.046*cos(a),.068+.283*t,.046*sin(a)]
  })
  g.pipe(coil,.0089,FLAME,.322,.25,10)
  g.rod([-.048,.349,.049],[-.048,.349,.169],.033,GOLD,.033,.33,.78,12)
  g.rod([-.048,.349,.165],[-.048,.349,.186],.034,BASALT,.029,.37,.64,10)
  g.rod([0,.374,0],[-.048,.349,.058],.028,ALLOY,.023,.34,.81,10)
  return g.build()
}

// Stanchions, axle lugs and wrap guards ride with the front hub. Their
// centreline matches the steering axis throughout the suspension stroke.
const forkZ=y=>-.726+(y-.355)*(.416/.91)
function forkLeg(g,s,y,end,r,c,r2=r,rough=.262,m=.811){
  g.rod([s*.087,y,forkZ(y)],[s*.087,end,forkZ(end)],r,c,r2,rough,m,g.lite?10:18)
}
export function sliders(portable=false){
  const g=new Shop(portable)
  for(const s of pair){
    forkLeg(g,s,.355,.813,.023,CHROME,.023,.115,.96)
    forkLeg(g,s,.327,.402,.035,ALLOY,.032)
    forkLeg(g,s,.393,.42,.032,STEEL,.027)
    const hub=x=>[s*x,.355,-.726]
    g.rod(hub(.045),hub(.115),.027,STEEL,.025,.25,.83,12)
    g.bolt(hub(.122),[s,0,0],.018)
    const shield=(u,y,l)=>[s*(.09+u+l*s),y,forkZ(y)-.048-l]
    g.plate(shield,[[-.032,.349],[-.043,.39],[-.034,.573],[-.024,.616],
      [.026,.608],[.034,.568],[.038,.386],[.02,.344]],IVORY,0,.019,.32,.05,.037)
    g.plate(shield,[[-.028,.412],[-.021,.573],[.025,.594],[.026,.488],[.004,.434]],FLAME,.002)
    g.plate(shield,[[-.021,.537],[.019,.586],[.019,.56],[-.01,.471]],INK,.003)
    const side=(u,y,l)=>[s*(.123+l),y,forkZ(y)+u]
    g.plate(side,[[-.041,.349],[.019,.351],[.022,.462],[-.011,.576],[-.04,.591]],FLAME,0,.012,.289,.06,.025)
    g.plate(side,[[-.034,.406],[.009,.448],[-.015,.554]],INK,.002)
    for(const y of [.387,.455])g.bolt(side(-.016,y,.004),[s,0,0])
  }
  caliper(g,.405,-.617)
  g.rod([-.072,.362,-.723],[-.067,.399,-.622],.018,ALLOY,.023,.37,.75)
  g.pipe([[-.065,.449,-.637],[-.078,.493,-.635],[-.101,.544,-.613],[-.094,.728,-.579]],.005,INK,.58,.02,6,9)
  return g.build()
}

export function forks(portable=false){
  const g=new Shop(portable)
  mudguard(g,false)
  for(const s of pair){
    forkLeg(g,s,.668,1.083,.033,GOLD,.035,.23,.83)
    forkLeg(g,s,.657,.685,.037,BASALT)
    forkLeg(g,s,.681,.695,.038,CHROME)
    forkLeg(g,s,.708,.828,.034,INK)
    for(let i=0;i<3;i++)forkLeg(g,s,.721+i*.028,.73+i*.028,.0349,i===1?IVORY:FLAME)
    for(const h of [.881,1.023]){
      forkLeg(g,s,h,h+.04,.042,ALLOY)
      g.rod([s*.089,h+.021,forkZ(h+.021)],[s*.011,h+.021,forkZ(h+.021)],.025,ALLOY,.032,.31,.72)
      for(const y of [h+.009,h+.032])g.bolt([s*.13,y,forkZ(y)],[s,0,0],.007)
    }
    forkLeg(g,s,1.073,1.084,.033,CHROME,.025)
    forkLeg(g,s,1.084,1.093,.018,RED)
    // Taper bar, inner collars and pivots, clutch/brake blades and grip ribs.
    const handle=x=>[s*x,1.117+.029*(x-.362),-.309+.326*(x-.362)]
    g.pipe([[0,1.053,-.395],[s*.1,1.061,-.388],[s*.188,1.109,-.368],handle(.26),handle(.413)],.014,STEEL,.243,.89,12,16)
    g.rod(handle(.288),handle(.424),.021,FOAM,.022,.79,.026,14)
    for(const x of [.264,.282,.421])g.rod(handle(x-.005),handle(x+.005),.025,ALLOY,.025,.29,.76,12)
    g.rod(handle(.29),handle(.296),.033,INK,.032,.7,.04,14)
    g.rod(handle(.42),handle(.431),.022,FLAME,.02,.356,.16,12)
    if(!portable)for(let i=0;i<13;i++){
      const x=.303+i*.009
      g.rod(handle(x),handle(x+.0025),.0226,BASALT,.0226,.81,.018,10)
    }
    g.box([s*.25,1.124,-.367],[.045,.04,.053],BASALT,[0,-.17*s,0],.39,.62)
    g.pipe([handle(.246),[s*.278,1.103,-.384],[s*.304,1.102,-.377],[s*.399,1.1,-.347]],.006,CHROME,.28,.84,8,12)
    g.oval([s*.399,1.1,-.347],[.011,.01,.01],STEEL,zero,.29,.8)
    g.pipe([[s*.25,1.112,-.369],[s*.231,1.132,-.445],[s*.129,1.164,-.519],
      [s*.062,1.173,-.528],[s*.047,1.08,-.532],[s*.08,.91,-.463]],.005,INK,.58,.01,7,17)
    // Full-wrap roost protectors and their alloy spine.
    g.pipe([handle(.418),[s*.447,1.114,-.34],[s*.433,1.11,-.415],
      [s*.328,1.112,-.452],[s*.229,1.104,-.44],handle(.206)],.009,ALLOY,.36,.74,8,13)
    const guard=(u,v,l)=>[s*u,1.117+v,-.464+.248*(u-.3)-l]
    g.plate(guard,[[.226,-.012],[.259,-.039],[.391,-.031],[.441,.007],
      [.423,.044],[.32,.052],[.246,.03]],FLAME,0,.025,.249,.09,.04)
    g.plate(guard,[[.236,.003],[.396,.026],[.421,.006],[.389,-.014],[.272,-.021]],INK,.002)
    g.plate(guard,[[.264,-.011],[.384,.016],[.359,-.003]],CHALK,.003)
    g.bolt(guard(.256,.011,.003),[0,0,-1])
    const bracket=(u,v,l)=>guard(u,v,-.025-l)
    g.plate(bracket,[[.243,.004],[.282,-.023],[.397,-.019],[.418,.01],[.318,.032]],BASALT,.003,.006,.42,.53)
    g.pipe([bracket(.247,.004,.004),bracket(.307,.001,.005),bracket(.399,.003,.01) ],.006,STEEL,.35,.72,8)
    for(const u of [.261,.382])g.bolt(bracket(u,.001,.013),[0,0,1],.006)
  }
  g.pipe([[-.079,.535,-.66],[-.102,.756,-.609],[-.117,.954,-.54],[-.113,1.078,-.504]],.006,BASALT,.63,.03,8,16)
  g.rod([-.112,1.086,-.39],[.112,1.086,-.39],.035,FOAM,.035,.8,.02,12)
  const front=(x,y,l)=>[-x,.985+y,-.544+y*.307-l]
  const plate=[[-.132,.119],[.131,.119],[.146,.074],[.11,-.106],[.079,-.129],
    [-.084,-.129],[-.113,-.103],[-.147,.064]]
  g.plate(front,plate,IVORY,0,.039,.282,.087,.042)
  g.plate(front,plate.map(([x,y])=>[x*.9,y*.882]),INK,.002)
  number(g,front,0,-.008,.158,CHALK,.003)
  g.plate(front,[[-.123,.082],[.111,.082],[.118,.103],[-.116,.103]],FLAME,.003)
  g.plate(front,[[-.077,-.108],[.047,-.108],[.085,-.093],[-.035,-.093]],RED,.003)
  for(const s of pair)g.bolt(front(s*.111,.066,.005),[0,0,-1])
  return g.build()
}

// Common outer tangents of the two sprockets. The two curved runs cover
// different angles because the countershaft sprocket is much smaller.
const Y=.395,Z=.076,hubY=.334,hubZ=.715,R=.114,r=.048
const span=hypot(hubY-Y,hubZ-Z),delta=Math.asin((R-r)/span)
const upper=Math.atan2(Y-hubY,hubZ-Z)-delta,lower=upper+PI+2*delta
const run=span*cos(delta),wrap=R*(lower-upper)
const links=112,pitch=(2*run+wrap+r*(PI-2*delta))/links
function driveChain(g){
  const start=g.xyz.length/3,h=pitch*.5
  for(let i=0;i<links;i++){
    const outer=!(i%2),width=outer?.008:.0045
    for(const s of pair)g.box([.067+s*width,0,0],[.003,.011,pitch+.0011],outer?GOLD:TITANIUM,zero,.353,.74)
    if(g.lite)g.box([.067,0,h],[.021,.009,.008],ALLOY,zero,.47,.74)
    else{
      g.rod([.056,0,h],[.078,0,h],.0046,STEEL,.0046,.319,.8,6)
      g.rod([.077,0,h],[.079,0,h],.0026,ALLOY,.0026,.39,.78,6)
    }
  }
  const geo=g.build(),count=geo.attributes.position.count-start
  const p=geo.attributes.position.array.slice(3*start),n=geo.attributes.normal.array.slice(3*start)
  geo.userData.chain={start,count,p,n,phase:NaN}
  scrollChain(geo,0)
  geo.computeBoundingSphere()
  return geo
}
export function scrollChain(geo,angle=0){
  const chain=geo.userData.chain
  const teeth=-(angle%(2*PI))*REAR_TEETH/(2*PI)
  const phase=((teeth%2+2)%2)*pitch
  if(phase===chain.phase)return false
  chain.phase=phase
  const {start,count,p,n}=chain,{position,normal}=geo.attributes
  const xyz=position.array,norm=normal.array,block=count*3/links
  for(let i=0;i<links;i++){
    const distance=(i*pitch+phase)%(links*pitch)
    let y,z,a
    if(distance<run){
      a=upper
      y=Y+r*cos(a)-distance*sin(a)
      z=Z+r*sin(a)+distance*cos(a)
    }else if(distance<run+wrap){
      a=upper+(distance-run)/R
      y=hubY+R*cos(a)
      z=hubZ+R*sin(a)
    }else if(distance<2*run+wrap){
      a=lower
      y=hubY+R*cos(a)-(distance-run-wrap)*sin(a)
      z=hubZ+R*sin(a)+(distance-run-wrap)*cos(a)
    }else{
      a=lower+(distance-2*run-wrap)/r
      y=Y+r*cos(a)
      z=Z+r*sin(a)
    }
    const c=cos(a),s=sin(a)
    for(let j=block*i+1;j<block*(i+1);j+=3){
      const k=3*start+j
      xyz[k]=y+c*p[j]-s*p[j+1]
      xyz[k+1]=z+s*p[j]+c*p[j+1]
      norm[k]=c*n[j]-s*n[j+1]
      norm[k+1]=s*n[j]+c*n[j+1]
    }
  }
  for(const a of [position,normal]){
    a.clearUpdateRanges()
    a.addUpdateRange(start*3,count*3)
    a.needsUpdate=true
  }
  return true
}
