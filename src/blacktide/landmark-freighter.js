import {Yard,add,sub,scale,unit,curve,seeded,mix,clamp,sides,tau,sin,cos,abs,min,max,
  red,navy,salt,fire,iron,black,steel,rust,umber,brass,linen,glass,lamp} from '../runtime/landmark-yard.js'

const crown=17.8
const deckTint=['oxide',0x907871], tar=['navy',0x6a6865],oldWhite=['salt',0xd3bb98]
const yellow=['salt',0xd78120], rescue=['fire',0xffaf55]
const runs=[-68,-66,-63,-59,-54,-48,-42,-35,-28,-21,-14,14,21,28,35,41,46,49,51,52]
function halfBeam(x,h){
  const bow=clamp((-x-41)/27),stern=clamp((x-35)/17)
  const flare=clamp((h+5)/23)
  return max(.18,(11.5+.62*flare)*(1-.983*bow**2.12-.75*stern**3)
    -1.32*bow*(1-flare)-max(0,6-h)**2*.048*(1+.5*stern))
}
const hull=(x,y,s,extra=0)=>[x,y,s*(halfBeam(x,y)+extra)]
const zSide=(v,s)=>[v[0],v[1],s*v[2]]
const tint=c=>['oxide',c]

// Shipyard block lettering follows the rolled skin. The short gaps
// between strokes are the bridges left by the paint stencil.
function nameplate(g,s){
  const glyphs={
    M:[[[0,0],[0,1],[.39,.42],[.78,1],[.78,0]]],
    O:[[[.32,0],[.14,0],[0,.14],[0,.86],[.14,1],[.32,1]],[[.415,1],[.61,1],[.75,.86],[.75,.14],[.61,0],[.415,0]]],
    R:[[[0,0],[0,1],[.57,1],[.72,.87],[.72,.62],[.57,.49],[.14,.49]],[[.37,.49],[.74,0]]],
    W:[[[0,1],[.15,0],[.46,.63],[.77,0],[.92,1]]],
    7:[[[0,1],[.73,1],[.23,0]]]
  }
  for(const [text,x,y,k] of [['MORROW',-28,11.38,2.52],['O7',28,10.15,3.98]]){
    const spacing=1.09
    const base=x-s*k*(text.length*spacing-.26)/2
    for(let i=0;i<text.length;i++)for(const path of glyphs[text[i]]){
      for(let j=1;j<path.length;j++){
        const [u,v]=path[j-1],[a,b]=path[j]
        const d=Math.hypot(a-u,b-v),dx=(v-b)*.073/d,dy=(a-u)*.073/d
        const point=(p,q)=>hull(base+s*k*(i*spacing+p),y+k*q,s,.076+.002*j)
        g.panel(point(u+dx,v+dy),point(a+dx,b+dy),point(a-dx,b-dy),point(u-dx,v-dy),salt,.91)
      }
    }
  }
}

function girder(g,a,b,width,height,c=iron){
  g.beam(a,b,width*.235,height,c)
  for(const k of sides)g.beam(add(a,[0,k*height*.46,0]),add(b,[0,k*height*.46,0]),width,.082,c)
}

function deckRail(g,a,b,h=1.07,c=iron,damaged=false){
  const d=sub(b,a),n=Math.ceil(Math.hypot(...d)/2.45)
  const at=(i,y)=>add(add(a,d,i/n),[0,y,0])
  for(let i=0;i<=n;i++){
    if(damaged&&i%8===4)continue
    g.rod(at(i,0),at(i,h),.045,c,6)
    if(i===n||damaged&&i%8===3)continue
    for(const t of [.44,1]){
      const end=at(i+1,t*h)
      if(damaged&&i%8===5)end[1]-=.18
      g.rod(at(i,t*h),end,t===1?.044:.028,c,6)
    }
  }
}

