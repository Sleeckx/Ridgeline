import {Color} from './runtime/model-lib.js'
import {Fabrication,ORANGE,STEEL,ALLOY,INK,IVORY} from './machine.js'

const {sin,cos,PI,floor,min,max}=Math
const black=0x0d1016,graphite=0x30333c,fire=0xe03c05,tangerine=0xff831d
const lerp=(a,b,t)=>a+(b-a)*t
const steps=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>lerp(a,b,i/n))
const between=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
function sample(rows,t){
  const i=min(rows.length-2,floor(t))
  return between(rows[i],rows[i+1],t-i)
}

// Mould profiles in millimetres. Each row gives the height, half-width,
// longitudinal centre and the separate radii behind and ahead of the ears.
const form=[
  [-137,87,7,105,114],[-131,108,7,122,126],[-116,120,9,136,135],
  [-88,131,11,151,134],[-61,142,8,161,134],[-34,149,6,169,138],
  [-5,152,5,172,140],[29,152,6,172,145],[51,151,7,169,148],
  [65,148,8,165,155],[85,143,10,157,154],[108,133,11,145,145],
  [129,117,12,126,133],[148,93,13,104,111],[160,69,12,79,87],
  [168,44,10,51,59],[172,20,9,24,28],[173,0,8,0,0]
]
function shell(angle,y,lift=0){
  const i=max(1,form.findIndex(r=>r[0]>=y))
  const a=form[i-1],b=form[i],r=between(a,b,(y-a[0])/(b[0]-a[0]))
  const u=PI*angle/180,s=sin(u),c=cos(u)
  // Very slight flattening at the temples and the nape.
  const k=1+.22*s*s*c*c
  return [(r[1]*k+lift)*s,y,r[2]+((c>0?r[3]:r[4])*k+lift)*c]
}

