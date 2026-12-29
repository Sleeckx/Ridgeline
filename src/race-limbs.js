import {BufferGeometry,Float32BufferAttribute} from './runtime/model-lib.js'
import {Fabrication,ORANGE,STEEL,ALLOY,INK,RUBBER,IVORY} from './machine.js'

const {sin,cos,abs,PI}=Math
const black=0x101115,graphite=0x34363e,slate=0x525861,ember=0xcf380a
const ceramic=0xf8f5e8,stone=0xbebdb8
const rad=PI/180,unit=[.001,.001,.001],zero=[0,0,0]
const lerp=(a,b,t)=>a+(b-a)*t
const signed=(a,p)=>Math.sign(a)*abs(a)**p

// Tailor the pattern in millimetres. Each row describes the bone station,
// two radii, offset of the rear (or top) axis and lateral offset. The panels
// conform to each change in section, including the folds beneath the print.
function fit(g,side,shape,color,rough=.8,power=.91,alongZ=false,sides=28,fold){
  function sample(rows,t){
    let i=1
    while(i<rows.length-1 && t>rows[i][0])i++
    const left=rows[i-1],right=rows[i],k=(t-left[0])/(right[0]-left[0])
    return Array.from({length:5},(_,j)=>lerp(left[j]||0,right[j]||0,k))
  }
  function panel(rows,tint,finish=.76,steps=12,metal=.01,closeEnds=false){
    const points=[],indices=[]
    const start=rows[0][0],end=rows.at(-1)[0]
    const levels=new Set(rows.map(r=>r[0]))
    for(const [t] of shape)if(t>start&&t<end)levels.add(t)
    // Keep sweeping diagonal graphics on the fabric instead of cutting
    // chords through it as their boundaries turn around the limb.
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      const segments=Math.ceil(Math.max(abs(a[1]-b[1]),abs(a[2]-b[2]))/14)
      for(let j=1;j<segments;j++)levels.add(lerp(a[0],b[0],j/segments))
    }
    const wrap=rows.every(r=>r[2]-r[1]===360)
    const stride=steps+(wrap?0:1)
    let id=0
    for(const t of [...levels].sort((a,b)=>a-b)){
      const [,rx,ry,c,x]=sample(shape,t)
      const [,from,to,lift,crown]=sample(rows,t)
      const k=fold?Math.max(1,shape.findIndex(r=>r[0]>=t)):1
      const t0=shape[k-1][0],t1=shape[k][0]
      for(let j=0;j<stride;j++){
        const f=j/steps,a=lerp(from,to,f)*rad
        const wrinkle=fold?lerp(fold(t0,a),fold(t1,a),(t-t0)/(t1-t0)):0
        const rise=lift+crown*sin(PI*f)+wrinkle
        const u=(x+(rx+rise)*signed(sin(a),power))*side
        const v=c+(ry+rise)*signed(cos(a),power)
        if(alongZ)points.push(u,v,t)
        else points.push(u,t,v)
        if(id&&j<steps){
          const p=id*stride+j,q=id*stride+(j+1)%stride
          if((side===1)!==alongZ)indices.push(p-stride,q-stride,p,p,q-stride,q)
          else indices.push(p-stride,p,q-stride,p,q,q-stride)
        }
      }
      id++
    }
    if(closeEnds){
      for(const top of [false,true]){
        const row=top?id-1:0,station=shape[top?shape.length-1:0]
        const index=points.length/3,center=station[3]||0,x=(station[4]||0)*side
        if(alongZ)points.push(x,center,station[0])
        else points.push(x,station[0],center)
        for(let j=0;j<steps;j++){
          const a=row*stride+j,b=row*stride+(j+1)%stride
          if(((side===1)!==alongZ)===top)indices.push(index,a,b)
          else indices.push(index,b,a)
        }
      }
    }
    const geo=new BufferGeometry()
    geo.setAttribute('position',new Float32BufferAttribute(points,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    g.shaped(geo,zero,unit,zero,tint,finish,metal)
  }
  function band(profile,tint,finish,metal){
    panel(profile.map(([t,h])=>[t,-180,180,h]),tint,finish,sides,metal)
  }
  panel([[shape[0][0],-180,180],[shape.at(-1)[0],-180,180]],color,rough,sides,.01,true)
  return {panel,band}
}

// Soft stretch zones have oblique compressed folds at the elbow and knee.
// Thin double piping is kept in the same mesh as the protective fabric.
const folds=(at,width,amount)=>(t,a)=>{
  const d=(t-at)/width
  return amount*Math.exp(-d*d)*sin(9*d+2.6*sin(a)+.9*cos(3*a))
}

export function thigh(side=1){
  const g=new Fabrication()
  const {panel,band}=fit(g,side,[
    [-75,11,13,-8],[-68,42,38,-8],[-43,70,64,-6],[-8,82,82,-5],[21,86,85,-2],
    [48,83,80,2],[60,84,78,6],[67,88,83,5],[76,85,79,6],[85,89,85,6],[98,90,84,7],
    [117,92,86,8],[136,95,88,10],[185,103,95,12],[233,109,102,13],[285,111,106,12],
    [321,105,109,9],[337,109,109,7],[347,104,108,5],[373,101,106,3],
    [406,93,91,1],[438,73,71],[458,27,22],[462,3,3]
  ],INK,.82,.92,false,32,folds(84,58,3.8))
  // Grippy leather inner leg, contoured knee protector and stretch pleats.
  panel([[8,-137,-66,2],[96,-146,-31,3],[197,-133,-44,3],[335,-104,-68,2]],black,.63,11)
  panel([[-60,144,211,2],[-28,116,232,4,8],[10,115,239,5,12],[47,128,228,4,7],[77,159,209,1]],graphite,.55,14)
  panel([[-46,152,196,7],[-13,130,220,10,9],[29,134,211,11,9],[50,153,187,13,3]],black,.44,10)
  for(const t of [40,54,68,82,96]){
    panel([[t,-30,37,2],[t+4,-34,41,4,3],[t+8,-26,34,2]],graphite,.78,9)
  }
  // An inset rear yoke and contrasting side strip run into the hip seam.
  panel([[106,-34,18,2],[166,-44,42,3],[301,-40,35,3],[361,-14,23,2]],graphite,.85,12)
  panel([[100,72,89,3],[124,44,115,3],[197,13,134,5],[268,30,121,4],[349,55,91,3]],ember,.77,15)
  panel([[109,68,81,5],[134,44,108,6],[210,14,103,7],[249,29,79,6],[333,54,66,5]],ORANGE,.74,12)
  panel([[140,70,98,8],[220,33,83,9],[267,53,61,8]],black,.75,9)
  panel([[136,37,49,8],[209,6,25,9],[275,32,35,8]],ceramic,.75,6)
  panel([[178,42,61,10],[234,21,28,10]],ceramic,.73,5)
  panel([[99,90,94,5],[157,133,137,5],[257,120,124,5],[332,96,98,4]],slate,.75,3)
  // Three cut-back ridges, the same mark as on the helmet and heel.
  for(let i=0;i<3;i++){
    const t=228+18*i
    panel([[t,-22,-9,5],[t+10,-12,13,6],[t+19,3,13,5]],i===2?ORANGE:black,.71,6)
  }
  band([[312,1],[315,3],[319,1]],black,.85)
  return g.build()
}

export function shin(side=1){
  const g=new Fabrication()
  const {panel,band}=fit(g,side,[
    [-29,32,38],[-10,60,56],[8,68,64,1],[38,70,67,2],[65,67,63,2],
    [91,65,66,3],[122,69,69,4],[162,76,74,5],[210,81,77,5],[257,82,76,1],
    [300,81,76,-4],[315,81,77,-5],[323,76,73,-4],[350,75,72,-3],
    [380,76,75],[400,70,66],[423,41,43],[433,4,5]
  ],INK,.64,.83,false,32)
  band([[320,2],[324,5],[338,3],[341,1]],graphite,.81)
  for(const t of [344,355,366])band([[t,0],[t+3,3],[t+7,1]],graphite,.83)
  // Rigid upper cuff around a bellows, a tall shin blade and rear calf cup.
  panel([[50,55,242,1],[112,32,256,3],[227,17,249,4],[298,43,243,4],[315,79,214,1]],IVORY,.43,23)
  panel([[87,163,196,4],[144,135,222,6,5],[271,122,233,6,9],[305,146,212,5]],ceramic,.33,13)
  panel([[111,178,188,12],[223,144,187,13,3],[287,169,193,15]],ORANGE,.33,8)
  panel([[103,-86,32,2],[158,-98,61,4,6],[238,-84,75,5,10],[295,-65,63,5,7],[310,-39,33,2]],IVORY,.39,20)
  panel([[113,-17,13,6],[163,-46,43,7,9],[247,-53,51,9,10],[297,-22,27,7,6]],stone,.46,15)
  panel([[139,-7,7,13],[196,-37,37,16,6],[276,-40,40,18,4],[292,-18,18,15]],black,.5,13)
  panel([[168,-5,4,21],[224,-23,27,22,3],[268,-27,24,24,2],[279,-16,16,21]],ORANGE,.38,10)
  for(let i=0;i<3;i++){
    const t=215+i*17
    panel([[t,-17,-4,27],[t+9,-10,17,28],[t+15,4,18,27]],i===2?ceramic:black,.48,5)
  }
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const t=153+18*i,a=s*44
      panel([[t,a-5,a+6,15],[t+8,a-9,a+8,15],[t+12,a-8,a+4,15]],graphite,.54,4)
    }
  }
  band([[296,3],[299,10],[308,11],[311,6]],black,.47)
  band([[310,4],[314,8],[319,8],[322,2]],ORANGE,.38)
  for(let i=0;i<5;i++){
    const t=40+i*13
    panel([[t,-53,48,1],[t+5,-56,53,6,4],[t+10,-53,50,2]],i===0?ember:graphite,.6,13)
  }
  // Ankle hinge, external rail and three adjustable over-centre buckles.
  panel([[13,56,111,2],[32,41,123,7],[85,56,114,9],[143,68,99,6],[164,75,93,3]],ceramic,.39,10)
  const axle=(from,to,r,c,metal)=>g.rod([side*from,.041,.009],[side*to,.041,.009],r,c,r,.35,metal,16)
  axle(.064,.078,.032,graphite,.14)
  axle(.077,.082,.024,ORANGE,.1)
  axle(.081,.085,.014,STEEL,.73)
  axle(.084,.086,.007,INK,.1)
  for(const [i,t] of [85,165,251].entries()){
    const x=[.072,.083,.088][i]
    panel([[t-7,50,159,7],[t,43,165,11],[t+17,42,154,12],[t+22,58,151,7]],black,.54,15)
    panel([[t,118,168,12],[t+7,110,162,15],[t+13,113,154,14]],i===2?ORANGE:graphite,.52,8)
    const buckle=(offset,y,z,w,h,d,c,metal=.16)=>g.box([side*(x+offset),t*.001+y,z],[w,h,d],c,[.08,0,0],.37,metal)
    buckle(.004,.008,-.007,.014,.032,.066,ALLOY,.42)
    buckle(.013,.008,-.009,.008,.021,.054,black)
    buckle(.018,.009,-.007,.007,.015,.038,i===1?STEEL:ORANGE,.44)
    for(const z of [-.032,.018])g.rod([side*(x+.013),t*.001+.008,z],[side*(x+.024),t*.001+.008,z],.005,STEEL,.005,.28,.8,8)
  }
  return g.build()
}

