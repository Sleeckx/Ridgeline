import {verge,mix,smooth,LENGTH} from './course.js'
import {basinHeight,lakeSide,FALLS,cascades,shelfHeight} from './basin.js'
const {abs,min,max,sin,cos,tanh,sign}=Math
export function shoulder(r,u,beyond=0){
  const d=abs(u),side=sign(u)
  // Limit longitudinal displacement of offset rows, avoiding folds on bends.
  const along=side*(min(10,d)+4*tanh(max(0,d-10)*.25))*(1-smooth(27,128,d))
  const x=r.x+u+(r.c-1)*along,z=r.z+r.n*along-beyond
  let h=verge(r,side*min(d,34))
  if(d>8){
    const c=sin(.47*x+.31*z)+.61*sin(.77*z-.33*x)+.29*sin(1.43*x+1.86*z)
    const v=sin(.18*x-.19*z)+.94*sin(.085*z+.216*x)
    const crags=(.75-abs(c))*.83+(.76-abs(v))*1.28+sin(.39*x+.28*z)*.41
    const rolling=sin(x*.057+z*.037)*3.2+sin(x*.028-z*.065)*9.1+cos(z*.0081-x*.017)*13
    const valley=r.h+(side===1?1:-1)*d*.55+rolling
    const amount=smooth(side>0?8:23,side>0?23:46,d)
    h=mix(h,valley,smooth(side>0?12:24,side>0?41:62,d))+amount*(crags+sin(x*1.25-z*.93)*.56)*(1-smooth(38,76,d))
    if(r.s>LENGTH+38){
      const ledge=r.h-(d-9)*(.28+.62*smooth(0,31,d-9))+(crags*.52+rolling*.25)*smooth(10,32,d)
      h=mix(h,ledge,smooth(LENGTH+38,LENGTH+106,r.s)*smooth(9,24,d))
    }
    h-=max(0,d-59)*(.45+.96*smooth(95,315,d))+(side===1?1.12:.45)*max(0,d-97)
    h-=smooth(322,550,d)*820
  }
  if(lakeSide(r.s,u)){
    h=basinHeight(r.s,d,x,z,h)
    if(r.s>1310&&r.s<1495)h=shelfHeight(cascades[1],d,x,z,h)
  }
  if(u>5.5&&r.s>1190&&r.s<1440)h=shelfHeight(cascades[0],d,x,z,h)
  // The cut in the right bank catches the cascade and guides it down to
  // the existing banked turn. No terrain correction reaches a riding line.
  if(u>r.w+.18&&abs(r.s-FALLS)<14){
    const weight=smooth(r.w+.18,r.w+1.6,u)*(1-smooth(10.3,15,u))*(1-smooth(3.1,10,abs(r.s-FALLS)))
    const channel=r.h+r.bank*r.w+.095*(u-r.w)+.048*sin(z*.49+x*.86)
    h=mix(h,channel,weight)
  }
  h-=smooth(23,340,abs(beyond))*1310
  return [x,h,z]
}
