// Eagle Gorge. Stations run down the road, u is distance to the right,
// and heights are measured above the deck. Batch all the steel in the
// same 80 m sections as the track, including the two anchor blocks.
const paint = [.79,.092,.024], vermilion = [.98,.152,.036], oxide = [.41,.046,.017]
const slate = [.066,.098,.134], iron = [.115,.16,.205], wire = [.185,.235,.278]
const nickel = [.54,.61,.65], zinc = [.32,.386,.455], black = [.027,.039,.049]
const matteSteel = [.143,.181,.211]
const gold = [1,.51,.052], enamel = [.89,.844,.652], amber = [1.32,.224,.014]
const {sin,cos,PI,abs,max,min,hypot} = Math
const add = (a,b,f=1) => [a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f]
const delta = (a,b) => [b[0]-a[0],b[1]-a[1],b[2]-a[2]]
const unit = v => {
  const f = 1/hypot(v[0],v[1],v[2])
  return [v[0]*f,v[1]*f,v[2]*f]
}
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
const up = [0,1,0], forward = [0,0,-1]
// Stay on the brushed inset between the old iron atlas's bolt rows.
// The splice hardware on this bridge has its own geometry.
const plain = [.14,.016,.9,.064]
const sides = [-1,1]

// The direction of a vertical member's flanges follows the bridge.
function basis(a,b,along) {
  const axis = unit(delta(a,b))
  const across = unit(cross(abs(axis[1])>.96 ? along : up,axis))
  return [across,cross(axis,across)]
}

function fabrication(batch,portable,along,sun,matte=false) {
  // The GPU receives unlit albedo. The portable steel rasterizer expects
  // diffuse face colours. Both passes use the same physical profiles.
  function tint(color,normal) {
    if (!portable) return color
    const direct = max(0,normal[0]*sun[0]+normal[1]*sun[1]+normal[2]*sun[2])
    const sky = .44+.18*normal[1]
    return [color[0]*(sky+direct*1.35),color[1]*(sky+.068+direct),color[2]*(sky+.18+direct*.69)]
  }
  function face(a,b,c,d,paint,uv=plain) {
    const shade = portable ? tint(paint,unit(cross(delta(a,b),delta(a,d)))) : paint
    batch.quad(a,b,c,d,shade,uv)
  }
  function beam(a,b,w,h,color,closed=true,uv=plain) {
    const [x,y] = basis(a,b,along)
    const ring = p => [add(add(p,x,-w/2),y,-h/2),add(add(p,x,w/2),y,-h/2),
      add(add(p,x,w/2),y,h/2),add(add(p,x,-w/2),y,h/2)]
    const start = ring(a), end = ring(b)
    for (let j=0;j<4;j++) {
      const k = (j+1)%4
      face(start[k],end[k],end[j],start[j],color,uv)
    }
    if (closed) {
      face(start[3],start[2],start[1],start[0],color)
      face(end[0],end[1],end[2],end[3],color)
    }
  }
  // Use contiguous rings for the suspension strands. The tangent at
  // each interior ring bisects the adjacent segments to avoid open seams.
  function tube(path,radius,color,segments,cap=false) {
    const first = batch.xyz.length/3, last = path.length-1
    for (let i=0;i<=last;i++) {
      const [x,y] = basis(path[max(0,i-1)],path[min(last,i+1)],along)
      for (let j=0;j<segments;j++) {
        const a = 2*PI*j/segments,c=cos(a),s=sin(a)
        const normal = [x[0]*c+y[0]*s,x[1]*c+y[1]*s,x[2]*c+y[2]*s]
        const k = batch.point(add(path[i],normal,radius),matte?.5:.14+.76*i/last,
          matte?.04:.04+.024*s,matte?color:tint(color,normal))
        if (i===0) continue
        const n = j===0 ? k+segments-1 : k-1
        batch.idx.push(n-segments,k-segments,k,n-segments,k,n)
      }
    }
    if (cap) {
      const end = first+last*segments
      for (let j=1;j<segments-1;j++) batch.idx.push(first,first+j+1,first+j,end,end+j,end+j+1)
    }
  }
  function pin(a,b,r,color,slices=8) {
    tube([a,b],r,color,portable ? min(5,slices) : slices,true)
  }
  return {beam,tube,pin,face}
}