export function boot(side=1){
  const g=new Fabrication()
  // Longitudinal sections, shaped for an asymmetric toe box, narrow instep
  // and a wider ankle. The sole rocks up at the front past the contact lug.
  const sole=fit(g,side,[
    [-203,8,2,-42,-7],[-200,31,6,-44,-6],[-191,50,10,-49,-4],
    [-181,60,11,-54,-2],[-159,67,12,-54],[-114,70,12,-54,2],
    [-71,65,11,-52,3],[-37,58,10,-46,1],[-13,56,10,-46],[6,59,12,-51],
    [28,63,12,-54],[72,60,12,-54],[88,50,11,-52],[96,36,9,-49],[100,4,2,-49]
  ],black,.77,.48,true,32)
  for(const a of [-90,90])sole.panel([[-197,a-8,a+8,1],[-176,a-15,a+14,2],
    [-83,a-14,a+16,2],[-23,a-11,a+10,1],[89,a-15,a+16,2],[97,a-4,a+4,1]],graphite,.7,7)
  const {panel,band}=fit(g,side,[
    [-202,5,3,-40,-6],[-198,34,13,-34,-6],[-189,50,24,-25,-4],
    [-170,61,30,-19,-2],[-137,66,34,-15],[-115,67,37,-12,1],
    [-94,64,42,-7,1],[-75,61,47,-2],[-43,63,57,9],[-18,67,64,16],
    [12,69,67,18],[45,67,60,11],[69,63,49,1],[83,57,37,-10],
    [92,44,26,-18],[97,29,17,-23],[100,4,4,-26]
  ],graphite,.61,.72,true,32)
  band([[-201,1],[-192,3],[-167,3],[-151,2],[-149,0]],IVORY,.41)
  panel([[-193,-59,55,4],[-165,-58,83,4,2],[-144,-39,64,4,2],[-125,-18,31,1]],black,.57,15)
  for(const t of [-142,-130,-118,-106,-94]){
    panel([[t,-49,48,3],[t+4,-51,49,5,3],[t+8,-46,46,3]],RUBBER,.64,10)
  }
  for(const s of [-1,1]){
    const a=85*s
    panel([[-188,a-8,a+9,4],[-151,a-13,a+19,4],[-88,a-32,a+26,5],[-14,a-38,a+29,6],[66,a-35,a+21,3]],IVORY,.37,11)
    panel([[-150,a-5,a+1,6],[-95,a-11,a+11,7],[-45,a-27,a+19,8],[21,a-29,a-22,7]],ORANGE,.39,8)
    panel([[-104,a-4,a+3,9],[-67,a-9,a+7,9],[-22,a-18,a-11,9]],INK,.48,5)
  }
  panel([[-91,-78,91,4],[-83,-82,96,7],[-66,-76,85,8],[-62,-67,79,4]],black,.53,17)
  panel([[-84,-40,42,9],[-73,-56,49,10],[-69,-23,18,9]],stone,.46,13)
  // Cupped heel protector and raised rubber strike ridge wrap the rear.
  band([[36,2],[48,6],[75,6],[91,5],[98,2]],IVORY,.39)
  band([[62,5],[67,8],[83,8],[88,4]],ORANGE,.4)
  panel([[53,-29,30,7],[73,-44,45,11],[88,-72,74,9],[98,-62,61,7]],black,.55,16)
  for(let i=-1;i<=1;i++)g.box([.022*i,-.023,.102-.002*abs(i)],[.013,.028,.008],i?ORANGE:ceramic,[0,0,-.4],.49,.03)
  // Broad chevron lugs on both sides of the metal foot peg. The stationary
  // left foot is planted at (0, -74.5, -181) by the existing joint solver.
  for(const [z,y,w] of [[-176,-68.5,49],[-154,-69,59],[-131,-69,62],[-108,-69,62],
    [-86,-67,57],[-65,-64,51],[-39,-57,46],[-14,-57,46],[9,-64,49],[32,-69,54],[55,-69,54],[76,-68,49]]){
    for(const s of [-1,1]){
      g.box([s*w*.0005,y*.001,z*.001],[w*.001+.001,.012,.014],RUBBER,[0,s*.14,0],.85,.01)
    }
  }
  return g.build()
}

