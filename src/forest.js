import {line,mix,smooth,random,LENGTH} from './course.js'

const {sin,cos,abs,min,max}=Math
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
  return distant
}
