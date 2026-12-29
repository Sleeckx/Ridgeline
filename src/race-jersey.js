import {Fabrication} from './machine.js'
import {Color} from './runtime/model-lib.js'

const {PI,sin,cos,abs,asin,sqrt,exp,max,min}=Math
const black=0x14161b,graphite=0x30333c,slate=0x4a4b54,carbon=0x20232b
const orange=0xff5907,ember=0xb82d09,mango=0xff9928,white=0xfff8ea
const mix=(a,b,t)=>a+(b-a)*t
const unit=x=>min(1,max(0,x))
const tint=new Color()

// Garment sections in millimetres, from the waist to the collar. The
// shoulder blades round into the neck and taper under the arms.
const body=[
  [1027,155,126,133],[1071,179,134,149],[1103,180,126,151],
  [1144,170,105,143],[1187,169,88,142],[1230,178,70,146],
  [1290,194,44,154],[1342,211,21,155],[1388,223,-4,150],
  [1423,233,-22,146],[1452,240,-38,134],[1474,227,-55,121],
  [1494,195,-69,104],[1512,148,-83,93],[1532,98,-94,77],
  [1543,74,-101,65]
]
function section(y){
  let j=0
  while(j<body.length-2&&body[j+1][0]<y)j++
  const a=body[max(j-1,0)],b=body[j],c=body[j+1],d=body[min(j+2,body.length-1)]
  const h=c[0]-b[0],t=unit((y-b[0])/h)
  const value=k=>mix(b[k],c[k],t*t*(3-2*t))+t*(1-t)*h*
    ((1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0]))
  return [value(1),value(2),value(3)]
}
function cloth(angle,y,lift=0){
  const [radius,z,depth]=section(y),u=sin(angle),v=cos(angle)
  const side=abs(u),hem=unit((1220-y)/124),shoulder=unit((y-1370)/100)
  // Soft compression at the waist, and tension out toward each sleeve.
  const tuck=y+u*18+v*6+sin(angle*5.2)*5
  const crease=(sin(tuck*.16)+.45*sin(tuck*.31+1.4))*hem*5+
    (sin(y*.092+side*7)+.4*sin(y*.18+angle*5))*side**3*3.2+
    sin(y*.12+side*6.4)*shoulder*2.35+sin(y*.052+u*2)*1.6
  const scapula=exp(-(((y-1405)/64)**2+((side-.48)/.25)**2))*max(0,v)*10
  // Slightly flatter than a circular cross section across the back.
  const bulge=1+.22*u*u
  return [(radius+crease+lift)*u*.001,y*.001,(z+v*((depth+crease)*bulge+lift)+scapula)*.001]
}
function vertex(g,p,r,u,c,rough){
  const a=r[1]*u[2]-r[2]*u[1],b=r[2]*u[0]-r[0]*u[2],d=r[0]*u[1]-r[1]*u[0]
  const k=1/(Math.hypot(a,b,d)||1)
  g.normal.push(a*k,b*k,d*k);g.xyz.push(...p);tint.set(c)
  g.color.push(tint.r,tint.g,tint.b);g.st.push(rough,.012)
}
const delta=(a,b)=>a.map((v,k)=>v-b[k])
// Transfer the print and sewn panels to the same curved pattern as the
// fabric. Keep the underlying normal continuous across all colour changes.
function panel(g,rows,cols,fn,c,offset=0,rough=.81){
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const [a,y]=fn(j/cols,i/rows)
    const p=cloth(a,y,offset),r=delta(cloth(a+.001,y),cloth(a-.001,y))
    const u=delta(cloth(a,y+.2),cloth(a,y-.2))
    const k=g.st.length/2
    vertex(g,p,r,u,c,rough)
    if(i&&j)g.indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
  }
}
function back(x,y){
  return [asin(min(.99,max(-.99,x/section(y)[0]))),y]
}
// Stencil artwork is defined by the left and right extents at each height.
// Subdivide both axes so even the long diagonals follow the folds.
function print(g,rows,c,lift=3.25,skew=0,base=0){
  for(let i=1;i<rows.length;i++){
    const [y0,l0,r0]=rows[i-1],[y1,l1,r1]=rows[i]
    panel(g,Math.ceil((y1-y0)/8),Math.ceil(max(r0-l0,r1-l1)/10),(u,v)=>{
      const y=mix(y0,y1,v)
      return back(mix(mix(l0,r0,u),mix(l1,r1,u),v)+skew*(y-base),y)
    },c,lift,.67)
  }
}
function identity(g){
  // Slanted 01 with cut corners, dropped orange key line and narrow counter.
  for(const [ink,dx,dy,height] of [[ember,5,-6,2.1],[white,0,0,3.8]]){
    const stroke=rows=>print(g,rows.map(([y,x,z])=>[y+dy,x+dx,z+dx]),ink,height,.162,1285)
    stroke([[1205,-86,-22],[1225,-105,-3],[1240,-105,-3]])
    stroke([[1240,-105,-68],[1330,-105,-68]])
    stroke([[1240,-40,-3],[1330,-40,-3]])
    stroke([[1330,-105,-3],[1345,-105,-3],[1365,-85,-22]])
    stroke([[1205,44,86],[1365,44,86]])
    stroke([[1312,12,44],[1341,12,44],[1365,43,44]])
  }
  // Condensed RIDGELINE wordmark, constructed from small strokes.
  const letters={
    R:[[0,0,4,22],[3,18,14,22],[3,9,14,13],[11,10,15,21],[9,0,14,11]],
    I:[[0,0,4,22]], D:[[0,0,4,22],[3,0,12,4],[3,18,12,22],[11,2,15,20]],
    G:[[0,2,4,20],[2,18,15,22],[2,0,15,4],[11,0,15,11],[7,8,14,12]],
    E:[[0,0,4,22],[3,18,14,22],[3,9,12,13],[3,0,14,4]],
    L:[[0,0,4,22],[3,0,14,4]], N:[[0,0,4,22],[11,0,15,22]]
  }
  let x=-79
  for(const ch of 'RIDGELINE'){
    for(const [l,b,r,t] of letters[ch]) print(g,[[1384+b,x+l,x+r],[1384+t,x+l,x+r]],white,3.45,.16,1384)
    if(ch==='N')print(g,[[1384,x+10,x+14],[1406,x+1,x+5]],white,3.55,.16,1384)
    x+=ch==='I'?9:20
  }
  for(const s of [-1,0,1])print(g,[[1154,s*22-16,s*22-2],[1181,s*22-2,s*22+12]],orange,4)
}

