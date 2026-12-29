// Alpine rescue twin. Coordinates are metres, nose along -Z. The two
// animated rotors are separate meshes mounted on the mast and tail gearbox.
const ember=0xfa3d12,orange=0xff6617,snow=0xfff5dc,amber=0xffbd19
const rubber=0x101822,navy=0x243241,gunmetal=0x546372,steel=0xa9b8bf
const {abs,sin,cos,PI}=Math
const pitch=[0,0,0]
const mix=(a,b,t)=>a+(b-a)*t

// Station heights, half breadths and forward and aft limits. The lower
// nose rounds under the windscreen and the roof tapers into the doghouse.
const stations=[
  [-.96,.025,-.22,-.16],[-.955,.42,-1.34,.88],[-.88,.75,-1.81,1.14],
  [-.76,.92,-2.14,1.38],[-.65,1.01,-2.33,1.54],[-.48,1.075,-2.57,1.76],
  [-.3,1.113,-2.714,1.96],[-.17,1.13,-2.77,2.095],[-.01,1.143,-2.79,2.21],
  [.15,1.15,-2.755,2.32],[.36,1.15,-2.664,2.405],[.55,1.136,-2.517,2.435],
  [.74,1.108,-2.313,2.4],[.88,1.052,-2.097,2.31],[1, .97,-1.849,2.11],
  [1.1,.85,-1.59,1.84],[1.16,.72,-1.32,1.55],[1.19,.47,-.89,1.04],
  [1.196,.024,-.1,.1]
]
function section(y){
  const i=stations.findIndex(row=>row[0]>=y)
  const a=stations[i-1],b=stations[i],t=(y-a[0])/(b[0]-a[0])
  const nose=mix(a[2],b[2],t),aft=mix(a[3],b[3],t)
  return [0,y,(nose+aft)/2,mix(a[1],b[1],t),(aft-nose)/2]
}
function skin(angle,y,lift=0){
  const [,,z,w,h]=section(y)
  const a=sin(angle),b=cos(angle),r=(abs(a)**3+abs(b)**3)**(-1/3)
  return [(w+lift)*r*a,y,z-(h+lift)*r*b]
}
function linear(color){
  return [16,8,0].map(shift=>{
    const v=((color>>shift)&255)/255
    return v<.04045?v/12.92:((v+.055)/1.055)**2.4
  })
}

// Lay each pane over the curved pressure shell. Separate inset glazing
// and rubber surrounds share the same coordinates and follow its normals.
function panel(m,side,lo,hi,bottom,top,lift,paint,rounded,cols,rows,glass=false){
  const first=m.xyz.length/3,base=linear(paint)
  for(let j=0;j<=rows;j++){
    const v=j/rows,y=mix(bottom,top,v)
    const edge=Math.max(0,abs(v*2-1)-.7)/.3
    const radius=rounded*(1-Math.sqrt(Math.max(0,1-edge*edge)))
    for(let i=0;i<=cols;i++){
      const angle=side*mix(lo+radius,hi-radius,i/cols)
      const [x,h,z]=skin(angle,y,lift)
      const [dx,,dz]=skin(angle+.001,y,lift)
      const [tx,ty,tz]=skin(angle,y+.001,lift)
      const nx=(ty-h)*(dz-z),ny=(tz-z)*(dx-x)-(tx-x)*(dz-z),nz=-(ty-h)*(dx-x)
      const length=Math.hypot(nx,ny,nz)
      m.xyz.push(x,h,z)
      m.normal.push(nx/length,ny/length,nz/length)
      const shade=glass?.5+.85*v:1
      m.color.push(base[0]*shade,base[1]*shade,base[2]*shade)
      m.st.push(glass?.085:.38,glass?.62:.08)
      if(!i||!j)continue
      const d=first+j*(cols+1)+i,a=d-cols-2
      if(side>0)m.indices.push(a,d-1,d,a,d,a+1)
      else m.indices.push(a,d,d-1,a,a+1,d)
    }
  }
}