// Facing the road, each tower has a separate riveted web between its
// two flanges. Distances are measured outwards from the race centreline.
// The front nuts stay behind the rail even at the bottom of the tower.
function towerWeb(at,sign,portable,{beam,pin,face}) {
  const p = (distance,z,y) => at(sign*distance,y,z)
  const brown = [.285,.057,.024], redLead = [.64,.105,.043]
  const agedSteel = [.164,.215,.246], rim = [.946,.257,.069]
  const panel = (d,z,y,depth,width,height,color,uv) =>
    beam(p(d,z,y-height/2),p(d,z,y+height/2),depth,width,color,true,uv)
  const rivet = (d,z,y,r,finish,washer=false) => {
    if (washer) pin(p(d+.005,z,y),p(d-.008,z,y),r*1.41,black,10)
    pin(p(d+.003,z,y),p(d-.024,z,y),r,finish,6)
  }
  // Clipped corners on the joint plates. Separate return faces catch
  // raking light on the edges of the plate as the rider goes by.
  function gusset(zSide,ySide,base) {
    const z=zSide*.504
    const shape=[[0,0],[.293,0],[.293,.061],[.058,.294],[0,.294]]
    const front=shape.map(([w,h])=>p(3.903,z-zSide*w,base-ySide*h))
    if (zSide*ySide===sign) front.reverse()
    const offset=delta(at(sign*3.903,0),at(sign*3.982,0))
    const back=front.map(a=>add(a,offset))
    // Divide the clipped corner at its midpoint so the five-sided
    // plate can use the same pairs of triangles as a beam flange.
    const middle=add(front[3],delta(front[3],front[4]),.5)
    face(front[0],front[1],front[2],front[3],redLead)
    face(front[0],front[3],middle,front[4],redLead)
    face(back[3],back[2],back[1],back[0],brown)
    face(back[0],back[4],add(middle,offset),back[3],brown)
    for(let i=0;i<5;i++){
      const j=(i+1)%5
      face(front[j],front[i],back[i],back[j],i===2?rim:oxide)
    }
    rivet(3.903,z-zSide*.077,base-ySide*.075,.037,zinc,true)
    if(!portable) {
      rivet(3.903,z-zSide*.197,base-ySide*.057,.027,iron)
      rivet(3.903,z-zSide*.055,base-ySide*.201,.027,iron)
    }
  }
  const bays = [.635,3.664,6.695,9.394,12.474,15.945]
  for(let tier=0;tier<5;tier++){
    const low=bays[tier], high=bays[tier+1]-.33
    const centre=(low+high)*.5, height=high-low
    const near=tier<2
    if(!near && portable && tier>2) break
    const phase=cos(17.92*tier+sign), frost=sin(9.63*tier-sign)
    const grain=[.196+.04*phase,.018+.005*frost,.85+.037*frost,.063+.004*phase]
    // Layering leaves a narrow seam between the inset metal panels.
    panel(4.053,0,centre,.037,1.276,height,black,grain)
    for (const ends of sides) {
      const y=centre+ends*height*.25
      const finish=agedSteel.map((v,k)=>v*(.75+.16*ends*phase)+(.038-.016*k)*(1-frost))
      panel(4.028,0,y,.034,.986,height*.5-.041,finish,ends<0?grain:[.84,.064,.218,.019])
      // The crossed straps sit on separate planes. A shouldered pin
      // joins them at the centre, with a square seat behind the head.
      const span=near?height*.25-.106:height*.25-.057
      for (const diag of sides) {
        const depth=diag>0?3.981:3.935
        const a=p(depth,-.482,y-diag*span), b=p(depth,.482,y+diag*span)
        beam(a,b,.044,near?.134:.106,diag>0?oxide:vermilion,false,grain)
        if(near){
          const offset=delta(p(0,0,0),p(-.025,.036,0))
          beam(add(a,offset),add(b,offset),.012,.024,diag>0?redLead:rim,false)
        }
      }
      if(near) {
        for(const z of sides) for(const row of sides) gusset(z,row,y+row*span)
        panel(3.919,0,y,.061,.215,.215,oxide)
        pin(p(3.908,0,y),p(3.874,0,y),.094,slate,12)
        rivet(3.874,0,y,.053,nickel)
      } else {
        rivet(3.913,0,y,.061,slate,true)
      }
      const z=ends*.582
      panel(3.995,z,centre,.15,.152,height+.04,brown)
      panel(3.926,z,centre,.051,.172,height+.013,paint,grain)
      panel(3.91,z+.077*ends,centre,.043,.023,height,rim)
      const count=near?8:4
      for(let j=0;j<count;j++){
        const level=low+(j+.5)*height/count
        rivet(3.901,z,level,.032,j%3?iron:zinc,!portable)
      }
    }
    // The stiffener and adjacent splice flange support both webs.
    for(const y of [low+.049,centre,high-.049]) {
      panel(3.986,0,y,.146,1.066,.118,oxide)
      panel(3.913,0,y,.041,1.08,.068,near?redLead:vermilion)
      if (near) for(const z of [-.362,-.126,.126,.362]) rivet(3.892,z,y,.028,iron)
    }
  }
  for (const y of [.46,3.5,6.53,9.23]) {
    panel(3.967,0,y,.113,1.46,.232,slate)
    panel(3.919,0,y,.037,1.51,.055,zinc)
    for(const z of [-.62,-.387,.387,.62]) {
      panel(3.906,z,y,.056,.115,.194,iron)
      rivet(3.878,z,y,.033,nickel)
    }
  }
}