// Port and starboard have different tears. The bright raw edges turn
// inwards through the thickness, then flare into folds of peeled plating.
function tornHull(g,random){
  const tiers=[-6,-1,.86,2.4,4.12,5.48,6.52,6.87,8.52,9.81,10.36,11.62,12.42,13.43,14.1,14.9,15.38,15.72,16.9,crown]
  const tears=[9.4,8.4,9.1,7.35,8.68,6.75,8.47,8.31,7.24,9.64,7.52,7.84,8.74,6.53,7.83,6.43,4.83,3.77,0,0]
  for(const side of sides){
    for(const half of sides){
      const edge=tiers.map((y,i)=>{
        const x=half*max(0,tears[i]+(random()-.5)*1.12)
        return hull(i>=18?0:x,y,side,i>=18?0:(random()-.54)*1.63)
      })
      const stations=runs.filter(x=>x*half>0).sort((a,b)=>abs(a)-abs(b))
      const outside=(j,i)=>j?hull(stations[j-1],tiers[i],side):edge[i]
      for(let i=0;i<tiers.length-1;i++){
        const y=tiers[i],coat=y<6.52?red:y<6.87?oldWhite:y<16.9?navy:red
        const A=edge[i],B=edge[i+1],inside=p=>add(p,[0,0,-.213*side])
        for(let j=0;j<stations.length;j++){
          const a=outside(j,i),b=outside(j+1,i),c=outside(j+1,i+1),d=outside(j,i+1)
          const ox=.517*j+.393*side,oy=.287*j
          const face=side===half?[a,b,c,d]:[b,a,d,c]
          const uv=face.map(([x,h,z])=>[(x+Math.sign(x)*(12-abs(z))*.34)*.119+ox,h*.119+oy])
          g.panel(...face,coat,.82+random()*.23,uv)
          g.panel(...face.reverse().map(inside),deckTint,.41+random()*.21)
          if([2,4,8,11,15,18].includes(i)){
            g.rod(add(a,[0,0,.026*side]),add(b,[0,0,.026*side]),.044,y<6.52?rust:iron,5)
          }
          if(j>0&&i!==1)g.rod(a,d,.029,y<6.52?umber:iron,5)
        }
        if(i>=18)continue
        g.panel(A,B,inside(B),inside(A),rust)
        const crease=add(add(A,sub(B,A),.4),[half*(.22+random()*.46),.08,side*(random()*1.8+.41)])
        const lip=add(crease,[-half*(.38+random()*.7),.12+random()*.61,side*(.21+random())])
        if(Math.sign(lip[0])===half&&abs(lip[0])<5.94&&lip[1]<14.2)lip[0]=half*5.94
        g.tri(A,B,crease,tint(0xeeae87))
        // Thick rolled edges show torn bare metal along the inside lip.
        const raw=p=>add(p,[.064*half,0,-.058*side])
        g.panel(B,crease,raw(crease),raw(B),steel)
        g.panel(crease,lip,raw(lip),raw(crease),rust)
        g.tri(raw(crease),raw(B),raw(A),deckTint)
        g.tri(raw(lip),raw(crease),raw(A),deckTint)
        g.tri(A,crease,lip,coat)
        g.rod(A,lip,.047,steel,5)
        if(random()<.63)g.beam(inside(A),add(A,[half*(.24+random()*.39),.72,-side*(.93+random()*1.65)]),.137,.167,rust)
      }
      for(let j=0;j<stations.length;j++){
        const x=stations[j]
        if(abs(x)>45)continue
        for(let i=0;i<28;i++){
          const y=1+i*.552
          g.rod(hull(x,y,side,.009),hull(x,y,side,.069),.058,rust,6,.05)
        }
      }
    }
    // Chine rubbing strakes, sheer cap and hatch drainage scuppers.
    for(let i=1;i<runs.length;i++){
      const a=runs[i-1],b=runs[i]
      for(const h of [6.36,16.83,17.79]){
        if(a<0&&b>0&&h<16)continue
        g.beam(hull(a,h,side,.012),hull(b,h,side,.012),.21,.17,h>16?iron:rust)
      }
      if(!(a<0&&b>0)&&abs(a)<62)deckRail(g,hull(a,crown,side,-.17),hull(b,crown,side,-.17),1.22,iron,true)
    }
    for(let x=-42;x<=36;x+=3.8){
      if(abs(x)<10)continue
      g.box([x,15.92,12.03*side],1.28,.372,.16,black)
      g.box([x,16.14,12.15*side],1.47,.085,.38,rust)
      for(const dx of [-.38,0,.38])g.rod([x+dx,15.69,12.132*side],[x+dx,16.13,12.132*side],.043,iron,5)
    }
    // Tide marks, sacrificial anodes and long streaks below exposed seams.
    for(let i=0;i<180;i++){
      const x=-41+random()*75,y=1+random()*15.4
      if(abs(x)<12)continue
      const w=.025+.18*random(),h=random()**2*1.93+.17
      const c=y<6?umber:rust
      g.tri(hull(x-w,y,side,.038),hull(x+w,y,side,.038),hull(x+.046,y-h,side,.04),c,.61+random()*.52)
    }
    for(const x of [-39,36]){
      for(let i=0;i<16;i++){
        const h=1.88+i*.51
        g.beam(hull(x,h,side,.068),hull(x+(i%2?.38:.73),h,side,.068),.042,.125,linen,.85)
      }
    }
    nameplate(g,side)
  }
  for(const x of [-68,52]){
    for(let i=1;i<tiers.length;i++){
      const a=tiers[i-1],b=tiers[i]
      g.panel(hull(x,a,-1),hull(x,b,-1),hull(x,b,1),hull(x,a,1),b<7?red:navy)
    }
  }
  // Deck plating frames the gash. Two collapsed hatch covers leave the
  // centre open to real shafts of sunlight rather than covering the road.
  for(let i=1;i<runs.length;i++){
    const a=runs[i-1],b=runs[i]
    if(a<0&&b>0)continue
    g.panel(hull(a,crown,1),hull(b,crown,1),hull(b,crown,-1),hull(a,crown,-1),deckTint)
  }
  for(const s of sides){
    g.box([0,crown-.15,10.55*s],28.3,.29,3.3,deckTint)
    g.box([s*12.3,crown-.18,0],3.64,.35,18.1,deckTint)
    girder(g,[-14,17.22,s*9.39],[14,17.22,s*9.39],.62,.92,rust)
    girder(g,[-14,17.32,s*11.87],[14,17.32,s*11.87],.44,.78,iron)
    for(let i=-5;i<5;i++){
      const x=i*1.96
      g.tri([x,17.76,s*8.95],[x+1.93,17.76,s*8.95],[x+random()*2,17.24-random()*1.36,s*(6.35+random()*2.2)],red)
    }
  }
}