export function jersey(portable=false){
  const g=new Fabrication()
  panel(g,portable?64:96,portable?56:96,(u,v)=>[u*2*PI,1027+v*516],carbon)
  for(const side of [-1,1]){
    // Side panels sweep from waist to shoulder into the orange yoke.
    function stripe(y0,y1,left,right,col,lift=1.6){
      panel(g,Math.ceil((y1-y0)/5),portable?9:16,(u,v)=>{
        const y=mix(y0,y1,v),t=side<0?1-u:u
        return [side*mix(left(v),right(v),t),y]
      },col,lift)
    }
    const edge=v=>.85-.15*sin(v*PI)-.12*v
    stripe(1065,1460,edge,()=>2.51,orange)
    stripe(1065,1460,v=>edge(v)+.095,v=>edge(v)+.225,ember,2.8)
    stripe(1070,1410,v=>1.15+.34*v,v=>1.5+.25*v,black,3.4)
    stripe(1110,1340,v=>1.27+.54*v,v=>1.37+.44*v,white,4.6)
    stripe(1185,1440,v=>.82-.17*v,v=>.86-.17*v,white,3.3)
    for(let i=0;i<3;i++){
      const y=1140+i*25
      stripe(y,y+102,v=>.47+.66*v,v=>.47+.66*v+.10*sin(PI*v),slate,2.9)
    }
  }
  // Seamless shoulder yoke, a contrast stripe and a thin reflective welt.
  const yoke=a=>1421+34*abs(sin(a))**1.45-21*max(0,-cos(a))
  for(const [lo,hi,col,h] of [[0,96,orange,3.6],[-14,-3,white,3.5],[-21,-17,ember,3.25],[4,9,mango,4.8]]){
    panel(g,Math.ceil((hi-lo)/4),84,(u,v)=>{
      const a=2*PI*u,y=yoke(a)
      return [a,mix(y+lo,hi===96?1536:y+hi,v)]
    },col,h)
  }
  // Tucked waist and neck gasket. Shoulder seams rise into a soft collar.
  g.shell([[0,1.457,-.052,.081,.074],[0,1.52,-.088,.094,.084],
    [0,1.591,-.124,.069,.076],[0,1.666,-.165,.068,.07]],black,.74,.01,false,32)
  for(const [y,col,rx,depth] of [[1.502,black,.135,.119],[1.513,slate,.124,.11],[1.525,black,.119,.108]]){
    g.shell([[0,y,-.086,rx,depth],[0,y+.006,-.089,rx+.002,depth+.003],
      [0,y+.018,-.095,rx-.01,depth-.006],[0,y+.022,-.097,rx-.024,depth-.018]],col,.7,.02,false,36)
  }
  identity(g)
  return g.build()
}

export function pelvis(){
  const g=new Fabrication()
  g.shell([[0,-.116,0,.07,.07],[0,-.092,0,.137,.116],[0,-.06,.01,.182,.145],
    [0,-.02,.01,.196,.15],[0,.016,.005,.192,.147],[0,.059,-.012,.179,.146],
    [0,.084,-.023,.173,.137]],black,.78,.01,false,36,.85)
  for(const [y,r,d,col] of [[.021,.193,.154,graphite],[.035,.188,.152,carbon],[.063,.185,.15,orange],[.068,.183,.148,black]]){
    g.shell([[0,y,-.004,r,d],[0,y+.004,-.005,r+.001,d+.002],[0,y+.015,-.007,r-.002,d]],col,.72,.03,false,44,.81)
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const y=.017-i*.011
      g.rod([s*.041,y,.16],[s*.14,y-.01,.128],.005,graphite,.004,.8,.01)
    }
    g.rod([s*.102,.032,.144],[s*.148,.065,.114],.009,ember,.01,.65,.02)
    g.rod([s*.125,.039,.131],[s*.163,.066,.094],.006,white,.007,.65,.02)
  }
  return g.build()
}