export function arm(upper,side=1){
  const g=new Fabrication()
  if(upper){
    const {panel,band}=fit(g,side,[
      [-73,4,6],[-65,42,45],[-48,65,68],[-25,78,79],[1,84,86],
      [25,83,85,1],[53,79,82,3],[71,74,79,4],[97,70,76,6],[124,68,73,4],
      [149,64,68,3],[162,61,67,2],[174,65,68,3],[183,60,63],[196,61,62,1],
      [208,57,58,1],[225,60,63,4],[244,61,65,5],[261,59,60,3],
      [279,50,51,2],[293,33,34],[300,4,4]
    ],ORANGE,.77,.94,false,28,folds(184,52,3.8))
    // Asymmetric shoulder yoke with raised foam ribs, a stretch gusset
    // under the arm, then a swept stripe wrapping into the elbow cup.
    panel([[-58,36,113,2],[-19,7,128,3],[12,-9,135,4],[47,20,116,3],[70,64,87,1]],black,.67,15)
    panel([[-39,49,89,4],[-12,23,105,6,3],[27,29,94,5,4],[47,59,78,4]],graphite,.61,10)
    for(let i=0;i<3;i++){
      const t=-26+i*18
      panel([[t,49,66,9],[t+8,38,78,11],[t+13,61,87,9]],i===2?ORANGE:INK,.48,6)
    }
    panel([[-21,-153,-104,2],[61,-169,-67,3],[125,-145,-51,2],[210,-160,-103,2]],INK,.81,12)
    panel([[41,-37,-16,3],[69,-57,21,4],[105,-60,116,3],[149,45,147,3],[167,106,119,1]],IVORY,.78,18)
    panel([[72,-43,-27,5],[104,-56,8,5],[127,-41,67,6],[161,38,133,5],[194,103,127,3]],INK,.76,15)
    panel([[103,-11,11,7],[121,13,51,8],[143,68,85,6]],ORANGE,.71,6)
    panel([[134,-32,-25,3],[171,28,64,5],[204,72,83,4]],ember,.79,7)
    band([[197,0],[201,4],[216,3],[222,1]],black,.78)
    band([[208,4],[211,5],[214,4]],ember,.61)
    band([[219,2],[228,4],[256,4],[282,4],[296,2]],INK,.68)
    panel([[222,-34,61,4],[240,-49,76,6,5],[267,-38,75,7,4],[287,-9,47,5]],graphite,.49,14)
    panel([[235,-29,-24,8],[249,-22,14,12],[263,13,52,12],[276,45,47,8]],ORANGE,.42,8)
  }else{
    const {panel,band}=fit(g,side,[
      [-41,6,6],[-32,36,38],[-12,53,52],[8,56,57],[30,57,58],
      [51,60,61],[82,61,60,-1],[105,59,57,-2],[134,55,53,-3],
      [166,50,50,-2],[197,45,46,-2],[207,48,46,-2],[218,43,43],
      [228,45,45],[241,40,41],[254,40,39],[280,36,37],[300,30,32],[309,8,9]
    ],ember,.8,.93,false,28,folds(211,48,2.9))
    band([[-32,0],[0,2],[29,3],[48,1]],INK,.79)
    panel([[21,-123,1,3],[61,-186,54,4],[143,-206,48,3],[231,-136,12,3]],ORANGE,.77,23)
    panel([[29,-186,-116,4],[54,-211,-79,5],[87,-170,-56,6],[165,-89,-74,5]],black,.77,16)
    panel([[59,-168,-121,7],[85,-135,-82,8],[111,-91,-84,6]],IVORY,.75,9)
    panel([[92,-181,-170,5],[129,-171,-131,6],[198,-99,-27,5],[231,-74,-61,4]],ceramic,.75,10)
    panel([[109,-194,-185,5],[162,-177,-123,6],[209,-132,-85,7],[242,-102,-93,4]],INK,.75,10)
    panel([[44,49,77,5],[102,32,115,4],[169,47,134,3],[232,88,106,3]],graphite,.79,12)
    band([[232,1],[242,4],[278,5],[293,2]],black,.73)
    band([[250,4],[254,6],[259,6],[261,5]],ORANGE,.62)
    band([[270,5],[273,7],[279,6],[282,4]],graphite,.62)
  }
  return g.build()
}