function interior(g,random){
  for(const side of sides){
    const x=side*10.34
    g.box([x,7.81,0],.26,19.86,21.63,navy,.49)
    for(let i=-4;i<=4;i++){
      const z=2.52*i
      const foot=[x,0,z],knee=[side*9.07,12.2,z],shoulder=[side*5.4,16.77,z]
      g.beam(foot,knee,.48,.51,red,.62)
      g.beam(knee,shoulder,.56,.45,red,.68)
      g.beam([side*9.74,2,z],[side*9.74,16.85,z],.27,.53,iron)
      g.tri([x,9.94,z],[x,16.74,z],shoulder,deckTint,.61)
      for(const h of [3.2,6.55,9.45]){
        const u=x-side*(.43+.095*h)
        g.box([u,h,z],.14,.65,.76,iron)
        for(const d of sides)g.rod([u,h+.13,z+d*.19],[u-.12*side,h+.13,z+d*.19],.078,steel,6)
      }
    }
    for(const h of [3.43,7.67,10.94,15.84]){
      const a=[side*9.36,h,-10.93],b=[side*9.36,h,10.93]
      girder(g,a,b,.56,.48,iron)
    }
    for(const y of [5.18,5.6,6.1]){
      const x=side*8.42
      g.rod([x,y,-10.83],[x,y,10.83],.17,y===5.6?brass:rust,10)
      for(const z of [-8,-3,2,7])g.rod([x,y,z],[x,y,z+.25],.21,iron)
    }
    for(const z of [-10.2,-4.8,4.8,10.2]){
      const x=7.65*side
      g.beam([9.84*side,9.5,z],[x,9.48,z],.2,.26,iron)
      g.rod([x,9.55,z],[x,9.09,z],.16,iron)
      g.rod([x,9.17,z],[x,8.96,z],.27,iron,10,.48)
      g.rod([x,8.94,z],[x,8.52,z],.222,lamp,10,.189)
      g.rod([x,8.54,z],[x,8.46,z],.25,iron)
      for(const k of sides)g.rod([x+k*.222,8.49,z],[x+k*.222,9.04,z],.024,iron,5)
      g.rod([x,8.48,z],[x,6.1,z],.044,iron)
      g.box([x,4.16,z],.166,4.26,.233,rust)
      for(let k=0;k<4;k++)g.box([x,3.2+k*.72,z],.186,.297,.251,yellow)
    }
    for(let j=0;j<8;j++){
      const z=2.52*j-8.82
      const x=side*10.133
      const y=j%3===0?10.52:8.98
      g.box([x,y,z],.111,2.01,1.63,iron)
      g.box([x-.073*side,y,z],.061,1.81,1.47,navy,.41)
      for(let k=0;k<4;k++)g.box([x-.137*side,y-.58+.38*k,z],.092,.078,1.31,rust)
    }
    // Two access ladders leading into the split cargo hold.
    const z=side*7.33,rungX=8.91*side
    for(const k of sides)g.rod([rungX+k*.47,2,z],[rungX+k*.47,14.61,z],.067,steel,6)
    for(let i=0;i<27;i++)g.rod([rungX-.51,2.26+i*.46,z],[rungX+.51,2.26+i*.46,z],.054,rust,6)
    g.wire([side*9.27,15.4,10.3],[side*9.27,16.7,-9.6],2,.063,black)
  }
  for(const z of [-7.43,-2.14,4.65,7.74]){
    girder(g,[-10.4,17.23,z],[10.4,17.23,z],.56,.81)
    g.wire([-9.33,16.7,z],[9.33,16.8,z],.97+random()*1.45,.055,black)
    if(z<0)g.wire([-9.46,16.6,z+.21],[9.51,16.6,z+.21],1.7,.035,rust)
  }
  for(const s of sides)for(const d of sides){
    const x=s*7.54,z=d*9.76
    // Open chain links alternate planes down the broken winch falls.
    const count=Math.floor(13+random()*20)
    for(let i=0;i<count;i++){
      const y=17.2-i*.253
      g.hoop([x,y,z],i%2?[.091,0,0]:[0,0,.091],[0,.173,0],.033,i%3?iron:rust,9,4)
    }
  }
}