function cableHeight(s) {
  const distance = abs(s-584)
  return distance <= 58 ? 3.04 + 13.62*(distance/58)**2 : 16.66-(distance-58)*.588
}

export function bridgeDetail(batch, start, end, portable, anchor, sun, hangers=batch,strands=batch) {
  const owns = s => start<=s && s<end
  const axis = delta(anchor(526,0,0),anchor(527,0,0))
  axis[1] = 0
  const along = hypot(...axis)>0 ? unit(axis) : forward
  const steel = fabrication(batch,portable,along,sun)
  const {beam,tube,pin} = steel
  // Only the long rods share this material. A constant finish avoids
  // alternating bright and dark facets as the rods approach pixel width.
  const cable=portable?fabrication(strands,true,along,sun).tube:tube
  const rod = fabrication(hangers,portable,along,sun,true).tube
  const members = (s,u,h,t,v,y,w,d,color,cap=false) => beam(anchor(s,u,h),anchor(t,v,y),w,d,color,cap)
  const post = (s,u,h,y,w,d,color) => members(s,u,h,s,u,y,w,d,color,true)
  const lintel = (s,u,v,h,d,w,color) => members(s,u,h,s,v,h,d,w,color,true)

  function pylon(s) {
    // Work in one rigid frame so the two faces of the tower stay level
    // over the grade. The caissons go below the pool bed at both ends.
    const at = (u,h,z=0) => add(anchor(s,u,h),along,z)
    const column = (u,b,t,w,d,color,z=0) => beam(at(u,b,z),at(u,t,z),w,d,color)
    const plate = (u,h,z,w,height,depth,color) =>
      beam(at(u-w/2,h,z),at(u+w/2,h,z),depth,height,color)
    const bolt = (u,h,z,r=.046,color=nickel) => {
      const f = Math.sign(z)
      pin(at(u,h,z-f*.01),at(u,h,z+f*r*.72),r,color,6)
    }
    // A built-up box section, with a web recessed behind the two edge
    // flanges. Splice plates stand proud of both flanges on each face.
    for (const sign of sides) {
      const u = sign*4.64
      column(u,-54,-4.75,2.52,3.04,iron)
      column(u,-5.35,-4.55,2.82,3.35,zinc)
      column(u,-4.55,-4.18,2.23,2.65,black)
      column(u,-4.18,-.36,1.66,1.91,oxide)
      column(u,-.54,.35,1.81,2.08,slate)
      column(u,.35,16.04,1.034,1.10,paint)
      towerWeb(at,sign,portable,steel)
      for (const edge of sides) {
        column(u+edge*.512,.35,16.05,.14,1.36,vermilion)
        if (!portable) {
          column(u+edge*.403,.35,16,.077,1.195,oxide)
          column(u+edge*.591,.35,16,.049,.12,oxide)
        }
      }
      for (const h of [.46,3.5,6.53,9.23,12.31,15.78]) {
        column(u,h-.148,h+.148,1.294,1.477,h<1?iron:oxide)
        column(u,h-.055,h+.055,1.36,1.53,h<1?zinc:vermilion)
        for (const face of sides) {
          for (const x of [-.49,-.25,0,.25,.49]) bolt(u+x,h,face*.765,.042,iron)
          for (const x of [-.49,.49]) {
            plate(u+x,h,face*.69,.144,.75,.064,oxide)
            for (const k of sides) bolt(u+x,h+k*.266,face*.722,.041,zinc)
          }
        }
      }
      // Recessed enamel warning plates, held clear of the web by rails.
      for (const face of sides) {
        plate(u,1.973,face*.59,.73,2.395,.109,slate)
        for (let i=0;i<5;i++) {
          const h=1.145+i*.402
          beam(at(u-.319*sign,h-.137,face*.659),at(u+.319*sign,h+.137,face*.659),.041,.149,i%2?amber:gold)
        }
        for (const edge of sides) {
          for (const h of [.87,3.068]) bolt(u+.29*edge,h,face*.645,.037)
          if (!portable) for (let j=0;j<24;j++) {
            const h=3.98+.49*j
            if ([6.53,9.23,12.31,15.78].every(v=>abs(v-h)>.37)) bolt(u+edge*.509,h,face*.68,.032,oxide)
          }
        }
      }
      // Cable saddles and the access ladder up the outer side of each leg.
      column(u,16,16.28,1.51,1.86,slate)
      column(u-.18*sign,16.28,16.536,1.13,1.39,zinc)
      for (const x of [3.95,4.32,4.69]) column(sign*x,16.37,16.855,.072,1.21,iron)
      column(sign*5.09,16.19,16.598,.34,.46,iron)
      pin(at(sign*5.09,16.595),at(sign*5.09,16.935),.129,amber,12)
      if (!portable) {
        for (const face of sides) column(sign*5.435,.32,16.1,.063,.071,zinc,face*.237)
        for (let j=0;j<43;j++) {
          const h=.588+j*.362
          pin(at(sign*5.435,h,-.27),at(sign*5.435,h,.27),.027,wire)
          if (j%6===0) for (const face of sides) plate(sign*5.33,h,face*.237,.24,.093,.094,oxide)
        }
      }
    }
    // A curved lower chord supports the through truss over the race line.
    const arch = x => 8.688-3.63*(abs(x)/4.3)**3
    const bays = portable?12:24
    for (let j=0;j<bays;j++) {
      const u=8.6*(j/bays-.5), v=8.6*((j+1)/bays-.5)
      beam(at(u,arch(u)),at(v,arch(v)),.773,.41,paint,false)
      if (!portable) {
        for (const z of [-.403,.403]) beam(at(u,arch(u)-.126,z),at(v,arch(v)-.126,z),.098,.097,vermilion,false)
        if (j%2===0 && abs(u)>1.3) column(u,arch(u),8.985,.113,.481,oxide)
      }
    }
    for (const h of [9.18,14.905]) {
      plate(0,h,0,9.35,.86,.993,paint)
      for (const edge of sides) {
        plate(0,h+edge*.404,0,9.68,.125,1.137,oxide)
        if (!portable) {
          plate(0,h+edge*.418,0,9.81,.046,1.189,vermilion)
          for (let j=-6;j<=6;j++) {
            plate(j*.643,h,edge*.545,.092,.717,.098,vermilion)
            for (const v of sides) bolt(j*.643,h+v*.262,edge*.594,.041,oxide)
          }
        }
      }
    }
    for (const sign of sides) {
      // Crossing diagonals in offset planes, pinned together at the boss.
      const a = at(-4.37*sign,9.54,.174*sign), b = at(4.37*sign,14.54,.174*sign)
      beam(a,b,.302,.317,paint)
      if (!portable) {
        for (const z of sides) beam(add(a,up,z*.134),add(b,up,z*.134),.354,.066,vermilion)
        column(sign*2.39,9.51,14.53,.1,.132,oxide)
      }
      pin(at(0,12.04,.295*sign),at(0,12.04,.382*sign),.452,slate,12)
      bolt(0,12.04,.382*sign,.214,amber)
      for (const side of sides) {
        for (const h of [10.08,13.985]) {
          plate(4.021*side,h,.59*sign,.59,.79,.147,oxide)
          if (!portable) for (const edge of sides) for (const row of sides)
            bolt(4.021*side+edge*.17,h+row*.21,.667*sign,.053,zinc)
        }
      }
      // Cast header badge with raised, slanted Ridgeline race bars.
      plate(0,9.18,.626*sign,3.135,1.063,.149,zinc)
      plate(0,9.18,.708*sign,3.019,.946,.044,black)
      for (const x of [-.661,0,.661]) beam(at(x-.172,8.886,.765*sign),at(x+.172,9.474,.765*sign),.091,.348,amber)
      for (const x of [-1.352,1.352]) bolt(x,9.18,.73*sign,.062,enamel)
    }
    // Bracing and service beams below the deck are visible from the gorge.
    plate(0,-1.774,0,10.43,.673,1.045,oxide)
    plate(0,-5.21,0,10.71,.735,1.94,iron)
    for (let j=0;j<5;j++) {
      const y=-6.03-j*7.78
      plate(0,y,0,9.48,.446,1.56,slate)
      for (const sign of sides) beam(at(3.74*sign,y,.42*sign),at(-3.74*sign,y-7.78,.42*sign),.49,.54,iron)
    }
  }

  for (const s of [526,642]) if (owns(s)) pylon(s)
  for (const sign of sides) {
    // Each cable pair bears on the same three-cheek saddle. The backstays
    // finish in stepped shoes on the two banks, clear of the riding line.
    const x = 4.32*sign
    for (const s of [500,668]) if (owns(s)) {
      post(s,sign*4.71,-2.14,.886,1.75,2.57,iron)
      post(s,sign*4.71,.85,1.018,1.825,2.688,zinc)
      post(s,x,.973,1.431,1.076,1.585,oxide)
      for (const side of sides) post(s,x+side*.463,1.28,1.78,.121,1.42,paint)
      pin(anchor(s,x-.621,1.415),anchor(s,x+.621,1.415),.173,slate)
    }
    function strand(s,offset) {
      const u = x+offset
      if (s>=526 && s<=642) return anchor(s,u,cableHeight(s))
      const apex = s<526?526:642, foot = s<526?500:668
      const top = anchor(apex,u,cableHeight(apex))
      return add(top,delta(top,anchor(foot,u,1.422)),(s-apex)/(foot-apex))
    }
    for (const offset of [-.176,.176]) {
      const path=[]
      for (let s=max(start,500);s<=min(end,668);s+=portable?2:1) path.push(strand(s,offset))
      if (path.length>1) cable(path,.121,offset*sign<0?wire:iron,portable?6:14)
    }
    for (let s=528;s<=640;s+=4) if (owns(s)) {
      const h=cableHeight(s), at=(u,y)=>anchor(s,u,y)
      // One forged hanger per bay. Its top fork spreads the load to both
      // strands, and its foot straddles the floor beam's transverse pin.
      lintel(s,x-.356,x+.356,h,.393,.301,slate)
      lintel(s,x-.394,x+.394,h-.154,.451,.084,zinc)
      rod([at(x,1.15),at(x,h-.56)],.073,matteSteel,portable?6:10)
      pin(at(x,h-.648),at(x,h-.455),.106,iron,10)
      pin(at(x,.635),at(x,1.212),.105,zinc,10)
      pin(at(x,.244),at(x,.711),.09,iron,10)
      if (!portable) {
        for (const height of [.711,1.167,h-.596]) pin(at(x,height-.045),at(x,height+.045),.121,slate,8)
      }
      for (const edge of sides) {
        const u=x+edge*.188
        pin(at(x,h-.516),at(x+edge*.176,h-.142),.062,wire)
        pin(at(x,.335),at(u,-.055),.067,iron)
        pin(at(u,-.424),at(u,-.036),.081,iron)
        if (!portable) {
          const collar=[s-.205,s+.205].map(d=>strand(d,edge*.176))
          tube(collar,.157,wire,12,true)
          for (const z of sides) {
            const p=s+.148*z
            post(p,x+edge*.311,h-.232,h+.212,.066,.076,nickel)
          }
        }
      }
      post(s,x,-.595,-.086,.242,.355,paint)
      pin(at(x-.334,-.32),at(x+.334,-.32),.125,zinc,10)
    }
    // Continuous coping, inner and outer stringers, and triangulated
    // floor trusses. The upper handrail has real rounded tube sections.
    const rail = 3.736*sign, edge = 3.59*sign
    for (let s=520;s<648;s+=4) if (owns(s)) {
      const marker = s%8?enamel:amber
      const run = (u,y,w,h,color) => members(s,u,y,s+4,u,y,w,h,color)
      const line = (u,y,r,color) => cable([anchor(s,u,y),anchor(s+4,u,y)],r,color,portable?6:10)
      run(rail,-.281,.584,.47,oxide)
      run(rail,-.49,.667,.096,paint)
      run(rail,.064,.369,.216,slate)
      run(edge,.124,.143,.137,marker)
      run(rail,-1.415,.213,.246,iron)
      members(s,rail,-.471,s+2,rail,-1.415,.15,.157,paint)
      members(s+2,rail,-1.415,s+4,rail,-.471,.15,.157,paint)
      post(s,rail,-1.45,1.109,.145,.151,iron)
      post(s,rail,.182,.337,.254,.273,slate)
      post(s,rail,.832,1.005,.177,.177,marker)
      line(rail,1.139,.067,zinc)
      for (const y of [.44,.688]) line(rail,y,.028,wire)
      post(s+2,rail,.159,1.137,.073,.092,iron)
      pin(anchor(s-.146,rail,1.139),anchor(s+.146,rail,1.139),.086,slate,10)
      // Retroreflector in a steel bezel facing oncoming riders.
      lintel(s-.079,rail-.12,rail+.12,.907,.081,.176,black)
      lintel(s-.127,rail-.089,rail+.089,.907,.03,.111,gold)
      // The shoe sits on the curb. Its two cheeks and locknuts face
      // the rider, below the short enamel reflector on each stanchion.
      const inside=rail-sign*.085
      post(s,inside,.297,.492,.069,.151,slate)
      post(s,rail,.313,.35,.291,.312,wire)
      for (const y of [.394,.874]) {
        const depth=y<.5?.119:.087
        pin(anchor(s,rail-depth*sign,y),anchor(s,rail-(depth+.029)*sign,y),.042,zinc,6)
      }
      for(const z of sides) {
        const at=s+z*.108
        pin(anchor(at,inside,.336),anchor(at,inside,.381),.029,nickel,6)
      }
      // An angled return supports the coping where it meets the post.
      if(s>520) members(s-.29,rail,1.116,s,rail,.791,.076,.057,slate)
      members(s,rail,.791,s+.29,rail,1.116,.076,.057,slate)
      if (!portable) {
        line(rail,.914,.019,iron)
        run(rail,.18,.405,.043,zinc)
        run(rail,-.062,.693,.069,paint)
        run(rail,-1.564,.295,.069,oxide)
        post(s,rail,-.114,.227,.303,.379,iron)
        for (const y of [.44,.688,.914]) {
          pin(anchor(s-.12,rail,y),anchor(s+.12,rail,y),.048,zinc)
          pin(anchor(s,rail,y),anchor(s,rail-.091*sign,y),.045,nickel,6)
        }
        for (const j of sides) pin(anchor(s+j*.096,rail+sign*.113,.309),anchor(s+j*.096,rail+sign*.113,.368),.029,zinc,6)
        lintel(s,rail-.19,rail+.19,-1.369,.394,.337,oxide)
        const heel=rail+.198*sign
        for(const z of sides) pin(anchor(s+z*.108,heel,-1.369),anchor(s+z*.108,heel+.03*sign,-1.369),.049,zinc,6)
      }
      if(sign===1) {
        lintel(s,-4.54,4.54,-.342,.337,.319,iron)
        if (!portable) {
          lintel(s,-4.54,4.54,-.505,.493,.075,zinc)
          members(s,-3.69,-.544,s+4,3.69,-.544,.117,.127,oxide)
          members(s,3.69,-.695,s+4,-3.69,-.695,.117,.127,oxide)
          for (const u of [-2.4,-1.2,0,1.2,2.4]) run(u,-.136,.129,.181,iron)
        }
      }
    }
    if (owns(648)) post(648,rail,-.48,1.22,.225,.21,slate)
  }
}
