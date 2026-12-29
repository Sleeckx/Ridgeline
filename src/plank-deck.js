import {random} from './course.js'

// Joint layout is measured per 8 m span so adjacent 80 m streamed sections
// meet exactly. The top follows the surveyed crown, including the 3.9 cm
// drop to the curbs. Keep the seams small enough to ride across.
export function plankDeck(deck,hardware,start,stop,portable,ground){
  const tau=Math.PI*2
  function carriageBolt(s,u,level,rand){
    const phi=rand()*tau,finish=.5+.4*rand()
    const base=ground(s,u),color=[.188*finish,.183*finish,.172*finish]
    function ring(radius,rise,tint){
      const offset=hardware.xyz.length/3
      for(let j=0;j<8;j++){
        const a=phi+tau*j/8,x=Math.cos(a),z=Math.sin(a)
        hardware.point([base[0]+radius*x,base[1]+level+rise,base[2]-radius*z],.5+.45*x,.5+.45*z,color.map(c=>c*tint))
      }
      return offset
    }
    const washer=ring(.033,.001,.52)
    let prev=washer
    for(const [width,height,k] of [[.027,.004,1.22],[.019,.005,.63],[.016,.009,1.52]]){
      const next=ring(width,height,k)
      for(let i=0;i<8;i++){
        const j=(i+1)%8
        hardware.idx.push(prev+i,prev+j,next+j,prev+i,next+j,next+i)
      }
      prev=next
    }
    for(let i=1;i<7;i++)hardware.idx.push(prev,prev+i,prev+i+1)
  }
  // A continuous sill below the planks closes hairline views through to
  // the river at grazing angles. Keep its curved profile below the boards.
  const sill=[.36,.30,.24]
  function bed(d,u){
    const p=ground(d,u)
    p[1]-=.034
    return p
  }
  for(let d=start;d<stop;d+=2){
    for(let i=0;i<4;i++){
      const left=-3.85+1.925*i,right=left+1.925
      deck.quad(bed(d,left),bed(d,right),bed(d+2,right),bed(d+2,left),sill,[.01,.01,.49,.06])
    }
  }
  for(let bay=start;bay<stop;bay+=8){
    const rand=random(0xdab53+bay*71),count=24+Math.floor(rand()*5)
    let s=bay
    for(let row=0;row<count;row++){
      const end=row===count-1?bay+8:bay+(row+1)*8/count+(rand()-.5)*.045
      const seam=[0,-.55,0,.55,0,0][Math.floor(rand()*6)]
      for(let side of [-1,1]){
        const left=side<0?-3.85:seam+.002,right=side<0?seam-.002:3.85
        const rise=.007+rand()*.007,tilt=(rand()-.5)*.005
        const id=Math.floor(rand()*32),flip=rand()<.5,reverse=rand()<.5
        const oak=.80+rand()*.31, faded=rand()*.18,turn=rand()*.08
        const hue=[oak*(1.025-faded*.56),oak*(.962+turn),oak*(.86+faded)]
        const front=s+.0015,back=end-.0015
        const sample=(u,d)=>ground(d,u)
        const height=(d,u)=>rise+tilt*((d-front)/(back-front)-.5)+.0015*Math.sin(2*u+row)
        function vertex(u,d,h,k){
          const p=sample(u,d)
          p[1]+=height(d,u)+h
          const a=(u-left)/(right-left),b=(d-front)/(back-front)
          const x=((id&1)*2048+7+(flip?1-a:a)*2034)/4096
          const y=1-((id>>1)*128+3+(reverse?b:1-b)*122)/2048
          const rut=(Math.abs(u)-1.34+.055*Math.sin(d*.5))/.30
          const wear=1-.18*Math.exp(-rut*rut)-.12*Math.pow(Math.abs(u)/3.85,6)
          return deck.point(p,x,y,hue.map(c=>c*k*wear))
        }
        // Independent, planed bevels. The side faces dip beneath the top
        // of the deck, revealing a fine dark line between timbers.
        const bevel=.009+rand()*.005
        const edges=portable?[[front,-.011,.62],[front+bevel,0,1],[back-bevel,0,1],[back,-.011,.62]]:
          [[front,-.127,.37],[front,-.012,.73],[front+bevel,0,1],[back-bevel,0,1],[back,-.012,.73],[back,-.127,.37]]
        const n=portable?5:12
        for(let i=0;i<=n;i++){
          const u=left+(right-left)*i/n
          for(let j=0;j<edges.length;j++){
            const [d,h,k]=edges[j],v=vertex(u,d,h,k)
            if(i&&j)deck.idx.push(v-edges.length-1,v-1,v,v-edges.length-1,v,v-edges.length)
          }
        }
        if(!portable){
          for(let u of [left+.139,right-.139]){
            const d=(front+back)*.5+(rand()-.5)*.036
            carriageBolt(d,u,height(d,u),rand)
          }
          for(const u of [left,right]){
            const d=vertex(u,front,-.13,.53)
            vertex(u,back,-.13,.53);vertex(u,back,-.008,.77);vertex(u,front,-.008,.77)
            if(u===left)deck.idx.push(d,d+1,d+2,d,d+2,d+3)
            else deck.idx.push(d,d+2,d+1,d,d+3,d+2)
          }
        }else for(let j=0;j<6;j++)rand()
      }
      s=end
    }
  }
}
