import {line} from './course.js'
import {shoulder} from './shoulders.js'
const {abs,min,max,ceil,floor}=Math

// A conservative terrain horizon for each interval of depth. Only reject a
// crown if its entire projected box fits below an intervening ridge. Leave a
// margin for wind, parallax, gaps in interpolation, and the dense front rows.
const COLS=48,STEP=12,LAYERS=32
const cuts=[-78,-55,-43,-35,-28,-23,-17,-12,-8,-5,-3,0,3,5,8,12,17,23,28,35,43,55,78]
const rows=new Map()
function strip(s){
  if(rows.has(s))return rows.get(s)
  const r=line(s)
  const strip=cuts.map(u=>{
    const v=shoulder(r,u),d=abs(u)
    // Keep the test surface inside both the dense trail and apron.
    v[1]-=d<=8?.58:d<=17?1.54:d<=43?5:9
    return v
  })
  rows.set(s,strip)
  return strip
}
export function ridgeVisibility(){
  const profile=new Float32Array(COLS*LAYERS)
  let vp,scaleX,scaleY,frontXY,frontZ
  let enabled=false
  function update(camera,projection,station,extent){
    enabled=!camera.userData.belowTrail
    if(!enabled)return
    vp=projection.elements
    scaleX=abs(vp[0])+abs(vp[8])
    scaleY=abs(vp[1])+abs(vp[9])
    frontXY=abs(vp[3])+abs(vp[11]);frontZ=abs(vp[7])
    profile.fill(-2)
    const start=max(-32,4*floor((station-12)/4)),end=min(2555,station+extent)
    for(let s=start;s<end;s+=4){
      const samples=strip(s)
      let lastX=0,lastY=0,lastD=-1
      for(let j=0;j<samples.length;j++){
        const pos=samples[j],x=pos[0],y=pos[1],z=pos[2]
        const d=x*vp[3]+y*vp[7]+z*vp[11]+vp[15]
        if(d<=2.6){lastD=-1;continue}
        const sx=(1+(x*vp[0]+y*vp[4]+z*vp[8]+vp[12])/d)*COLS*.5
        const sy=(x*vp[1]+y*vp[5]+z*vp[9]+vp[13])/d
        if(lastD>0){
          const left=max(0,ceil(min(sx,lastX))),right=min(COLS,floor(max(sx,lastX)))
          const far=max(d,lastD)
          if(right>left&&far<STEP*(LAYERS-2)){
            const at=COLS*ceil((far+2)/STEP)
            const limit=min(sy,lastY)-.013
            for(let col=left;col<right;col++)profile[at+col]=max(profile[at+col],limit)
          }
        }
        lastD=d;lastX=sx;lastY=sy
      }
    }
    for(let j=COLS;j<profile.length;j++)profile[j]=max(profile[j],profile[j-COLS])
  }
  function hidden(item){
    if(!enabled)return false
    const a=item.matrix.elements,x=a[12],z=a[14]
    const w=item.spread,y=a[13]+item.tall
    const d=x*vp[3]+y*vp[7]+z*vp[11]+vp[15]
    const range=w*frontXY+item.tall*frontZ,near=d-range
    if(near<31)return false
    const projectedY=x*vp[1]+y*vp[5]+z*vp[9]+vp[13]+w*scaleY
    const top=projectedY/(projectedY>0?near:d+range)+.009
    const sx=(x*vp[0]+y*vp[4]+z*vp[8]+vp[12])/d
    const width=(w*scaleX+abs(vp[4])*item.tall+abs(sx)*range)/near
    const left=max(0,floor((1+sx-width)*COLS*.5))
    const right=min(COLS,ceil((1+sx+width)*COLS*.5))
    const layer=min(LAYERS-1,floor(near/STEP))*COLS
    for(let col=left;col<right;col++)if(profile[layer+col]<top)return false
    return true
  }
  return {update,hidden}
}
