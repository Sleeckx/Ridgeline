import {roadProfile} from './road-profile.js'

// Sample a survey without loading the scene or depending on which track
// the player selected. Keep the resolution in sync with its road ribbon.
export function surveyDrainage(survey,source,{step=.5,columns=29}={}){
  return drainage({length:survey.length,step,columns,
    line(s){
      const {a,k,bank}=roadProfile(survey.turns,s)
      return {s,a,k,bank,h:survey.elevation(s),w:survey.width(s,k)}
    },
    height:(r,t)=>survey.road(r,t*r.w),water:source})
}

// Heights, recent water input (rain, spray or runoff after infiltration) and
// standing depth in metres. Columns span a normalized trail half-width -1..1.
// A track with no water source is dry, regardless of how rough its road is.
export function drainage({length,line,height,water,step=.5,columns=29}){
  const rows=Math.ceil(length/step)+1,n=rows*columns
  const depth=new Float32Array(n),data=new Uint8Array(4*n)
  const field={step,rows,columns,depth,data,sample}
  if(!water)return field
  const floor=new Float64Array(n),spill=new Float64Array(n).fill(Infinity)
  const rain=new Float32Array(n),width=new Float32Array(rows)
  const heap=new Int32Array(n)
  let count=0
  function push(i,h){
    spill[i]=h
    let j=count++
    while(j){
      const parent=(j-1)>>1
      if(spill[heap[parent]]<=h)break
      heap[j]=heap[parent];j=parent
    }
    heap[j]=i
  }
  function pop(){
    const first=heap[0],last=heap[--count]
    let j=0
    while(2*j+1<count){
      let child=2*j+1
      if(child+1<count&&spill[heap[child+1]]<spill[heap[child]])child++
      if(spill[last]<=spill[heap[child]])break
      heap[j]=heap[child];j=child
    }
    heap[j]=last
    return first
  }
  for(let j=0;j<rows;j++){
    const r=line(j*step)
    width[j]=r.w??1
    for(let k=0;k<columns;k++){
      const i=j*columns+k,t=2*k/(columns-1)-1
      floor[i]=height(r,t)
      rain[i]=Math.max(0,water(r,t)??0)
      if(!k||k===columns-1||!j||j===rows-1)push(i,floor[i])
    }
  }
  // Priority flood from the open verges and both ends. Follow the actual
  // edges of the triangles used by the road ribbon, including its diagonal.
  const neighbors=[-1,1,-columns,columns,-columns-1,columns+1]
  while(count){
    const i=pop()
    for(const delta of neighbors){
      const q=i+delta
      if(spill[q]===Infinity)push(q,Math.max(floor[q],spill[i]))
    }
  }
  // Every connected depression fills up to its lowest outlet or until
  // its local supply runs out. Excess spills away. No minimum pool count.
  const basin=heap
  for(let i=0;i<n;i++){
    if(spill[i]<=floor[i])continue
    let size=1,low=floor[i],high=spill[i],volume=0
    basin[0]=i;spill[i]=floor[i]
    for(let j=0;j<size;j++){
      const p=basin[j]
      low=Math.min(low,floor[p])
      volume+=rain[p]*width[Math.floor(p/columns)]
      for(const delta of neighbors){
        const q=p+delta
        if(spill[q]>floor[q]){
          basin[size++]=q;spill[q]=floor[q]
        }
      }
    }
    if(!volume)continue
    for(let pass=0;pass<16;pass++){
      const level=(low+high)*.5
      let needed=0
      for(let j=0;j<size;j++){
        const p=basin[j]
        needed+=Math.max(0,level-floor[p])*width[Math.floor(p/columns)]
      }
      if(needed<=volume)low=level
      else high=level
    }
    for(let j=0;j<size;j++){
      const p=basin[j],t=Math.abs(2*(p%columns)/(columns-1)-1)
      depth[p]=Math.max(0,low-floor[p])
      // A film thinner than a millimetre only darkens the soil. Let the
      // margins soak into the verge before the separate terrain blend.
      const fill=Math.min(1,Math.max(0,(depth[p]-.001)/.011))
      const rim=Math.min(1,Math.max(0,(.92-t)/.18))
      data[4*p]=Math.round(255*fill*fill*(3-2*fill)*rim*rim*(3-2*rim))
    }
  }
  return field

  // Bilinear sampling of the same normalized bytes used by the GPU.
  function sample(s,t){
    if(s<=0||s>=length||Math.abs(t)>=1)return 0
    const x=(t+1)*.5*(columns-1),y=s/step
    const i=4*(Math.floor(y)*columns+Math.floor(x)),j=i+4*columns
    const a=data[i]+(data[i+4]-data[i])*(x%1)
    const b=data[j]+(data[j+4]-data[j])*(x%1)
    return (a+(b-a)*(y%1))/255
  }
}
