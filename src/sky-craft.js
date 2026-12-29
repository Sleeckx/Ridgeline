// All fittings live in the moving object's local frame. They travel with
// its existing animation and share its material and draw call.
const iron=0x34414b, steel=0x74858c, bright=0xb6c1bd, rubber=0x19252c
const brass=0xcb9250, copper=0x995632, cream=0xf1dfb8, signal=0xff6818
const {PI,sin,cos}=Math
const sides=[-1,1], xy=[0,0,0], horizontal=[PI/2,0,0]

export function millWheelDetails(g,portable) {
  // The axle and all the cross ties run along Z. Put the fasteners on
  // the exposed faces and keep the buckets open to the feed channel.
  const facets=portable?12:24
  g.rod([0,0,-1.34],[0,0,1.34],.223,iron,.223,.43,.65,facets)
  for (const sign of sides) {
    const disc=(r,z,w,color,n=facets)=>g.rod([0,0,z*sign],[0,0,(z+w)*sign],r,color,r,.42,.68,n)
    disc(.578,1.032,.094,iron)
    disc(.384,1.121,.064,steel)
    disc(.287,1.181,.128,rubber)
    disc(.253,1.278,.056,brass)
    disc(.167,1.326,.083,iron,8)
    for (const [radius,thickness,z,tint] of [[.512,.031,1.123,steel],[2.43,.052,.99,iron],[2.824,.034,.986,steel]]) {
      g.ring([0,0,z*sign],radius,thickness,tint,.5,.56,radius<1?24:72,portable?5:9,xy)
    }
    for(let i=0;i<24;i++) {
      const a=i*PI/12
      const point=(r,z,q=a)=>[r*cos(q),r*sin(q),sign*z]
      const nut=(r,z,radius,finish)=>g.rod(point(r,z),point(r,z+.05),radius,finish,radius,.41,.62,6)
      // Strap the split rim joints and pin them through the oak.
      g.box(point(2.612,.992,a+PI/24),[.412,.101,.058],iron,[0,0,a+PI/24],.49,.62)
      nut(2.709,.961,.042,brass)
      if(i%3) continue
      nut(.451,1.114,.056,brass)
      g.box(point(.818,.86),[.315,.264,.307],iron,[0,0,a],.44,.58)
      nut(.824,1.004,.055,steel)
      for (const d of sides) {
        const q=a+PI/8*d
        g.rod(point(1.48,.834),point(2.474,.834,q),.067,0x985e37,.051,.77,2,portable?5:9)
      }
      if(!portable) {
        g.box(point(1.533,.981),[.648,.103,.033],copper,[0,0,a],.62,.39)
        for(const r of [1.32,1.74])nut(r,.984,.035,iron)
      }
    }
  }
  for(let i=0;i<24;i++) {
    const a=PI*i/12
    // Galvanised lip along the exposed edge of each timber paddle.
    const x=2.86*cos(a)+.258*cos(a+.31),y=2.86*sin(a)+.258*sin(a+.31)
    g.box([x,y,0],[.093,.131,1.8],i%3?iron:steel,[0,0,a+.31],.48,.64)
    if(i%3===0)g.rod([1.98*cos(a),1.98*sin(a),-.92],[1.98*cos(a),1.98*sin(a),.92],.058,iron)
  }
}