function hold(g,x,z,len,paint,h=18.15){
  const a=x-len/2,b=x+len/2
  g.box([x,h+1.28,z],len,2.56,2.48,paint)
  for(const s of sides){
    for(let i=0;i<len/.33;i++){
      const u=a+.18+i*.33
      g.box([u,h+1.28,z+s*1.245],.154,2.42,.082,paint,.74)
    }
    for(const y of [h+.074,h+2.496])g.box([x,y,z+1.259*s],len+.04,.137,.12,iron)
    for(const d of sides){
      const end=s>0?b:a
      g.box([end,h+1.28,z+d*.59],.092,2.44,1.103,paint,.86)
      for(const k of [.28,.84])g.rod([end+s*.086,h+.05,z+d*k],[end+s*.086,h+2.51,z+d*k],.039,iron,5)
      g.box([end+s*.116,h+.96,z+d*.57],.06,.08,.54,steel)
    }
  }
}

function crane(g,x,dx,dz,rise){
  const y=crown
  g.rod([x,y,0],[x,y+3.2,0],1.54,red,14,1.13)
  g.rod([x,y+3,0],[x,y+3.49,0],1.63,iron,14)
  g.box([x,y+4.41,0],3.59,2.26,3.05,yellow)
  g.box([x-.38,y+5.88,1.04],2.08,1.66,1.37,oldWhite)
  g.box([x-.38,y+6.01,1.75],1.79,.932,.067,glass)
  const pivot=[x,y+4.56,0],tip=add(pivot,[dx,rise,dz])
  const dir=unit(sub(tip,pivot)),side=unit([dir[2],0,-dir[0]])
  const corner=(s,t)=>add(add(pivot,sub(tip,pivot),t),side,s*(1.09-.72*t))
  const peak=[x-2.37*Math.sign(dx),y+9.92,0]
  for(const k of sides){
    g.beam(corner(k,0),corner(k,1),.26,.28,yellow)
    g.rod([x,y+4.34,k*1.23],peak,.144,rust)
    g.wire(peak,corner(k,1),.38,.043,black)
    g.wire(peak,corner(k,.68),.49,.031,iron)
    for(let i=0;i<10;i++)g.beam(corner(k,i/10),corner(-k,(i+1)/10),.093,.1,yellow,.83)
  }
  g.rod(corner(-1,1),corner(1,1),.29,iron)
  const hook=add(tip,[0,-max(2,rise*.59),0])
  for(const k of sides)g.rod(corner(k,1),hook,.033,black,5)
  g.box(hook,.37,.76,.61,yellow)
  g.hoop(add(hook,[0,-.52,0]),[.22,0,0],[0,.26,0],.052,iron,10,5)
}

