import {windX,windZ} from './wind.js'

// Fabric artwork fills the entire UV island. The tapered crown, rippled
// edge and swept hem are geometry so that the sun sees the same silhouette.
export function racePrint(ctx,w,h){
  ctx.scale(w/512,h/2048)
  const ink='#111b26', ivory='#fff4d8'
  function polygon(fill,...points){
    ctx.fillStyle=fill
    ctx.beginPath()
    for(let i=0;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
    ctx.closePath()
    ctx.fill()
  }
  const fire=ctx.createLinearGradient(0,0,180,2048)
  fire.addColorStop(0,'#ff9126')
  fire.addColorStop(.38,'#ff5911')
  fire.addColorStop(1,'#da3104')
  ctx.fillStyle=fire
  ctx.fillRect(0,0,512,2048)
  polygon(ink,0,0,512,0,512,282,0,464)
  polygon(ivory,0,474,512,292,512,315,0,497)
  ctx.save()
  ctx.translate(48,170)
  ctx.transform(1,-.35,0,1,0,0)
  for(let i=0;i<3;i++)polygon(i===2?ivory:'#ff6415',i*116,211,95+i*116,50,175+i*116,50,80+i*116,211)
  ctx.restore()
  // Vertical wordmark is legible from the rider's side on either bank.
  ctx.save()
  ctx.translate(368,966)
  ctx.rotate(-Math.PI/2)
  ctx.textAlign='center'
  ctx.font='italic 800 295px Charge, sans-serif'
  ctx.fillStyle=ink
  ctx.fillText('RIDGELINE',-5,0,1060)
  ctx.restore()
  polygon(ink,0,1674,512,1486,512,2048,0,2048)
  polygon(ivory,0,1627,512,1438,512,1466,0,1655)
  ctx.fillStyle=ivory
  ctx.font='italic 800 260px Charge, sans-serif'
  ctx.textAlign='center'
  ctx.fillText('MX',255,1872,360)
  for(let j=0;j<2;j++)for(let i=0;i<10;i++)if((i+j)%2===0)ctx.fillRect(51.2*i,1946+j*51,51.2,51)
  for(const x of [9,502]){
    ctx.fillStyle='rgba(12,21,30,.4)'
    ctx.fillRect(x-9,0,18,2048)
    ctx.fillStyle='rgba(255,244,218,.56)'
    for(let y=10;y<2048;y+=24)ctx.fillRect(x,y,3,12)
  }
}

// Set the upwind mast farther back to leave room for the free edge.
// At the river the real bank drops below the extrapolated road shoulder.
// Extend the foundation into it without burying the fabric in the slope.
export function placeFlag(batches,row,offset,height,pole,position,ground){
  const u=offset<0?offset-.58:offset
  const base=position(row,u)
  const sink=Math.min(0,ground(row,u)[1]-base[1])
  pole(batches.post,row,u,.031,sink-.39,height+.04,[.028,.034,.046])
  pole(batches.post,row,u,.045,sink-.18,sink+.34,[.13,.16,.17])
  for(const v of [sink+.34,height*.19+.15,height-.13,height]){
    pole(batches.post,row,u,.043,v,v+.045,[.61,.62,.56])
  }
  raceFlag(batches.flag,base,height)
}

export function raceFlag(batch,base,height){
  const [x,y,z]=base, cols=16, rows=20
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows
    const width=.95*u*(.98-.04*v)
    const top=height-.045-.16*u**5
    const hem=height*.19+.15+.22*u
    const roll=(.058*Math.sin(u*8.6+1.4*v)+.023*Math.sin(u*17.9-3*v))*u
    const sag=height*.032*u*(.66+.34*Math.sin(5.2*u+v))
    const p=[x+width*windX-roll*windZ,y+hem+(top-hem)*v-sag,z+width*windZ+roll*windX]
    const lit=.83+.21*v+.07*Math.sin(u*8.6+1.4*v)
    const k=batch.point(p,u,v,[lit,lit*.98,lit*.95])
    batch.bend[k]=u
    if(i&&j){
      const a=k-cols-2
      batch.idx.push(a,a+1,k,a,k,k-1)
    }
  }
}