export function glove(side=1){
  const g=new Fabrication()
  const {panel,band}=fit(g,side,[
    [-28,11,6,20],[-23,36,10,21],[-12,49,16,24],[4,53,20,26],
    [21,51,21,25],[42,46,24,17],[53,39,24,8],[64,27,17,6],[68,6,5,6]
  ],black,.73,.75,true,24)
  panel([[-18,-71,62,1],[-4,-85,86,3],[24,-87,91,3],[44,-63,78,2]],ORANGE,.65,15)
  band([[29,1],[35,4],[46,5],[51,2]],graphite,.68)
  panel([[29,-30,37,5],[34,-71,54,6],[46,-55,79,6],[48,4,48,4]],black,.57,12)
  panel([[34,-27,-14,7],[40,-18,23,8],[45,15,32,7]],ceramic,.61,7)
  for(let i=0;i<4;i++){
    const x=side*(i-1.5)*.0215,r=.0118-i*.0005,z=-.034+i*.0016
    // Knuckles follow the slant of the grip. Each finger hooks under the
    // bar, with a soft inner pad between the hard guards and the lever.
    g.oval([x,.043-i*.001,.003],[.011,.008,.016],INK,[-.18,0,0],.39,.06)
    g.oval([x,.049-i*.001,.004],[.007,.0035,.01],i?graphite:ceramic,[-.18,0,0],.48,.04)
    const a=[x,.026,-.008],b=[x,.016,z],c=[x,-.013,z+.002],d=[x,-.023,-.01]
    g.rod(a,b,r,INK,r,.66,.01,9)
    g.oval(b,[r,r,r],graphite,zero,.58,.02)
    g.rod(b,c,r,i===0?ORANGE:INK,r*.92,.66,.01,9)
    g.oval(c,[r*.92,r*.92,r*.92],black,zero,.76,.01)
    g.rod(c,d,r*.91,graphite,r*.79,.79,.01,8)
    g.rod([x,.035,-.012],[x,.028,z+.002],r*.66,i===3?ceramic:ORANGE,r*.53,.63,.01,7)
  }
  g.oval([-side*.039,.004,.024],[.018,.027,.02],ember,[.21,0,.33*side],.73,.02)
  g.rod([-side*.043,-.004,.022],[-side*.033,-.027,.001],.015,INK,.012,.72,.01,10)
  g.oval([-side*.034,-.025,.001],[.014,.011,.014],graphite,zero,.72,.02)
  return g.build()
}