function lookout(g){
  // Accommodation decks, port and starboard wing walkways.
  for(let i=0;i<3;i++){
    const y=crown+i*3.13
    const width=16-i*.52,depth=14-i*.68
    g.box([27,y+1.54,0],width,3.126,depth,oldWhite,.89+i*.05)
    g.box([27,y+.054,0],width+2.6,.245,depth+2.97,iron)
    for(const s of sides){
      const z=depth*.5*s
      deckRail(g,[18.1,y+.14,z+1.21*s],[35.8,y+.14,z+1.21*s],1.12,steel,i===1)
      deckRail(g,[27+s*(width*.5+1),y+.14,-depth*.5-1.11],[27+s*(width*.5+1),y+.14,depth*.5+1.11],1.12,steel)
      for(let j=0;j<7;j++){
        const x=21+j*2
        if(j===1&&i===1||j===5&&i!==1){
          g.box([x,y+1.34,z],1.12,2.38,.22,navy)
          g.rod([x,y+1.88,z],[x,y+1.88,z+s*.136],.249,brass,12)
          g.rod([x,y+1.88,z+s*.13],[x,y+1.88,z+s*.155],.173,black,12)
          g.rod([x-.31,y+.98,z],[x-.31,y+.98,z+s*.19],.078,steel)
          continue
        }
        g.box([x,y+1.97,z],1.116,1.14,.136,iron)
        g.box([x,y+1.97,z+s*.073],.906,.94,.06,(i+2*j)%5===0?black:glass)
        g.box([x,y+2.54,z+s*.096],1.19,.112,.31,linen)
        if((j+3*i)%3===0)g.tri([x-.42,y+1.43,z+s*.02],[x+.43,y+1.43,z+s*.02],[x-.26,y+.39,z+s*.02],red,.51)
      }
      for(let j=-2;j<=2;j++){
        const u=27+s*width*.5
        g.box([u,y+1.96,j*2.35],.11,1.04,1.4,iron)
        g.box([u+s*.058,y+1.96,j*2.35],.08,.88,1.19,glass)
      }
    }
  }
  g.box([25.1,27.21,0],17.31,.31,19.1,red)
  g.box([25.1,28.08,0],14.55,1.61,17.41,salt)
  g.box([25.1,29.58,0],14.55,1.63,17.41,glass)
  g.box([25.1,30.49,0],16.8,.292,19.1,oldWhite)
  for(const s of sides){
    for(let i=0;i<10;i++){
      const x=17.88+i*1.6
      g.beam([x,28.72,s*8.68],[x,30.42,s*8.97],.194,.164,linen)
      if((i+1)%3)g.rod([x+.11,28.8,s*8.85],[x+.94,29.56,s*8.917],.021,iron,5)
    }
    for(let i=0;i<12;i++){
      const z=-8.65+i*1.57
      g.beam([25.1+s*7.26,28.78,z],[25.1+s*7.58,30.43,z],.18,.18,linen)
    }
    deckRail(g,[17,30.61,s*9.36],[33.05,30.61,s*9.36],1.02,iron)
    deckRail(g,[25.1+s*8.07,30.61,-9.39],[25.1+s*8.07,30.61,9.39],1.02,iron)
    g.rod([21,30.6,s*7.33],[21,35.88,s*7.33],.069,iron,7,.034)
    g.rod([21,33,s*7.33],[21,33.42,s*7.33],.158,red)
    // Suspended survival capsule on bent davits.
    for(const x of [22.2,28.9]){
      g.beam([x,17.8,s*8.15],[x,23.71,s*10.56],.34,.34,oldWhite)
      g.beam([x,23.6,s*10.5],[x,23.55,s*12],.28,.27,oldWhite)
      g.rod([x,23.58,s*11.74],[x,20.44,s*11.74],.047,black,5)
    }
    const boat=zSide([25.49,20.52,11.67],s)
    const p=(dx,dy=0)=>add(boat,[dx,dy,0])
    g.tube([p(-4.64,.33),p(-3.9,.13),p(-2.87),p(2.94),p(4.29,.19),p(4.6,.27)],[.153,.81,1.12,1.13,.77,.34],rescue,14)
    g.box(p(0,.71),6.65,.58,1.77,fire)
    for(let i=-2;i<=2;i++)g.box(add(p(i*1.25,.84),[0,0,s*.899]),.88,.34,.087,black)
    g.rod(add(p(-3.99),[0,0,s*.94]),add(p(4.15),[0,0,s*.94]),.086,iron)
  }
  // Twin uptake pipes rise through the banded funnel.
  g.rod([39,crown,0],[39,28,0],2.96,red,16,2.44)
  g.rod([39,27.95,0],[39,29.2,0],2.48,oldWhite,16,2.44)
  g.rod([39,29.19,0],[39,32.13,0],2.46,iron,16,2.27)
  for(const s of sides){
    g.rod([39,32,s*1.09],[39,33.21,s*1.09],.97,black,12)
    g.hoop([39,33.2,s*1.09],[.97,0,0],[0,0,.97],.09,rust,14)
    for(const u of [-.26,.26])g.rod([39+u,18,s*2.93],[39+u,31.9,s*2.62],.052,steel,5)
    for(let i=0;i<26;i++){
      const y=18.41+i*.513
      g.rod([38.74,y,s*(2.93-i*.012)],[39.26,y,s*(2.93-i*.012)],.041,steel,5)
    }
  }
  // Broken aerials, radar arrays, spars and light rigging.
  for(const [x,height] of [[22.75,44.1],[-49,34.3]]){
    const y=x>0?30.61:crown
    g.rod([x,y,0],[x-.71,height,0],.41,oldWhite,10,.12)
    for(const k of [.35,.58,.82]){
      const z=7.6-5.3*k
      const u=x-.71*k,h=mix(y,height,k)
      g.rod([u,h,-z],[u,h,z],.108,iron)
      g.rod([u-2.8,h,0],[u+2.8,h,0],.112,oldWhite)
      for(const s of sides){
        g.wire([u,h,s*z],[x-.71,height,0],.31,.026,black)
        g.rod([u,h,s*z],[u,h+.65,s*z],.052,iron)
        g.rod([u,h+.63,s*z],[u,h+.88,s*z],.13,s>0?red:steel)
      }
    }
    g.box([x-.42,y+4.9,0],3.72,.31,3.2,iron)
    g.box([x-.36,y+5.25,.58],2.35,.49,.58,salt)
    for(const side of sides)g.wire([x, height-1.67,0],[x+side*7.09,y,side*7.63],.54,.038,black)
  }
}

