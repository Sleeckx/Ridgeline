// Mirror Lake landing. Local y=0 is the lake, +z points away from shore.
// The same indexed models cast shadows and appear in the lake reflection.
const {sin,cos,hypot,PI,abs,min,max}=Math
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i])
const unit=v=>v.map(x=>x/hypot(...v))
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const tint=(c,k)=>c.map(x=>x*k)
const oak=[.96,.89,.81],heart=[.52,.41,.35],coal=[.095,.108,.122]
const cedar=[1.06,.76,.53],paint=[.11,1.02,1.64],trim=[1.52,1.33,1.04]
const rope=[.79,.61,.39],rust=[.83,.105,.034],copper=[1.06,.17,.055]
const brass=[1.14,.656,.237],lamp=[3.78,1.76,.46],slate=[.145,.21,.26]
const sides=[-1,1]

export function lakeCraft(wood,metal,portable,landing){
  let seed=381722
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const at=v=>landing(...v)
  function uv(batch,len=1,w=.28){
    if(batch===metal)return [.04,.05,.96,.93]
    const tile=Math.floor(rand()*32)
    const u=min(.496,max(.025,len/7.7)),v=min(.059,max(.009,w/4.96))
    const x=(tile%2)*.5+.002+rand()*(.496-u)
    const y=Math.floor(tile/2)*.0625+.00175+rand()*(.059-v)
    return rand()<.5?[x,y,x+u,y+v]:[x+u,y+v,x,y]
  }
  function face(batch,a,b,c,d,color,coords){
    const axis=add(b,a,-1),edge=add(d,a,-1)
    if(portable||batch===metal){
      const [x,y,z]=unit(cross(axis,edge))
      const sun=max(0,-.944*x+.3*y+.132*z)
      color=tint(color,.73+.21*y+.38*sun)
    }
    batch.quad(at(a),at(b),at(c),at(d),color,coords||uv(batch,hypot(...axis),hypot(...edge)))
  }
  // The long edge always follows the lumber's grain, even on rafters,
  // diagonals and sloped boards. Give each piece its own sides and end grain.
  function beam(batch,a,b,w,h,color){
    const dir=unit(add(b,a,-1))
    const side=abs(dir[1])>.999?[1,0,0]:unit(cross([0,1,0],dir))
    const up=cross(dir,side)
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(add(p,side,i*w/2),up,j*h/2))
    const A=ring(a),B=ring(b)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      face(batch,A[j],B[j],B[i],A[i],color)
    }
    face(batch,A[0],A[3],A[2],A[1],tint(color,.82))
    face(batch,B[0],B[1],B[2],B[3],tint(color,.82))
  }
  const plank=(a,b,w,h,c=oak)=>beam(wood,a,b,w,h,c)
  const bar=(a,b,w,h,c=coal)=>beam(metal,a,b,w,h,c)

  // Parallel-transport the cross-section for ropes, handrails and gunwales.
  function tube(points,r,color,n=8,batch=metal,closed=false){
    if(portable)n=min(n,6)
    let up,base=batch.xyz.length/3
    const last=points.length-1,tex=uv(batch,3,r*4)
    for(let i=0;i<=last;i++){
      const tangent=unit(add(points[min(last,i+1)],points[max(i-1,0)],-1))
      if(!up)up=abs(tangent[1])>.96?[1,0,0]:[0,1,0]
      const side=unit(cross(up,tangent))
      up=cross(tangent,side)
      const dye=typeof color==='function'?color(i):color
      for(let j=0;j<n;j++){
        const a=2*PI*j/n
        const normal=add(tint(side,cos(a)),up,sin(a))
        const p=add(points[i],normal,r)
        const shade=(batch===metal||portable) ? .77+.17*normal[1]-.19*normal[0] : 1
        const k=batch.point(at(p),tex[0]+(tex[2]-tex[0])*i/last,tex[1]+(tex[3]-tex[1])*(.5+.49*sin(a)),tint(dye,shade))
        if(i){
          const prev=j?k-1:k+n-1
          batch.idx.push(prev-n,k-n,k,prev-n,k,prev)
        }
      }
    }
    if(closed)for(let j=1;j<n-1;j++){
      const end=base+n*last
      batch.idx.push(base,base+j+1,base+j,end,end+j,end+j+1)
    }
  }
  const rod=(a,b,r,c=coal,n=8)=>tube([a,b],r,c,n,metal,true)
  const path=(n,point)=>Array.from({length:n+1},(_,i)=>point(i/n))
  const moor=(a,b,sag)=>tube(path(16,t=>add(add(a,add(b,a,-1),t),[0,-4*sag*t*(1-t),0])),.028,rope)
  const bolt=(x,y,z,c=brass)=>rod([x,y,z-.017],[x,y,z+.016],.036,c,6)

  // Braced pile bent, tide-stained feet and iron collars.
  for(const z of [-5.7,-2.61,.63,3.54,5.44]){
    plank([-5.27,.39,z],[6.26,.39,z],.41,.39,heart)
    for(const x of [-4.84,-1.85,1.76,5.72]){
      tube([[x,-4.88,z],[x,.59,z]],.205,heart,10,wood,true)
      rod([x,.07,z],[x,.22,z],.221,coal,10)
      if(z===5.44)plank([x,-.56,z-.11],[x+(x>4?-1:1),.36,z-.11],.19,.18,heart)
    }
  }
  // Independent deck boards with staggered butt joints and iron pins.
  plank([-5.24,.548,-.56],[6.26,.548,-.56],12.556,.082,heart)
  plank([5.315,.545,5.63],[5.315,.545,12.37],1.893,.085,heart)
  for(let j=0;j<52;j++){
    const z=-6.85+(j+.5)*.37
    const joints=j<34?[-5.25,-1.68+.21*(j%3),2.15+.19*(j%2),6.27]:[4.36,6.27]
    for(let k=1;k<joints.length;k++){
      const a=joints[k-1]+.006,b=joints[k]-.006,y=.625+.006*rand()
      plank([a,y,z],[b,y,z],.356,.095,tint(oak,.83+.27*rand()))
      if(!portable)for(const x of [a+.084,b-.084])rod([x,y+.04,z],[x,y+.055,z],.018,coal,6)
    }
  }
  for(const x of [4.51,6.08]){
    plank([x,.39,5.39],[x,.39,12.41],.23,.38,heart)
    for(const z of [6.61,9.58,12.23]){
      tube([[x,-4,z],[x,.08,z],[x,.77,z],[x,1.31,z]],.142,heart,12,wood,true)
      rod([x,1.04,z],[x,1.18,z],.154,trim,12)
      rod([x,1.31,z],[x,1.37,z],.167,slate,12)
      rod([x,1.37,z],[x,1.407,z],.12,coal)
    }
  }
  plank([-5.27,.48,5.61],[4.4,.48,5.61],.27,.29,heart)
  for(const [a,b] of [[6.61,9.58],[9.58,12.23]])moor([6.08,1.21,a],[6.08,1.21,b],.31)
  // Ladder rungs continue below the waterline.
  for(const x of [4.98,5.66]){
    tube([[x,.66,11.86],...path(8,t=>[x,.905+.313*sin(t*PI),12.29-.313*cos(t*PI)]),[x,-1.21,12.603]],.045,slate)
  }
  for(let i=0;i<6;i++)rod([4.99,.53-.29*i,12.60],[5.65,.53-.29*i,12.60],.037,trim)

  // Lapped cedar walls, corner joinery and inset window casements.
  for(const side of sides){
    const x=side*4.64
    plank([x-side*.096,2.658,-6.84],[x-side*.096,2.658,3.64],.081,3.97,heart)
    for(let i=0;i<15;i++){
      const y=.806+i*.265
      const joints=[-6.85,-3.18,.27,3.65]
      for(let j=1;j<joints.length;j++){
        plank([x,y,joints[j-1]+.01],[x,y,joints[j]-.01],.125,.259,tint(cedar,.67+rand()*.36))
      }
    }
    for(const z of [-6.85,-3.18,.27,3.65]){
      plank([x,.59,z],[x,4.71,z],.29,.27,heart)
      plank([x,.67,z],[x,1.17,z],.37,.37,oak)
      bar([x,1.13,z],[x,1.23,z],.385,.384)
    }
    for(const z of [-4.89,-1.4,1.97]){
      const u=x+side*.128
      for(let i=0;i<4;i++)for(let row=0;row<2;row++){
        const a=z-1.11+i*.555,y=row?3.04:2.12
        const glass=row?[.155,.326,.49]:[.035,.112,.156]
        const left=side>0?a+.555:a,right=side>0?a:a+.555
        face(metal,[u,y,left],[u,y,right],[u,row?3.67:3.04,right],[u,row?3.67:3.04,left],tint(glass,.78+.37*rand()))
      }
      for(let i=-2;i<=2;i++)bar([u+side*.036,2.1,z+.555*i],[u+side*.036,3.68,z+.555*i],.093,i%2?.048:.098,trim)
      for(const y of [2.12,3.04,3.67])bar([u+side*.047,y,z-1.16],[u+side*.047,y,z+1.16],.106,.102,trim)
      plank([u,2.013,z-1.27],[u,2.013,z+1.27],.36,.1,oak)
      plank([u,3.80,z-1.26],[u,3.80,z+1.26],.21,.145,heart)
    }

    // Standing-seam copper roof with raised folds, purlins and snow rails.
    const tip=5.56*side,start=-7.8,end=4.73,n=24
    const roof=(x,z,rise=0)=>[side*x,7.88-x*.675+rise,z]
    // Continuous boarding underneath the folded roof and a fascia close
    // up the ends of the seams when they are seen from below the eaves.
    const mid=(start+end)/2
    plank(roof(-.042,mid,-.097),roof(5.53,mid,-.097),end-start,.095,heart)
    plank(roof(5.49,start,-.19),roof(5.49,end,-.19),.167,.227,oak)
    for(let i=0;i<n;i++){
      const z=start+(end-start)*(i+.5)/n
      bar(roof(0,z),roof(5.56,z),.517,.09,tint(copper,.72+.36*rand()))
      const seam=z-.261
      bar(roof(.02,seam,.064),roof(5.58,seam,.064),.055,.071,rust)
      if(i%2===0){
        plank(roof(.08,z,-.19),roof(5.62,z,-.19),.16,.22,heart)
        rod(roof(4.79,z,.012),roof(4.79,z,.333),.039,coal)
        bar(roof(4.655,z,.065),roof(4.93,z,.065),.136,.064,slate)
      }
    }
    rod(roof(4.79,start,.32),roof(4.79,end,.32),.041,slate)
    for(const x of [1.71,3.56,5.48])plank(roof(x,start,-.32),roof(x,end,-.32),.19,.19,heart)
    for(const z of [start-.03,end+.03])bar(roof(0,z),roof(5.67,z),.201,.225,trim)
    rod([tip,3.99,start],[tip,3.99,end],.122,slate,12)
    tube([[tip,4,-6.3],[tip,3.84,-6.3],[x+side*.25,3.48,-6.3],[x+side*.25,.74,-6.3],[tip,.54,-6.3]],.084,coal)
  }
  rod([0,7.94,-7.95],[0,7.94,4.93],.161,copper,12)

  // Individually fitted gable boards, weather battens and knee braces.
  for(const z of [3.65,-6.85]){
    const sign=Math.sign(z)
    plank([-4.58,2.651,z-sign*.082],[4.58,2.651,z-sign*.082],.076,3.968,heart)
    const backing=(x,y)=>[sign*x,y,z-sign*.107]
    for(const a of [-4.47,0]){
      const b=a+4.47
      face(wood,backing(a,4.609),backing(b,4.609),backing(b,7.77-abs(b)*.675),backing(a,7.77-abs(a)*.675),heart)
    }
    for(let i=0;i<31;i++){
      const x=(i-15)*.3
      plank([x,.68,z],[x,7.74-abs(x)*.675,z],.295,.114,tint(cedar,.59+rand()*.43))
      if(i%2===0&&i<30)plank([x+.15,4.64,z+sign*.076],[x+.15,7.75-abs(x+.15)*.675,z+sign*.076],.05,.062,heart)
    }
    for(const s of sides){
      plank([0,7.59,z+sign*.15],[4.71*s,4.41,z+sign*.15],.22,.22,oak)
      plank([s*4.47,3.51,z+sign*.185],[s*3.48,4.56,z+sign*.185],.15,.18,oak)
    }
    plank([-4.81,4.56,z+sign*.2],[4.81,4.56,z+sign*.2],.34,.32,heart)
  }
  // Sea-green double doors, forged strap hinges, latch and warm eave lamps.
  for(const s of sides){
    for(let j=0;j<12;j++){
      const x=s*(.129+j*.255)
      plank([x,.71,3.79],[x,4.39,3.79],.246,.112,tint(paint,.81+.32*rand()))
    }
    plank([s*3.13,.68,3.91],[s*3.13,4.54,3.91],.22,.24,heart)
    plank([s*.081,.72,3.935],[s*.081,4.37,3.935],.134,.15,oak)
    plank([s*.12,1.05,3.919],[s*2.99,3.84,3.919],.147,.17,oak)
    for(const h of [1,3.86,4.334])plank([s*.15,h,3.94],[s*3.03,h,3.94],.16,.167,oak)
    for(const h of [1.38,3.51]){
      bar([s*3.15,h,3.944],[s*2.17,h,3.944],.09,.12)
      rod([s*3.038,h-.124,4.032],[s*3.038,h+.124,4.032],.059)
      for(const x of [2.27,2.57,2.87])bolt(x*s,h,4.002)
    }
    const x=s*3.87
    bar([x,2.91,3.765],[x,3.72,3.765],.24,.19)
    bar([x,3.68,3.82],[x,3.68,4.23],.083,.091)
    rod([x,3.02,4.19],[x,3.57,4.19],.147,lamp,12)
    for(const y of [3,3.56,3.66])rod([x,y,4.19],[x,y+.069,4.19],y===3.56?.26:.189)
    for(const dx of [-.119,.119])rod([x+dx,3.05,4.30],[x+dx,3.58,4.30],.018)
    for(const h of [1.75,2.32])bolt(s*.08,h,4.035)
    tube(path(22,t=>[s*.26+.108*cos(t*PI*2),2.06+.136*sin(t*PI*2),3.959]),.026,brass)
    rod([s*.26,2.2,3.83],[s*.26,2.2,3.969],.052)
  }
  bar([-.47,2.52,3.99],[.47,2.52,3.99],.094,.12)
  bar([0,2.28,4.06],[0,2.51,4.06],.19,.084,brass)
  for(let i=-2;i<=2;i++)bar([i*.47,5.04,3.932],[i*.47,6.42,3.932],.081,.127,trim)
  for(const y of [5.06,5.77,6.42])bar([-.97,y,3.947],[.97,y,3.947],.116,.104,trim)
  for(let i=-2;i<2;i++)for(const y of [5.04,5.75]){
    const x=i*.47
    face(metal,[x,y,3.90],[x+.47,y,3.90],[x+.47,y+.68,3.90],[x,y+.68,3.90],tint(lamp,.43+.45*rand()))
  }
  plank([-1.14,4.91,3.927],[1.14,4.91,3.927],.41,.16,oak)
  for(const s of sides)plank([s*.74,4.72,3.84],[s*.74,4.9,4.073],.096,.09,heart)

  // Lifebuoy with four canvas bands and a loose grab line.
  plank([-4.61,.64,5.41],[-4.61,2.44,5.41],.18,.23,heart)
  bar([-4.61,2.35,5.38],[-4.61,2.35,5.75],.11,.092,brass)
  const hoop=(t,r)=>[-4.61+r*cos(t*2*PI),1.71+r*sin(t*2*PI),5.63]
  tube(path(64,t=>hoop(t,.52)),.11,i=>(i+2)%16<5?trim:copper,12)
  tube(path(64,t=>hoop(t,.59+.14*sin(t*4*PI)**2)),.019,rope)

  // Riveted canoe. Interior and exterior are independent hull surfaces.
  const bow=(t,side,level=1)=>[3.21+.17*t+side*.69*level*(1-t*t),.304+.31*t*t-(1-level)*1.37,9.22+3.16*t]
  const segments=portable?16:32
  for(let i=0;i<segments;i++){
    const t=max(-.999,2*i/segments-1),next=min(.999,2*(i+1)/segments-1)
    face(wood,bow(t,-1,.819),bow(next,-1,.819),bow(next,1,.819),bow(t,1,.819),oak)
  }
  for(const s of sides){
    const edge=path(segments,q=>bow(q*2-1,s))
    tube(edge,.051,trim)
    tube(path(segments,q=>bow(q*2-1,s,.923)),.026,coal)
    for(let i=0;i<segments;i++){
      const u=2*i/segments-1,t=s===1?u:u+2/segments,next=s===1?u+2/segments:u
      for(const level of [.73,.82,.91]){
        const p=level+.09
        face(metal,bow(t,s,p),bow(next,s,p),bow(next,s,level),bow(t,s,level),[2.08,.416,.022])
        const inner=(q,h)=>add(bow(q,s,h),[-s*.041*(1-q*q),0,0])
        face(wood,inner(t,level),inner(next,level),inner(next,p),inner(t,p),heart)
      }
      if(!portable&&i%2===0){
        const a=bow(u,s,.966)
        rod(a,add(a,[s*.042,0,0]),.017,brass,6)
      }
    }
    for(let i=-4;i<=4;i++){
      const rib=h=>add(bow(i*.185,s,h),[-s*.049,0,0])
      plank(rib(.814),rib(.98),.047,.048,oak)
    }
  }
  for(const t of [-.55,0,.54])plank(bow(t,-1,.962),bow(t,1,.962),.235,.071,oak)
  for(const s of sides){
    rod(bow(s,1,.73),bow(s,1,.997),.036,coal)
    rod(bow(s,1,.957),bow(s,1,1.036),.056,trim)
    moor(bow(s,1),[4.51,1.19,s>0?12.23:6.61],.199)
    const a=bow(-.58,s,.91),b=bow(.6,s,.91)
    a[1]=.5;b[1]=.55
    rod(a,b,.032,rope)
    plank(b,add(b,[s*.032,.047,.81]),.147,.051,cedar)
  }
  // Rope coil, bronze cleats and a pair of tackle boxes on the landing.
  for(const x of [-3.34,.94,3.78]){
    bar([x-.25,.707,5.38],[x+.25,.707,5.38],.151,.06)
    for(const s of sides)rod([x+.08*s,.716,5.38],[x+.16*s,.86,5.38],.039,brass)
    rod([x-.29,.86,5.38],[x+.29,.86,5.38],.043,brass)
  }
  tube(path(portable?68:144,t=>[5.13+(.094+t*.264)*cos(t*10*PI),.704+.02*t,7.76+(.086+t*.22)*sin(t*10*PI)]),.024,rope)
  for(const [x,z,h] of [[-3.85,4.49,.62],[-3.13,4.81,.42]]){
    for(let j=0;j<4;j++)plank([x-.31,.68+(j+.5)*h/4,z],[x+.31,.68+(j+.5)*h/4,z],.56,h/4-.008,cedar)
    plank([x-.328,.72+h,z],[x+.328,.72+h,z],.59,.07,oak)
    for(const side of sides)bar([x+side*.209,.69,z+.291],[x+side*.209,.756+h,z+.291],.059,.024,slate)
  }
}
