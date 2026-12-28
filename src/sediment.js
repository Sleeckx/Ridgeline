import {clamp,mix,smooth,random} from './course.js'

// Soil structure is fixed to the course in metres. Rotate the footprints of
// successive scales so the drain lines cannot lock into a diamond pattern.
const {abs,floor,imul,max,min}=Math
function grain(x,y){
  let k=imul(x,73856093)^imul(y,19349663)^182078629
  k=imul(k^(k>>>16),0x7feb352d)
  k=imul(k^(k>>>15),0x846ca68b)
  return ((k^(k>>>16))|0)/2147483648
}
export function silt(x,y){
  const i=floor(x),j=floor(y)
  let u=x-i,v=y-j
  u=u*u*(3-2*u);v=v*v*(3-2*v)
  return mix(mix(grain(i,j),grain(i+1,j),u),mix(grain(i,j+1),grain(i+1,j+1),u),v)
}

// Each low point owns a seed. Moving a bend or changing a neighbour cannot
// reshuffle puddles elsewhere. Only the downhill shoulder can overflow far
// outside the rut. Each dimension below is a physical distance.
export function basinShape(s,side,half,strength,row){
  const next=random(imul(Math.round(s*100),904339)^0xf131940)
  const q=next(),bank=clamp(-side*row.bank*5,-.4,.4)
  const long=q<.27,wide=q>.73
  const length=half*(long?.56+next()*.14:wide?.32+next()*.16:.38+next()*.21)
  const width=long?.105+next()*.11:wide?.35+next()*.28:.19+next()*.18
  const bias=(next()-.5)*width*.9+.065*bank
  const skew=(next()-.5)*min(.55,width*1.6)
  const pinch=.19+next()*.56,taper=(next()-.5)*.81
  const hollows=[]
  const count=next()<.19?0:1+floor(next()*3)
  const dir=next()<.5?1:-1
  for(let n=0;n<count;n++){
    const along=(n===0?dir:-dir)*(.42+next()*1.04)
    const across=(next()<.5?-1:1)*(.46+next()*1.06)
    const size=.21+next()*.41
    hollows.push({along,across,length:size*(.7+next()*.68),width:.22+next()*.56})
  }
  return {s,side,half,strength,length,width,bias,skew,pinch,taper,hollows,span:row.w}
}

// A slightly depressed outline is retained around any island of exposed
// gravel. The same value drives the wheel response and the baked road map.
export function basinWater(basin,x,s,grain){
  const {length,width,bias,skew,pinch,taper,hollows,span}=basin
  const d=s-basin.s,y=d/length
  if(abs(d)>1.94||abs(y)>2.38)return 0
  const a=(x-.44)*span-bias
  if(abs(a)>width*2.7+.26)return 0
  const curl=silt(s*1.71+a*.83,a*2.7-s*.45)
  const silty=silt(a*6.6+d*3.1,s*5.2-a*2.3)
  const u=(a-skew*y*.63)/width+curl*.28
  const v=y+.16*silt(a*3.7-s*.64,s*1.43+a*.97)
  const w=max(.34,1+taper*v+pinch*.41*curl)
  let h=u*u/(w*w)+v*v
  for(const pocket of hollows){
    const du=(u-pocket.across)/pocket.width,dv=(v-pocket.along)/pocket.length
    const b=du*du+dv*dv
    const neck=max(0,.39-abs(h-b))
    h=min(h,b)-neck*neck*.62
  }
  const rim=h+.24*silty+.19*curl+.11*silt(s*9.4+a*12,s*7-a*14)+.46*(grain-.5)
  return (1-smooth(.61,1.31,rim))*(1-smooth(1.63,1.94,abs(d)))
}