export function helmet(portable=false){
  const g=new Fabrication(),color=new Color()
  // Lay out the right half once. Sections share vertices within a surface,
  // but leave a crisp edge where mouldings, bevels or materials meet.
  function sheet(us,vs,at,paint,reverse=false,rough=.255,metal=.065,omit=null){
    const base=g.xyz.length/3,n=us.length
    for(const [j,v] of vs.entries())for(const [i,u] of us.entries()){
      const [x,y,z]=at(u,v)
      g.xyz.push(Math.abs(x)<1e-8?0:x*.001,y*.001,z*.001)
      if(typeof paint==='function')paint(color,u,v)
      else color.setHex(paint)
      g.color.push(color.r,color.g,color.b)
      g.st.push(rough,metal)
      if(i&&j&&!omit?.(i,j)){
        const d=base+j*n+i,a=d-n-1,b=reverse?d-1:d-n,c=reverse?d-n:d-1
        g.indices.push(a,b,d,a,d,c)
      }
    }
  }
  const span=[0,1],ticks=n=>steps(n,0,n)
  // Panels follow the curving shell, including each break in its profile.
  function paint(rows,c,n=8,rough=.26){
    const ys=[]
    for(let i=1;i<rows.length;i++){
      const lo=rows[i-1][0],hi=rows[i][0]
      const breaks=[lo,...form.map(r=>r[0]).filter(y=>y>lo&&y<hi),hi]
      const turn=max(...[1,2].map(j=>Math.abs(rows[i][j]-rows[i-1][j])))
      for(let j=1;j<breaks.length;j++){
        const a=(breaks[j-1]-lo)/(hi-lo),b=(breaks[j]-lo)/(hi-lo)
        const count=max(1,Math.ceil(turn*(b-a)/(portable?8:6)))
        for(let k=0;k<count;k++)ys.push(i-1+lerp(a,b,k/count))
      }
    }
    ys.push(rows.length-1)
    sheet(steps(n),ys,(u,t)=>{
      const [y,a,b,d=2]=sample(rows,t)
      return shell(lerp(a,b,u),y,d)
    },c,false,rough)
  }
  const angles=steps(portable?28:40,0,180)
  sheet(angles,form.slice(0,-1).map(r=>r[0]),(a,y)=>shell(a,y),ORANGE)
  const rim=g.xyz.length/3-angles.length,top=g.xyz.length/3
  g.xyz.push(0,.173,.008)
  g.color.push(...color.toArray())
  g.st.push(.255,.065)
  for(let i=1;i<angles.length;i++)g.indices.push(rim+i-1,rim+i,top)
  const bottom=top+1
  g.xyz.push(0,-.126,.006)
  g.color.push(...color.setHex(black).toArray())
  g.st.push(.69,.065)
  for(const a of angles){
    const j=g.xyz.length/3
    g.xyz.push(...shell(a,-137).map(x=>x*.001))
    g.color.push(...color.toArray())
    g.st.push(.69,.065)
    if(a>0)g.indices.push(j-1,bottom,j)
  }
  // Rubber roll, neck seal, lower shell and tapered slash graphics.
  paint([[-137,0,180,1],[-132,0,180,4],[-121,0,180,4],[-116,0,180,2]],black,28,.58)
  paint([[-119,0,180,3],[-87,0,180,3],[-35,0,180,2],[-25,0,180,2]],INK,25)
  paint([[-106,54,67,5],[-84,0,85,5],[-39,0,117,5],[-8,10,125,5]],IVORY,17)
  paint([[-89,0,9,7],[-65,0,53,7],[-37,0,78,7],[-6,0,92,7]],ORANGE,13)
  paint([[-74,0,3,9],[-53,0,31,9],[-10,0,52,9]],fire)
  paint([[-93,14,17,7],[-67,55,61,7],[-19,84,95,7]],INK)
  // Low pressure outlets flanking the rear neck roll.
  paint([[-63,15,20,10],[-52,15,35,11],[-36,33,43,11],[-34,41,43,10]],fire,5)
  paint([[-60,17,20,12],[-52,17,32,13],[-39,33,40,13],[-37,39,40,12]],black,5,.51)
  paint([[-56,19,21,14],[-51,25,30,14],[-41,37,38,14]],graphite,3)
  paint([[26,42,138],[68,57,139],[97,80,141],[123,134,144]],INK,15)
  paint([[30,14,34,4],[53,25,53,4],[103,73,104,4],[123,111,125,4],[137,143,146,4]],IVORY,7)
  paint([[44,53,58,4],[83,90,103,4],[106,123,128,4]],ORANGE,4)
  paint([[45,43,45,6],[82,76,82,6],[118,126,128,6]],fire,3)
  // Crown stripe splits around a pair of fluted exhaust cowls.
  paint([[49,0,3],[81,0,8],[123,0,12],[155,0,15],[165,0,5]],INK,5)
  paint([[80,0,1,4],[122,0,5,4],[149,0,7,4],[163,0,2,4]],IVORY,3)
  paint([[79,33,40],[122,43,60],[154,53,72],[167,83,91]],fire,6)
  paint([[59,41,43],[112,65,75],[136,91,99],[156,126,129]],IVORY,5)

  // A rear-facing exhaust mouth sits under a raised spoiler. The bright
  // shoulder of the scoop flows forward over the crown into the inlet.
  const cowl=[
    [49,13,36,2],[57,10,38,10],[80,11,42,11],[85,10,43,26],
    [92,10,43,26],[117,13,44,21],[143,18,45,15],[158,21,48,9],[167,33,43,1]
  ]
  const sections=[[0,0],[.09,.11],[.19,.87],[.3,1],[.72,.96],[.83,.82],[.94,.14],[1,0]]
  function scoop(u,t){
    const [y,a,b,d]=sample(cowl,t)
    const [angle,h]=sample(sections,u)
    return shell(lerp(a,b,angle),y,2+d*h)
  }
  sheet(ticks(7),[0,1,2],scoop,black)
  sheet(ticks(7),[2,3],scoop,graphite)
  sheet(ticks(7),[3,4,5,6,7,8],scoop,ORANGE)
  for(const [a,b,c] of [[1,2,fire],[2,3,IVORY],[5,6,fire],[6,7,INK]]){
    sheet([a,b],[3,4,5,6,7,8],(u,v)=>{
      const p=scoop(u,v);p[2]+=1
      return p
    },c)
  }
  for(const t of (portable?[1.32,1.67]:[1.15,1.4,1.65,1.9])){
    sheet([2,3,4,5],[t,t+.065],(u,v)=>{
      const p=scoop(u,v);p[2]+=1.7
      return p
    },ALLOY,false,.38,.45)
  }
  // Seam-bound elastic strap with an embroidered alpine chevron at the
  // centre back, contrasting speed flashes and ribbed slider hardware.
  const strap=(a,v,d=10)=>shell(a,9+.089*a+v,d)
  const band=steps(portable?24:32,0,124)
  sheet(band,[-25,-22,22,25],(a,v)=>strap(a,v,Math.abs(v)>23?4:10),black,false,.71)
  for(const y of [-20,18])sheet(band,[y,y+2],(a,v)=>strap(a,v,11),ORANGE,false,.64)
  const flash=(rows,c,d=12)=>{
    sheet(steps(5),ticks(rows.length-1),(u,v)=>{
      const [h,a,b]=sample(rows,v)
      return strap(lerp(a,b,u),h,d)
    },c,false,.65)
  }
  flash([[-13,0,4],[-3,0,1]],ORANGE)
  flash([[-13,5,10],[5,0,4],[14,0,.4]],IVORY)
  flash([[-13,12,15],[-1,8,11],[6,7,8]],ORANGE)
  for(let i=0;i<3;i++){
    const a=20+i*9
    flash([[-16,a,a+3+i],[16,a+7,a+11+i*2]],i===2?IVORY:ORANGE)
  }
  flash([[-15,62,81],[15,70,89]],ORANGE)
  flash([[-15,76,80],[15,84,88]],IVORY,14)
  flash([[-16,88,103],[16,97,111]],graphite)
  sheet(steps(6,51,62),[-28,-24,24,28],(a,v)=>strap(a,v,Math.abs(v)>25?7:16),graphite,false,.4)
  for(const a of [52,60])sheet([a,a+1],[-19,19],(u,v)=>strap(u,v,17),black)
  for(let i=-1;i<=1;i++)sheet([54,59],[i*9-1,i*9+1],(u,v)=>strap(u,v,17),ALLOY)
  // Swept goggle lens, two-density perimeter seal and moulded nose relief.
  // The lens recedes at the temples and bows forward between the two rims.
  const lens=[
    [0,-9,59,-195],[9,-11,60,-195],[24,-30,62,-194],[33,-34,63,-193],
    [63,-34,65,-185],[91,-29,66,-172],[109,-23,65,-157],[124,-13,62,-137],
    [133,-6,57,-119],[138,4,50,-106],[142,9,47,-94],[148,10,46,-82],[150,12,43,-71]
  ]
  function face(u,t,h=0,d=0){
    const [x,b,a,z]=sample(lens,u)
    const w=sin(.5*PI*u/12)
    return [x+w*d,lerp(b-h,a+h,t),z+8*t-7*sin(PI*t)-d*(1-w*w*.84)]
  }
  sheet(ticks(12),[0,.12,.5,.88,1],(u,t)=>face(u,t,18,-8),black,true,.58)
  const mirror=[0x083652,0x106482,0x63dfee,0x3c9fce,0x1b4e86,0x111f48]
  const glass=mirror.map(c=>new Color(c))
  sheet(ticks(9),ticks(5),(u,v)=>face(u,v/5), (col,u,v)=>col.copy(glass[v]).multiplyScalar(1-.38*(u/9)**2),true,.075,.78)
  sheet([9,10,11,12],[0,.25,.5,.75,1],(u,t)=>face(u,t,0,3),INK,true,.32)
  for(const t of span){
    const edge=(u,h,d)=>face(u,t,h,d)
    for(const [a,b,d,e,c] of [[-1,4,1,6,black],[4,10,6,7,IVORY],[10,14,7,2,ORANGE],[14,20,2,-18,INK]]){
      sheet(ticks(12),span,(u,v)=>edge(u,lerp(a,b,v),lerp(d,e,v)),c,!!t)
    }
  }
  sheet([8.87,9.3,9.65,10.3,11.3,12],[0,.25,.5,.75,1],(u,t)=>face(u,t,9,9),IVORY,true)
  sheet([10.3,11,12],[0,.25,.5,.75,1],(u,t)=>face(u,t,6,11),ORANGE,true)

  // Chin bar sections run from the centre intake around to the cheek.
  // [bottom xyz, top xyz, angle from the forward-facing centre].
  const jaw=[
    [0,-129,-229,0,-22,-217,0],[24,-128,-228,17,-27,-216,7],
    [43,-124,-221,38,-46,-210,20],[60,-121,-212,62,-50,-195,35],
    [75,-117,-199,85,-50,-175,47],[91,-115,-180,106,-46,-148,53],
    [105,-115,-151,129,-38,-113,61],[116,-117,-115,144,-23,-82,71],
    [122,-121,-73,155,-13,-37,83],[119,-121,-30,155,-17,2,90],
    [111,-117,20,144,-27,57,102],[93,-112,64,126,-41,101,119]
  ]
  function guard(u,v,d=0){
    const [x,y,z,X,Y,Z,a]=sample(jaw,u),p=PI*a/180
    d+=9*sin(PI*v)
    return [lerp(x,X,v)+d*sin(p),lerp(y,Y,v),lerp(z,Z,v)-d*cos(p)]
  }
  const spans=ticks(11),ribs=[0,.18,.5,.8,1]
  sheet(spans,ribs,(u,v)=>guard(u,v),ORANGE,true)
  // Return both lips into the lining so the bar reads as a solid object
  // even when the camera drops below the rider during a jump.
  for(const v of span){
    sheet(spans,span,(u,t)=>{
      const [x,y,z]=guard(u,v)
      return [x*(1-.62*t),y,z*(1-.64*t)]
    },black,!!v,.52)
  }
  sheet(spans,[-.04,0,.1,.15],(u,v)=>guard(u,v,v<0?-8:3),black,true,.5)
  sheet(spans,[.92,.98,1],(u,v)=>guard(u,v,v===1?0:3),INK,true)
  // Recessed mouth grille and the raised vertical bridge to the goggles.
  const panel=(rows,c,d)=>{
    sheet([...steps(8),1.03],steps(2*(rows.length-1),0,rows.length-1),(t,v)=>{
      const [h,a,b]=sample(rows,v)
      return guard(lerp(a,b,t),h,t>1?d-6:d)
    },c,true)
  }
  panel([[.11,0,1.44],[.26,0,2.4],[.59,0,2.7],[.78,0,1.5],[1,0,.7]],INK,4)
  panel([[.18,0,1.3],[.3,0,1.92],[.56,0,2.1],[.71,0,1],[.75,0,.4]],black,6)
  for(let i=0;i<4;i++){
    const t=.24+i*.115,b=i===3?1.52:1.88
    sheet([0,1,b],[-.008,0,.042,.05],(u,v)=>guard(u,t+v,v<0||v>.042?4:8),graphite,true,.37)
  }
  panel([[.15,0,.13],[.63,0,.19],[.94,0,.07]],fire,10)
  const swoop=(start,rows,c,d)=>{
    sheet(steps(2*(rows.length-1),0,rows.length-1),steps(4),(u,v)=>{
      const [a,b]=sample(rows,u)
      return guard(start+u,lerp(a,b,v),d)
    },c,true)
  }
  swoop(2,[[.15,.18],[.16,.41],[.18,.59],[.24,.68],[.34,.78],[.45,.88],[.58,.91],[.75,.9],[.83,.87]],IVORY,4)
  swoop(3,[[.22,.24],[.31,.44],[.39,.6],[.5,.75],[.56,.84],[.65,.91],[.78,.92],[.86,.89]],INK,6)
  swoop(4,[[.36,.38],[.47,.56],[.57,.69],[.64,.72],[.71,.73]],black,8)
  swoop(3,[[.61,.64],[.72,.87],[.83,.9],[.87,.9]],fire,4)
  // Cantilevered peak. Two open slots run right through the upper and
  // lower skins. The cut edges and turned-down blade tips have their own
  // moulding, so light passes through from above and from oblique views.
  const peak=[
    [102,126,-279,29,48],[128,128,-251,31,34],[140,127,-225,33,27],
    [148,124,-190,36,19],[152,117,-156,39,14],[157,108,-121,42,12],
    [160,101,-86,43,11],[160,94,-57,46,15]
  ]
  const cross=[[0,0],[.27,-1],[.42,-.19],[.48,1],[.67,1],[.74,2],[.86,7],[.94,1],[1,-1]]
  const brim=(u,v,d=0)=>{
    const [x,y,z,drop,sweep]=sample(peak,v),[w,r]=sample(cross,u)
    return [x*w,y-drop*w*w+r+d,z+sweep*w**3]
  }
  const slots=(i,j)=>(i===4&&j>=3&&j<=5)
  sheet(ticks(8),ticks(7),(u,v)=>brim(u,v),ORANGE,true,.245,.07,slots)
  sheet(ticks(8),ticks(7),(u,v)=>brim(u,v,-6),INK,false,.375,.12,slots)
  for(const [a,b,c,flip] of [[0,8,0,true],[0,8,7,false],[3,4,2,false],[3,4,5,true]]){
    sheet(steps(b-a,a,b),[-6,0],(u,d)=>brim(u,c,d),INK,flip)
  }
  for(const [u,a,b,flip] of [[8,0,7,false],[3,2,5,false],[4,2,5,true]]){
    sheet(steps(b-a,a,b),[-6,0],(v,d)=>brim(u,v,d),INK,flip)
  }
  sheet([0,1,2],ticks(7),(u,v)=>brim(u,v,1),INK,true)
  sheet([2,3],ticks(7),(u,v)=>brim(u,v,1),IVORY,true)
  sheet([5,6],ticks(7),(u,v)=>brim(u,v,1),tangerine,true)
  sheet([7,8],ticks(7),(u,v)=>brim(u,v,1),INK,true)
  // Recessed washer, brushed aluminium fastener and dark hex socket.
  const bolt=(x,y,z,r)=>{
    for(const [a,b,s,c] of [[-19,1,1,black],[0,3,.77,ALLOY],[2,5,.55,STEEL],[4,5.5,.27,INK]]){
      if(portable&&s===.77)continue
      const end=a=>[(x+a)*.001,y*.001,z*.001]
      g.rod(end(a),end(b),r*s*.001,c,r*s*.001,.31,.74,s<.3?6:portable?8:14)
    }
  }
  bolt(161,60,-53,18)
  bolt(160,-43,-8,12)
  // Mirror the moulds and restore winding before computing normals.
  const count=g.xyz.length/3,indices=g.indices.length
  for(let i=0;i<count;i++){
    const a=3*i,b=2*i
    g.xyz.push(-g.xyz[a],g.xyz[a+1],g.xyz[a+2])
    g.color.push(g.color[a],g.color[a+1],g.color[a+2])
    g.st.push(g.st[b],g.st[b+1])
  }
  for(let i=0;i<indices;i+=3)g.indices.push(count+g.indices[i],count+g.indices[i+2],count+g.indices[i+1])
  g.normal=new Array(g.xyz.length).fill(0)
  const model=g.build()
  model.computeVertexNormals()
  const normal=model.attributes.normal
  for(let i=0;i<count;i++)if(Math.abs(g.xyz[i*3])<1e-8){
    const y=normal.getY(i),z=normal.getZ(i),length=Math.hypot(y,z)
    if(length>.1){
      normal.setXYZ(i,0,y/length,z/length)
      normal.setXYZ(i+count,0,y/length,z/length)
    }
  }
  return model
}

