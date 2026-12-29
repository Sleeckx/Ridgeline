import {LENGTH} from './course.js'
// Fixed coordinates across the trail, up, and towards oncoming riders.
// Print sits on the face of each solid panel. Its edges tuck under the rim.
const zinc=[.45,.49,.51], iron=[.107,.127,.144], black=[.035,.037,.041]
const blaze=[1.09,.135,.015], pearl=[.94,.97,.91], lamp=[1.47,.37,.036]
export function courseHardware(parts,sign,ground,beam){
  const {r:road,side,u,type}=sign
  const {c,n}=road
  const [x,y,z]=ground(road,u)
  const point=(a,b,d=0)=>[x+c*a-n*d,y+b,z+n*a+c*d]
  const bar=(a,b,w,h,color,sides=4)=>beam(parts.iron,point(...a),point(...b),w,h,color,sides)
  const post=(x,low,high,w,d,color,offset=0)=>bar([x,low,offset],[x,high,offset],w,d,color)
  const cross=(a,b,y,z,w,h,color)=>bar([a,y,z],[b,y,z],w,h,color)
  function panel(batch,w,base,top,face,direction){
    const l=-direction*w,r=direction*w
    batch.quad(point(l,base,face),point(r,base,face),point(r,top,face),point(l,top,face),[1,1,1])
    cross(-w,w,(top+base)/2,face-.073,.139,top-base,black)
    for(const level of [base,top])cross(-w-.035,w+.035,level,face-.029,.12,.064,zinc)
    for(const i of [-w,w])post(i,base-.035,top+.035,.083,.125,zinc,face-.025)
  }
  if(type==='board'){
    bar([0,-.52,0],[0,1.48,0],.103,.122,iron)
    panel(parts.board,.6,.66,1.59,.188,side)
    for(const h of [.84,1.41])cross(-.52,.52,h,0,.129,.072,zinc)
    for(const j of [-.54,.54])for(const h of [.728,1.522])bar([j,h,.178],[j,h,.197],.033,.033,iron,8)
    return
  }
  if(type==='post'){
    // A continuous core behind the overlaps and a closed reflector cap.
    bar([0,-.37,0],[0,.884,0],.10,.10,pearl,10)
    bar([0,-.20,0],[0,.122,0],.137,.137,black,10)
    for(const [a,b,col] of [[.545,.796,blaze],[.823,.893,pearl],[.101,.132,zinc]])
      bar([0,a,0],[0,b,0],.116,.116,col,10)
    bar([0,.873,0],[0,.902,0],.081,.081,pearl)
    cross(-.035,.035,.681,.056,.024,.094,lamp)
    return
  }
  if(type!=='gate')return
  const half=road.w+.81
  for(const sign of [-1,1]){
    const pos=sign*half
    const base=ground(road,pos)[1]-y
    post(pos,base-.63,base+.24,.94,.85,black)
    post(pos,base-.21,2.13,.731,.671,blaze)
    for(const h of [base+.18,1.88,2.08])post(pos,h-.048,h+.048,.762,.70,iron)
    for(const delta of [-.21,.21]){
      post(pos+delta,1.91,5.25,.134,.55,iron)
      for(let j=0;j<4;j++){
        const h=2.06+j*.423
        bar([pos+delta,h,0],[pos-delta,h+.445,0],.096,.08,zinc)
      }
      post(pos+delta,base+.21,1.823,.049,.048,black,.338)
      for(const h of [base+.38,1.74,2.1,3.54])
        bar([pos+delta,h,.234],[pos+delta,h,h>2?.309:.375],.069,.069,zinc,8)
    }
    cross(pos-.291,pos+.291,2.299,.301,.104,.261,iron)
    for(let i=-1;i<=1;i++)cross(pos+i*.16-.045,pos+i*.16+.045,2.299,.353,.054,.149,lamp)
    bar([pos,2.84,-.169],[pos-.915*sign,3.737,-.169],.157,.195,zinc)
  }
  panel(parts[road.s===LENGTH?'finish':'gate'],half+.33,3.68,5.23,.338,1)
  for(const h of [3.73,5.185])cross(-half-.31,half+.31,h,-.204,.275,.157,iron)
  const count=2*Math.ceil(half/.72)
  for(let i=0;i<count;i++){
    const x=half*(2*i/count-1),end=half*(2*(i+1)/count-1)
    bar([x,i%2?3.73:5.185,-.172],[end,i%2?5.185:3.73,-.172],.077,.084,zinc)
  }
}