export function gondolaDetails(g,portable) {
  // Two sheaves run along the rope, with split cheek plates and a
  // triangulated suspension yoke over the cabin's roof hatch.
  for(const sign of sides) {
    const x=.62*sign
    for(const z of [-.114,.114]) {
      g.rod([x,.129,z-.056],[x,.129,z+.056],.189,iron,.189,.39,.66,portable?10:18)
      g.ring([x,.129,z],.178,.03,steel,.41,.63,portable?12:22,5,xy)
      g.rod([x,.129,z],[x,.129,z*2.15],.064,brass,.064,.45,.6,6)
      g.rod([x,-.21,z],[0,-1.379,z],.051,steel)
    }
    g.box([0,-2.36,.965*sign],[2.824,.09,.116],iron)
    g.box([0,-5.253,.854*sign],[2.91,.132,.178],rubber)
    // Stainless sliding door channels, recessed latch and entry tread.
    const z=1.35*sign
    for (const u of sides) {
      g.box([u*.562,-4.615,z-.074*sign],[.048,1.002,.076],rubber)
      g.rod([u*.131,-4.08,z],[u*.131,-4.53,z],.032,bright)
      for(const h of [-4.08,-4.53]) g.rod([u*.131,h,z],[u*.131,h,z-.102*sign],.044,iron)
    }
    g.box([0,-5.075,z-.055*sign],[1.28,.116,.21],iron)
    g.box([0,-5.047,z+.046*sign],[1.23,.035,.038],brass)
    // Wrap the end windows with slim upper seals and a lower handrail.
    const side=sign*1.958
    g.box([side,-2.781,0],[.05,.074,1.68],rubber)
    g.rod([side,-3.91,-.921],[side,-3.91,.921],.038,steel)
    for (const u of sides) {
      g.rod([side,-3.91,u*.871],[side-.104*sign,-3.91,u*.871],.049,iron)
      g.box([1.892*sign,-4.491,.607*u],[.126,.179,.31],rubber)
      g.box([1.969*sign,-4.491,.607*u],[.041,.103,.207],u<0?cream:signal)
    }
    if(!portable) for(let i=0;i<7;i++)
      g.box([1.873*sign,-4.771,(i-3)*.116],[.086,.143,.047],iron,[0,0,.19*sign])
  }
  g.box([0,-2.379,0],[1.175,.121,1.271],rubber)
  g.box([0,-2.31,0],[1.088,.057,1.167],steel)
  for (const h of [-.392,-1.455,-1.711]) g.rod([0,h,0],[0,h+.122,0],.181,iron)
  g.rod([0,-1.8,-.443],[0,-1.8,.443],.134,brass,.134,.31,.53,12)
}

export function balloonDetails(g,portable) {
  // The envelope panels meet at the sixteen meridians. Follow the
  // existing sewn contour, including the slight indent at each seam.
  const rings=[[0,1.32],[2,2.56],[5,4.87],[8,7.32],[11,8.85],[14,9.3],[16.4,8.91],
    [18.7,7.74],[20.6,5.92],[22.1,3.54],[22.7,0]]
  for(let i=0;i<16;i++){
    const a=i*PI/8
    const seam=([y,r])=>[.987*r*cos(a),y,.987*r*sin(a)]
    for(let k=1;k<rings.length;k++)
      g.rod(seam(rings[k-1]),seam(rings[k]),.042,0x65443a,.042,.86,.01,portable?4:6)
    const foot=[.82*Math.sign(cos(a+.01)),-1.616,.754*Math.sign(sin(a+.01))]
    g.rod(foot,seam(rings[0]),.023,iron,.023,.55,.31,5)
  }
  g.ring([0,.027,0],1.321,.094,0x573b35,.81,.04,32,6,horizontal)
  g.ring([0,22.406,0],1.735,.071,cream,.79,.01,32,6,horizontal)
  // Hooped wicker basket, leather corner pads and a twin burner frame.
  for (const y of [-3.764,-3.345,-2.692])
    g.box([0,y,0],[2.006,.082,1.791],0x593821)
  for(const sign of sides){
    g.rod([sign*.346,-1.72,0],[sign*.346,-1.354,0],.179,steel,.229,.42,.58,12)
    g.ring([sign*.346,-1.366,0],.219,.037,brass,.42,.59,14,5,horizontal)
    g.box([0,-1.638,sign*.752],[1.88,.085,.083],iron)
    g.box([sign*.864,-1.638,0],[.079,.083,1.584],iron)
    g.box([sign*.326,-1.684,0],[.094,.088,1.584],steel)
    for (const edge of sides){
      g.box([sign*.962,-3.176,edge*.842],[.132,1.285,.132],0x352921)
      g.rod([sign*.851,-2.566,edge*.765],[sign*.893,-1.638,edge*.835],.069,0x652f1b)
    }
    for(let i=-3;i<=3;i++) {
      g.box([i*.237,-3.182,.865*sign],[.056,1.122,.046],0xb28558)
      g.box([.98*sign,-3.182,i*.207],[.042,1.122,.058],0xaa7744)
    }
  }
}