export function rescueHelicopter(Fabrication,software=false){
  const m=new Fabrication()
  const sides=software?12:24
  const tube=(a,b,r,color,r2=r)=>m.rod(a,b,r,color,r2,.35,.42,software?6:12)
  const fuselage=(lo,hi,color,rough=.28,metal=.16)=>{
    const rows=[lo,...stations.map(r=>r[0]).filter(y=>y>lo&&y<hi),hi].map(section)
    m.shell(rows,color,rough,metal,false,software?48:96,2/3)
  }
  fuselage(-.959,-.68,navy,.4)
  fuselage(-.68,-.62,snow)
  fuselage(-.62,-.255,ember)
  fuselage(-.255,-.205,amber)
  fuselage(-.205,-.105,navy)
  fuselage(-.105,.015,snow)
  fuselage(.015,.965,ember)
  fuselage(.965,1.195,snow)
  // Recessed belly fairing and two drain apertures under the cabin.
  m.oval([0,-.895,-.15],[.77,.122,1.39],rubber)
  for(const s of [-1,1]){
    function window(lo,hi,bottom,top,blue){
      const nx=software?9:20,ny=software?7:14
      panel(m,s,lo,hi,bottom,top,.011,rubber,.049,nx,ny)
      panel(m,s,lo+.021,hi-.021,bottom+.042,top-.041,.022,blue,.041,nx,ny,true)
    }
    window(.001,.836,.026,1.035,0x356780)
    window(.846,1.422,.038,.941,0x244d62)
    window(1.47,1.965,.083,.9,0x254861)
    window(.14,.778,-.526,-.126,0x23445b)
    // Swept blade and linkage on each half of the windscreen.
    tube(skin(s*.196,.066,.059),skin(s*.427,.319,.065),.016,gunmetal)
    tube(skin(s*.267,.224,.059),skin(s*.563,.431,.073),.014,rubber)
    // Raised rescue insignia on the aft quarter and door hardware.
    panel(m,s,2.075,2.366,.344,.506,.018,snow,0,8,2)
    panel(m,s,2.177,2.263,.155,.346,.019,snow,0,3,3)
    panel(m,s,2.177,2.263,.505,.696,.019,snow,0,3,3)
    for(const angle of [1.445,1.99]){
      const points=[-.59,-.3,0,.33,.68,.94].map(y=>skin(s*angle,y,.006))
      for(let j=1;j<points.length;j++)tube(points[j-1],points[j],.009,navy)
    }
    for(const z of [-.79,-.245]){
      m.box([s*1.127,-.325,z],[.045,.079,.218],navy,pitch,.32,.38)
      tube([s*1.169,-.32,z-.082],[s*1.169,-.32,z+.082],.019,steel)
    }
    tube([s*.94,-.77,-.204],[s*1.266,-.976,-.204],.028,gunmetal)
    tube([s*.894,-.761,.67],[s*1.266,-.976,.67],.028,gunmetal)
    tube([s*1.266,-.976,-.238],[s*1.266,-.976,.704],.047,navy)
    // Twin intake cowls, dark fan screens, vented covers and exhausts.
    const x=s*.542
    m.shell([[x,1.105,-.892,.232,.191],[x,1.128,-.72,.34,.307],
      [x,1.157,-.418,.397,.389],[x,1.195,.394,.43,.392],
      [x,1.204,1.125,.395,.333],[x,1.157,1.567,.278,.235]],
      orange,.24,.21,true,sides,.77)
    tube([x,1.169,-.851],[x,1.169,-.902],.224,steel,.212)
    tube([x,1.169,-.91],[x,1.169,-.918],.18,rubber)
    for(let j=-2;j<=2;j++){
      const dx=.058*j,y=Math.sqrt(.181**2-dx**2)
      tube([x+dx,1.169-y,-.923],[x+dx,1.169+y,-.923],.009,gunmetal)
    }
    for(let j=0;j<5;j++)
      m.box([s*.955,1.239,.118+j*.121],[.041,.213,.052],navy,[-.27,0,s*.14],.37,.28)
    tube([x,1.18,1.46],[x,1.279,1.883],.244,gunmetal,.216)
    tube([x,1.27,1.835],[x,1.31,1.996],.225,steel,.209)
    tube([x,1.308,1.988],[x,1.32,2.012],.176,rubber)
    // Skid cross tubes, saddles, replaceable runners and upswept tips.
    for(const z of [-1.12,.986]){
      tube([0,-.803,z],[s*.788,-.863,z],.069,navy)
      tube([s*.774,-.858,z],[s*1.17,-1.423,z+.09],.076,navy,.062)
      m.box([s*1.179,-1.427,z+.087],[.19,.13,.245],gunmetal,pitch,.32,.59)
      if(!software)for(const d of [-.082,.082])
        tube([s*1.265,-1.435,z+.087+d],[s*1.29,-1.435,z+.087+d],.024,steel)
    }
    const rail=(y,z)=>[s*1.179,y,z]
    tube(rail(-1.48,-1.852),rail(-1.48,1.89),.079,navy)
    tube(rail(-1.48,-1.85),rail(-1.406,-2.071),.079,navy,.071)
    tube(rail(-1.406,-2.071),rail(-1.218,-2.332),.071,steel,.046)
    tube(rail(-1.217,-2.324),rail(-1.173,-2.374),.047,amber)
    tube(rail(-1.48,1.835),rail(-1.48,1.918),.083,amber)
    m.box(rail(-1.547,.05),[.108,.033,2.746],gunmetal,pitch,.55,.44)
  }

  // Reduction gearbox, rotating shaft bearing and fixed control linkages.
  m.shell([[0,1.06,0,.685,.88],[0,1.427,0,.524,.696],
    [0,1.572,0,.378,.42]],snow,.23,.26,false,sides)
  m.rod([0,1.499,0],[0,1.656,0],.356,navy,.297,.3,.51,sides)
  m.rod([0,1.607,0],[0,1.98,0],.133,steel,.114,.19,.72,sides)
  m.rod([0,1.702,0],[0,1.762,0],.274,gunmetal,.261,.29,.62,sides)
  m.rod([0,1.898,0],[0,2.071,0],.222,ember,.199,.23,.32,sides)
  for(let k=0;k<6;k++){
    const a=PI*k/3
    tube([.22*cos(a),1.753,.22*sin(a)],[.189*cos(a+.3),1.932,.189*sin(a+.3)],.02,steel)
  }

  // Tapered boom with high-visibility bands and a raised shaft fairing.
  function boom(z){
    const t=(z-1.6)/5.65,r=.464-.323*t
    return [0,.517+.584*t,z,r,r*1.09]
  }
  let previous=1.6
  for(const [z,color] of [[2.74,ember],[2.849,navy],[4.58,snow],[5.76,ember],
    [6.104,navy],[6.334,amber],[6.566,navy],[6.796,amber],[7.25,ember]]){
    m.shell([boom(previous),boom(z)],color,.31,.16,true,sides)
    previous=z
  }
  tube([0,1.034,1.79],[0,1.252,7.035],.085,snow,.048)
  m.shell([[0,.054,6.704,.018,.104],[0,.192,6.739,.059,.267],
    [0,1.012,6.915,.107,.547],[0,1.269,6.989,.126,.52],
    [0,2.406,7.269,.079,.323]],ember,.28,.19,false,sides,.69)
  m.shell([[0,2.406,7.269,.079,.323],[0,2.57,7.308,.075,.296]],snow,.31,.12,false,sides,.69)
  m.shell([[0,2.57,7.308,.075,.296],[0,2.71,7.34,.054,.259],
    [0,2.756,7.37,.004,.106]],navy,.3,.25,false,sides,.69)
  m.oval([0,2.747,7.369],[.052,.057,.091],0xff3411)
  tube([-.138,1.29,7.04],[.39,1.29,7.04],.141,gunmetal,.115)
  tube([.248,1.29,7.04],[.313,1.29,7.04],.153,snow)
  for(const s of [-1,1]){
    m.box([s*.782,.942,5.463],[1.643,.084,.524],snow,[.04,-s*.104,s*.043],.3,.14)
    m.shell([[s*1.584,.874,5.514,.046,.276],[s*1.584,1.045,5.547,.051,.292],
      [s*1.584,1.23,5.604,.024,.195]],ember,.28,.16,false,sides)
    m.oval([s*1.599,1.055,5.386],[.077,.046,.084],s>0?0x3cffe2:0xff1a13)
  }

  // A starboard hoist with a stowed hook and an independent searchlight.
  tube([.656,1.08,-.199],[1.423,1.057,-.199],.087,gunmetal)
  tube([1.051,.845,.154],[1.39,1.064,-.136],.039,steel)
  tube([1.384,1.044,-.416],[1.384,1.044,.023],.143,amber)
  tube([1.384,1.044,-.449],[1.384,1.044,-.406],.115,navy)
  tube([1.422,1.012,-.203],[1.422,.716,-.203],.02,steel)
  m.ring([1.422,.696,-.203],.063,.017,amber,.32,.51,software?12:24,6)
  tube([0,-.632,-1.963],[0,-.943,-2.053],.156,navy)
  m.oval([0,-.958,-2.092],[.244,.236,.253],gunmetal,pitch,.27,.54)
  tube([0,-1.006,-2.202],[0,-1.095,-2.339],.189,rubber,.18)
  tube([0,-1.095,-2.339],[0,-1.103,-2.352],.143,0xfff9cd,.139)
  tube([0,-.643,1.38],[0,-1.062,1.644],.043,navy,.012)
  return m.build()
}
