import {line,mix,smooth,random,LENGTH,SPAN,GALLERY} from './course.js'
import {SUN} from './alps.js'
import {shoulder} from './shoulders.js'

const {sin,cos,abs,min,max}=Math
// The same patch of gold controls both crown colour and autumn needle fall.
// The rest of the conifers retain their needles through the winter.
export function larchGold(s,x,z){
  if(s<=1760||s>=2365)return 0
  return smooth(1760,1860,s)*(1-smooth(2290,2365,s))
    *smooth(-.66,.47,sin(z*.071+x*.126)+.52*cos(x*.17-z*.034)+.26*sin(x*89.1))
}

// Index the surviving roadside crowns once, after clearings and riverbank
// transplants. Each four-metre air cell can draw from at most one tree.
export function needleSources(sections){
  const cells=new Map()
  for(const {instances} of sections)for(const row of instances){
    if(!row.tree||row.distant||row.tall<3)continue
    const s=row.station
    if(s<0||s>=LENGTH||s>SPAN[0]-6&&s<SPAN[1]+6||s>GALLERY[0]-6&&s<GALLERY[1]+6)continue
    const m=row.matrix.elements,x=m[12],z=m[14],r=line(s)
    const u=(x-r.x)*r.c+(z-r.z)*r.n
    // Shed from a low bough facing the trail, never from a distant hillside.
    const reach=min(row.spread*.46,abs(u)-r.w+.85)
    const lateral=u-Math.sign(u)*reach
    if(reach<=0||abs(lateral)>r.w+2.7)continue
    const id=Math.floor(s/4),prior=cells.get(id)
    if(prior&&abs(prior.u)<=abs(lateral))continue
    const y=m[13]+row.tall*(row.variant===3?.56:.35)
    if(y<r.h+.9||y>r.h+12)continue
    cells.set(id,{s,u:lateral,x:r.x+r.c*lateral,y,z:r.z+r.n*lateral,gold:larchGold(s,x,z)})
  }
  return cells
}

// Cross-slope bands of younger trees let the low sun reach the forest
// floor. Project these gaps towards the sun in world space so the lighting
// and the crowns we actually see agree, even around a switchback.
const openings=[
  [201,6],[237,4],[264,4],[295,5],[336,6],[351,3],[383,5],[416,5],
  [448,4],[479,4],[504,5],[536,4],[568,5],[595,5],[633,5],
  [735,5],[765,6],[811,3],[843,4],[862,4],[894,5],[928,6],[952,3],
  [980,4],[1021,4],[1059,6],[1071,3],[1109,5],[1148,3],[1174,4],
  [1210,6],[1256,5],[1295,6],[1317,5],[1357,5],[1397,4],[1432,4],[1476,6],
  [1515,4],[1545,3],[1571,5],[1612,5],[1644,3],[1673,6],[1719,4],
  [1754,3],[1781,4],[1828,6],[1855,4],[1893,5],[1929,3],[1950,5],
  [1997,6],[2020,3],[2061,4],[2095,6],[2144,4],[2171,5],[2212,5],
  [2249,3],[2269,4],[2301,5],[2318,3]
].map(([s,radius])=>({q:line(s),radius}))
function breaksInCanopy(trees){
  const c=Math.hypot(SUN[0],SUN[2]),sx=SUN[0]/c,sz=SUN[2]/c
  for(const tree of trees){
    if(tree.u>0||tree.r.f<.1)continue
    const [x,y,z]=shoulder(tree.r,tree.u)
    for(const {q,radius} of openings){
      if(abs(q.s-tree.r.s)>53)continue
      const dx=x-q.x,dz=z-q.z,run=dx*sx+dz*sz
      if(run<=0||run>61)continue
      const cross=abs(dx*sz-dz*sx)
      const spread=radius+.11*tree.w
      if(cross>spread+3)continue
      const lightLine=q.h+run*SUN[1]/c-y
      const growth=max(1.5+.47*sin(x+z),lightLine-.87+.71*cos(x*.67-.84*z))
      const fraction=mix(min(growth/tree.h,1),1,smooth(spread-1,spread+3,cross))
      tree.h*=fraction
      tree.w*=fraction**.93
      if(fraction<.6)tree.species=2
    }
  }
}
// Recruitment comes in groups, leaving narrow glades between stands. The
// extra seed stream never changes markers, stones, drainage or ride geometry.
export function understory(start,slab,trees){
  const distant=[]
  if(start>=LENGTH||start<0)return distant
  const rand=random(0xd414355+start*983)
  const span=(a,b)=>a+(b-a)*rand()
  const plant=(r,u,height,near)=>{
    const shape=rand()
    const species=shape<.36?0:shape<.56?1:shape<.89?2:3
    const light=span(.69,1.29)*(1-r.f*.19)*(near?1:.74)
    const w=height*[.361,.298,.42,.24][species]*span(.79,1.24)
    const item={r,u,w,h:height,species,yaw:span(-3.14,3.14),light,distant:!near}
    if(near)trees.push(item)
    else distant.push(item)
  }
  const mainForest=line(start+slab*.5).f
  const events=18+Math.round(11*mainForest)
  for(let i=0;i<events;i++){
    const s=start+rand()*slab,side=rand()<.37+.14*mainForest?-1:1
    const u=span(5.1,29.3),length=span(3,9)
    const count=Math.floor(span(4,9))
    const family=span(.72,1.15)
    for(let n=0;n<count;n++){
      const station=s+span(-length,length)
      if(station<start||station>=start+slab||station>2374)continue
      const r=line(station)
      const x=u+span(-5.41,5.41)
      if(x<r.w+1.8||x>31.5)continue
      if(side<0&&station<42&&x<15)continue
      if(station<18&&x<11)continue
      const d=side*x
      const sapling=rand()<.32
      const height=(sapling?span(2.07,5.9):span(6.7,14.4)+r.f*span(5.4,11.3))*family
      const clearance=sapling?1.18:2.41
      if(trees.some(t=>abs(t.r.s-station)<clearance&&abs(t.u-d)<clearance))continue
      const sheltered=.5+.5*cos(r.s*.044+x*.19)
      if(side<0&&r.f<.3&&rand()>.42+sheltered*.42)continue
      plant(r,d,height,true)
    }
  }
  // Old growth climbs the opposing slopes. Vary density by contour, keep the
  // exposed rock shoulders and sightlines past the timing beam clear.
  for(let i=0;i<27;i++){
    const s=start+rand()*slab
    const side=rand()<.46?-1:1
    const shore=33+rand()**1.19*111
    const size=span(.77,1.22)
    const n=Math.floor(span(4,13))
    for(let j=0;j<n;j++){
      const at=s+span(-12,12),d=shore+span(-9,9)
      if(at<start||at>=start+slab||at>2363||d<33)continue
      const r=line(at)
      const clusters=sin(.047*at+side*.093*d)+.71*cos(.072*at-side*.24*d)
      if(clusters<-1.02&&r.f<.51)continue
      const rockLine=smooth(63,132,d)*.38
      const h=size*(span(6.3,18.3)+r.f*4.83)*(1-rockLine)
      plant(r,side*d,h,false)
    }
  }
  breaksInCanopy(trees)
  return distant
}
