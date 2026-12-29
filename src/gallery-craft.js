// Echo Gallery. Keep station ownership identical to the rock vault's nine
// metre bays, including the final free-standing rib at the far portal.
const {hypot,abs,cos,sin,PI}=Math
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const sub=(a,b)=>add(a,b,-1)
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
const unit=v=>v.map(x=>x/hypot(...v))
const scale=(v,k)=>v.map(x=>x*k)
const iron=[.085,.106,.125],gunmetal=[.185,.207,.219],zinc=[.46,.49,.48]
const copper=[.49,.226,.069],oak=[.69,.55,.44],cedar=[.45,.38,.34]
const basalt=[.31,.34,.39],granite=[.58,.59,.56],porcelain=[.60,.55,.44]
const socket=[.103,.078,.062],brass=[.86,.52,.19]
const plain=[.18,.016,.79,.095]

export function galleryCraft(wood,metal,start,end,portable,anchor,stone) {
  if(end<=1608||start>1752)return
  const up=[0,1,0]
  let along
  let grain=0
  function tint(color,normal) {
    // Match the surrounding iron and masonry materials, which consume
    // vertex diffuse colours on both renderers. Wood has GPU lighting.
    const diffuse=.75+.21*normal[1]-.23*normal[0]+.1*normal[2]
    return scale(color,diffuse)
  }
  function beam(mesh,a,b,width,height,color,closed=true) {
    const z=unit(sub(b,a)),x=unit(cross(abs(z[1])>.96?along:up,z)),y=cross(z,x)
    const ring=p=>[add(add(p,x,-width/2),y,-height/2),add(add(p,x,width/2),y,-height/2),
      add(add(p,x,width/2),y,height/2),add(add(p,x,-width/2),y,height/2)]
    const low=ring(a),high=ring(b),length=hypot(...sub(a,b))
    const row=((grain++*3)%8)*.125
    for(let i=0;i<4;i++){
      const j=(i+1)%4,n=[scale(y,-1),x,y,scale(x,-1)][i]
      const uv=mesh===wood?[.013,row+.006,Math.max(.18,length/3.83),row+.118]:
        mesh===stone?[.13,row,.13+length*.41,row+.41*(i%2?height:width)]:plain
      const shade=mesh===wood&&!portable?color:tint(color,n)
      mesh.quad(low[j],high[j],high[i],low[i],shade,uv)
    }
    if(!closed)return
    const cap=mesh===stone?[.14,.19,.72,.68]:plain
    mesh.quad(...high,tint(color,z),cap)
    mesh.quad(...low.reverse(),tint(color,scale(z,-1)),cap)
  }
  // Turned conduit, hex nuts and the spun rings on a lamp. The rings
  // have separate radii so a shade can flare without flat cutout planes.
  function round(a,b,r0,r1,color,sides=portable?5:9,cap=false) {
    const z=unit(sub(b,a)),x=unit(cross(abs(z[1])>.96?along:up,z)),y=cross(z,x)
    const first=metal.xyz.length/3
    for(let j=0;j<sides;j++){
      const t=2*PI*j/sides,n=add(scale(x,cos(t)),y,sin(t))
      const c=tint(color,n),i=metal.point(add(a,n,r0),.48,.055,c)
      metal.point(add(b,n,r1),.52,.055,c)
      const next=j+1===sides?first:i+2
      metal.idx.push(i,next,i+1,i+1,next,next+1)
      if(cap&&j>0&&j<sides-1)metal.idx.push(first+1,i+1,next+1)
    }
  }
  for(let s=1608;s<=1752;s+=9){
    if(s<start||s>=end)continue
    const at=(u,h,ds=0)=>anchor(s+ds,u,h)
    along=unit(sub(at(0,0,.5),at(0,0,-.5)))
    const portal=s===1608||s===1752
    const post=(mesh,u,a,b,w,d,color)=>beam(mesh,at(u,a),at(u,b),w,d,color)
    const clamp=(a,b,x,y,w,d,color)=>beam(metal,at(a,b),at(x,y),w,d,color)
    for(const sign of [-1,1]){
      const pillar=5.61*sign,leg=4.86*sign
      if(stone){
        // Stepped ashlar with recessed mortar joints and a coping stone.
        for(let i=0;i<3;i++)post(stone,pillar,-.14+i*.404,.246+i*.404,
          1.64-i*.046,1.91-i*.041,scale(basalt,1+i*.16))
        post(stone,pillar,1.086,1.251,1.78,1.98,granite)
        post(stone,pillar,4.03,4.19,1.58,1.89,granite)
      }
      post(metal,leg,1.17,1.31,.48,.76,iron)
      post(metal,leg,1.295,1.36,.431,.657,copper)
      post(metal,leg,3.83,4.08,.41,.69,gunmetal)
      // Knees rise inboard of the stone vault. Keep the existing side
      // openings clear, including the diagonal beams at the portals.
      if(!portal){
        beam(wood,at(leg,3.31),at(sign*3.35,7.36),.37,.405,oak)
        beam(wood,at(sign*4.68,4.69),at(sign*3.82,5.8),.23,.33,cedar)
      }
      clamp(sign*4.57,3.64,sign*4.31,4.31,.433,.15,iron)
      clamp(sign*3.62,6.84,sign*3.32,7.39,.593,.33,gunmetal)
      // Through rods with exposed heads on each face of the frame.
      for(const side of [-1,1])for(const [u,h] of [[4.46,3.93],[3.46,7.12],[2.15,7.83]]){
        const d=u>4?.216:.31
        round(at(sign*u,h,(d-.127)*side),at(sign*u,h,(d+.082)*side),.08,.071,zinc,6,true)
      }
      clamp(sign*2.08,7.75,sign*2.21,8.19,.47,.68,iron)
      for(const h of [1.68,3.9])
        round(at(sign*4.77,h),at(sign*4.61,h),.081,.067,brass,6,true)
    }
    // A broad built-up collar and crown gusset tie the long purlins
    // together. The underside is visible from both riding directions.
    beam(wood,at(-4.12,5.24),at(4.12,5.24),.32,.37,oak)
    for(const sign of [-1,1]){
      beam(wood,at(sign*2.91,5.36),at(sign*.11,7.96),.236,.25,cedar)
      clamp(sign*2.94,4.99,sign*2.94,5.55,.285,.435,iron)
      clamp(sign*4.21,4.95,sign*4.21,5.58,.45,.51,iron)
    }
    post(wood,0,5.37,8.22,.31,.31,oak)
    post(metal,0,5,5.61,.423,.433,gunmetal)
    post(metal,0,7.57,8.2,.51,.51,iron)
    for(const u of [-2.94,0,2.94])for(const side of [-1,1])
      round(at(u,5.24,side*.094),at(u,5.24,side*.282),.092,.078,zinc,6,true)
    // Forged sleeves span the separate, square-cut timbers of the main
    // vault. Each follows the bisector of the two adjoining arch segments.
    for(const sign of [-1,1])for(const [x,y,angle] of [
      [4.94,6.52,.965],[3.63,7.61,.507],[1.88,8.16,.208]
    ]){
      const dx=.18*cos(angle),dy=.18*sin(angle)
      clamp(sign*(x+dx),y-dy,sign*(x-dx),y+dy,.632,.565,gunmetal)
    }
    clamp(-.21,8.37,.21,8.37,.632,.562,iron)
    if(s===1752)continue

    // Space the lagging under the stone skin. Each board follows the
    // arch profile instead of spanning the daylight openings below it.
    const ribs=[[-4.87,6.15],[-3.49,7.31],[-1.79,7.89],[0,8.06],[1.79,7.89],[3.49,7.31],[4.87,6.15]]
    for(let i=0;i<10;i++){
      const offset=.56+i*.872,width=.493+.053*sin(i*7.1+s)
      const color=scale(cedar,.85+.23*cos(i*2.14+s*.8))
      // Share the exact cross-section at every bend. Bisecting the face
      // normals and scaling by sec(half angle) produces a flush miter.
      const angles=ribs.slice(1).map(([x,y],j)=>Math.atan2(y-ribs[j][1],x-ribs[j][0]))
      const rings=ribs.map(([x,y],j)=>{
        const a=angles[j-1]??angles[0],b=angles[j]??a
        const t=(a+b)*.5,h=.056/cos((a-b)*.5),dx=-h*sin(t),dy=h*cos(t)
        const front=offset-width*.5,back=offset+width*.5
        return [at(x-dx,y-dy,front),at(x-dx,y-dy,back),at(x+dx,y+dy,back),at(x+dx,y+dy,front)]
      })
      const v=.125*((i*3+s)%8)
      let u=.02
      for(let j=1;j<rings.length;j++){
        const a=rings[j-1],b=rings[j],next=u+hypot(...sub(a[0],b[0]))/3.83
        for(let k=0;k<4;k++){
          const n=(k+1)%4
          const shade=portable?tint(color,unit(cross(sub(b[n],a[n]),sub(a[k],a[n])))):color
          wood.quad(a[n],b[n],b[k],a[k],shade,[u,v+.006,next,v+.118])
        }
        u=next
      }
      wood.quad(...rings[0].reverse(),color,plain)
      wood.quad(...rings.at(-1),color,plain)
    }
    for(const sign of [-1,1]){
      const u=sign*3.48
      beam(wood,at(u,7.18,-.045),at(u,7.18,9.045),.18,.245,scale(oak,.68))
      for(const [a,b] of [[.25,1.76],[8.75,7.24]])
        beam(wood,at(sign*4.87,3.77,a),at(sign*4.87,4.63,b),.21,.25,cedar)
    }

    // Conduit shoes and ceramic insulators on the closed side.
    for(const distance of [1.56,4.5,7.44]){
      beam(metal,at(5.41,2.38,distance),at(4.99,2.38,distance),.113,.51,gunmetal)
      for(const height of [2.26,2.51])
        round(at(5.11,height,distance),at(4.932,height,distance),.099,.075,porcelain,6,true)
    }
    const cable=t=>at(4.43,4.47-.95*t*(1-t),9*t)
    for(let i=0;i<8;i++)round(cable((i-.014)/8),cable((i+1.014)/8),.031,.031,socket,5)
    for(const t of [.18,.5,.82])
      round(cable(t),at(4.75,4.49,9*t),.042,.042,gunmetal,5)
    // Copper-capped utility lantern on the original light's mounting arm.
    const lamp=(h,t=0,r=0)=>at(4.72+r*cos(t),h,4.5+r*sin(t))
    const ring=(a,b,r0,r1,color)=>round(lamp(a),lamp(b),r0,r1,color,portable?10:18)
    ring(3.55,3.85,.231,.231,[6.4,2.49,.45])
    ring(3.49,3.562,.298,.25,iron)
    ring(3.536,3.574,.261,.261,brass)
    ring(3.826,3.886,.259,.29,gunmetal)
    ring(3.86,3.932,.415,.415,copper)
    ring(3.932,4.046,.415,.377,copper)
    ring(4.046,4.158,.377,.112,iron)
    ring(3.40,3.464,.131,.318,copper)
    for(let j=0;j<8;j++){
      const t=PI*j/4
      round(lamp(3.55,t,.244),lamp(3.869,t,.244),.018,.018,socket,5)
    }
    beam(metal,at(5.525,3.34,4.5),at(4.945,3.919,4.5),.087,.083,copper)
  }
}