function forecastle(g){
  // Mooring winches and the port stockless anchor.
  for(const s of sides){
    for(let x=-54;x<-44;x+=3.8){
      g.rod([x,17.76,s*5.7],[x,18.86,s*5.7],.52,iron,10)
      g.rod([x,18.78,s*5.7],[x,18.95,s*5.7],.66,rust,10)
    }
    const base=hull(-53,12.76,s,.24)
    g.rod(add(base,[0,0,-s*.86]),base,1.04,iron,16)
    g.rod(base,add(base,[0,0,s*.11]),.76,black,16)
    const eye=add(base,[0,0,s*.62])
    g.hoop(eye,[.51,0,0],[0,.58,0],.19,rust,16)
    const toe=add(eye,[-.65,-4.05,0])
    g.beam(eye,toe,.51,.73,iron)
    for(const k of sides){
      const p=add(toe,[k*2.32,1.61,0])
      g.beam(toe,add(toe,[k*1.25,.19,0]),.76,.66,iron)
      g.beam(add(toe,[k*1.25,.19,0]),p,.71,.65,iron)
      for(const side of sides)g.tri(add(p,[k*.12,.97,0]),add(p,[-1.11,-.83,side*.44]),add(p,[1.11,-.83,side*.44]),iron)
    }
  }
  for(const s of sides){
    g.rod([-43,crown,s*7],[-43,21.11,s*7],.36,oldWhite)
    g.rod([-43,21,s*7],[-44.65,21,s*7],.39,oldWhite,10,.61)
    g.rod([-44.64,21,s*7],[-44.81,21,s*7],.57,black,10)
  }
  for(const x of [-36,-22]){
    g.box([x,18.19,0],11.95,.72,15.46,iron)
    for(let i=0;i<6;i++)g.box([x-5+i*2,18.62,0],1.93,.19,15.33,red,.77)
  }
  hold(g,-28.11,5.98,11.97,navy,18.71)
  hold(g,-28.11,5.98,11.97,red,21.29)
  hold(g,-37.22,5.98,5.98,oldWhite,18.71)
  hold(g,-24.12,-6.11,11.96,red,18.71)
}

// The ship is assembled in its own list and trim, independently of the
// beach. Plates above the centre form one continuous steel lintel.
export function freighter(group,materials){
  const g=new Yard(materials,true),random=seeded(16781)
  tornHull(g,random)
  interior(g,random)
  forecastle(g)
  lookout(g)
  crane(g,-19.58,18.7,2.01,10.43)
  crane(g,-39.2,-16.76,-4.39,6.53)
  g.wire([-49.73,34.13,0],[-39.34,26.9,0],1.77,.048,black)
  g.wire([-17.2,27.5,0],[22.08,43.53,0],5.3,.048,black)
  g.finish(group,'Morrow')
}

// A timber trawler on its beam ends. Missing strakes expose sawn ribs,
// deck beams and sections of the keel, with the wheelhouse still attached.
export function trawler(group,materials){
  const g=new Yard(materials),random=seeded(1721)
  const point=(u,h,s)=>[
    s*(3.74-.066*h*h)*(.51+.54*clamp(h/2.5))*(1-.79*abs(u)**3),
    h+1.21*u*u,15*u]
  for(const s of sides){
    for(let i=0;i<21;i++){
      const a=i/10.5-1,b=a+1/10.5
      const p=h=>point(a,h,s),q=h=>point(b,h,s)
      for(let j=0;j<12;j++){
        if(j>6&&i>8&&i<16&&random()<.63)continue
        const h=j*.336
        const plank=[p(h),q(h),q(h+.337),p(h+.337)]
        g.panel(...(s<0?plank:plank.reverse()),j<5?red:j<10?navy:oldWhite,.77+.28*random())
      }
      const path=curve(9,t=>add(p(t*4.05),[-s*.044,0,0]))
      g.tube(path,.138,umber,6)
      g.rod(p(4.1),q(4.1),.101,rust,6)
      if(i%2===0)g.beam(point(a,3.39,-1),point(a,3.39,1),.19,.19,umber)
      if(i<10||i>16)g.panel(p(3.66),q(3.66),[0,3.66+b*b*1.21,b*15],[0,3.66+a*a*1.21,a*15],deckTint)
    }
  }
  for(const s of sides){
    g.beam([0,.31,s*15],[0,6.14,s*15],.29,.38,iron)
    for(let i=0;i<12;i++){
      const y=i*.336,p=(h,k)=>point(s,y+h,k)
      g.panel(p(0,-1),p(0,1),p(.336,1),p(.336,-1),i<5?red:i<10?navy:oldWhite)
    }
  }
  g.box([0,5.36,-5.24],4.7,2.94,5.83,oldWhite)
  g.box([0,6.96,-5.24],5.24,.311,6.53,red)
  for(let i=0;i<4;i++){
    g.box([-1.67+i*1.07,6.04,-2.31],.89,.978,.127,glass)
    for(const s of sides)g.box([s*2.39,6.04,-7.21+i*1.27],.11,.979,1.04,glass)
  }
  g.rod([0,6.94,-4.07],[0,14.4,-3.26],.147,linen,8,.087)
  g.rod([-3.37,11.8,-3.56],[3.37,11.8,-3.56],.097,rust,7)
  for(const side of sides)g.wire([0,14.3,-3.28],[2.28*side,4.2,side>0?11.2:-10.98],.98,.034)
  g.rod([.81,6.94,-7.16],[.81,8.48,-7.16],.48,iron,12)
  for(const s of sides){
    // Worn tyre fenders hanging off the gunwale.
    for(const i of [-.61,-.3,.28,.59]){
      const [x,y,z]=point(i,2.95,s)
      const anchor=[x+s*.246,y,z]
      const top=point(i,4.12,s)
      g.rod(top,add(anchor,[0,.56,0]),.054,umber,6)
      g.hoop(anchor,[0,.49,0],[0,0,.49],.151,black,14,7)
      g.hoop(add(anchor,[s*.065,0,0]),[0,.506,0],[0,0,.506],.092,iron,14,5)
    }
    const p=(u,y,v)=>[s*u,y,v]
    g.rod(p(1.61,4,-.54),p(5.85,8.7,3.98),.142,yellow,7,.071)
    g.wire(p(5.85,8.7,3.98),p(0,13.07,-3.39),.37,.038)
    g.wire(p(5.85,8.7,3.98),p(2.31,4.44,11.81),1.24,.037)
    g.rod(p(2.06,6.95,-3.35),p(2.06,7.49,-3.35),.086,iron)
    g.rod(p(2.06,7.41,-3.35),p(2.06,7.66,-3.35),.154,s===1?red:navy)
  }
  g.finish(group,'Keel and trawler ribs')
}

export function cargo(group,materials){
  const g=new Yard(materials)
  hold(g,0,0,6.08,red,-.41)
  hold(g,-4.22,3.25,5.97,navy,-.97)
  // Two heavy wire spools stranded on the strand.
  for(const [x,z,r] of [[1.94,3.1,1.22],[-2.63,-3.61,.91]]){
    const p=t=>[x+t,r*.57,z]
    g.rod(p(-.69),p(.69),r*.73,iron,12)
    for(const side of sides){
      g.rod(p(side*.64),p(side*.82),r,oldWhite,14)
      g.rod(p(side*.81),p(side*.88),r*.19,iron,10)
    }
    for(let i=0;i<6;i++)g.hoop(p((i-2.5)*.216),[0,r*.73,0],[0,0,r*.73],.091,rust,16,5)
  }
  g.finish(group,'Lost freight')
}
