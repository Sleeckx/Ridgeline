// Bake the surface current offline. No pressure iterations or collision
// queries are performed on the phone. World units are metres and seconds.
import {createCanvas} from '@napi-rs/canvas'
import {writeFileSync as write,readdirSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {clamp,smooth,mix,RIVER} from '../src/course.js'
import {streamY,rapids,larches,millrace,terraces} from '../src/wildwater.js'
import {channel} from '../src/current.js'
import {buildSection} from '../src/track.js'
import {granite} from '../src/granite.js'
import {skirt} from '../src/massif.js'
import {flowSurface,curtain} from '../src/tarn.js'
import {survey,shoreDistances} from './survey.mjs'
import {wavelets} from './wavelets.mjs'
import {SUN} from '../src/alps.js'

const {abs,min,max,floor,round,sqrt,hypot}=Math
const {west,north,width,length,ppm,speed,tile}=channel
const W=width*ppm,H=length*ppm,N=W*H
const field=(v=0)=>new Float32Array(N).fill(v)
const {level,bed,station,blockers,raster}=survey(channel)
const banks=field(),depth=field(),vegetation=field()
const shapes=[0,1,2,3].map(i=>granite(i,0).rock)

for(let s=RIVER[0]-8;s<RIVER[1]+8;s+=80){
  raster(flowSurface({},false,s,min(s+80,RIVER[1]+8),false).geometry,'surface')
}
for(const mesh of skirt({},false))if(mesh.userData.range.end>1760)raster(mesh.geometry,'bed')
for(let s=1760;s<=2320;s+=80){
  const {geometry,instances}=buildSection(s,false)
  raster(geometry.road,'bed')
  if(geometry.arch)raster(geometry.arch,'arch')
  for(const record of instances){
    if(record.tree||record.radius<.14)continue
    const h=streamY(record.station)
    if(abs(record.matrix.elements[13]-h)>record.radius+1)continue
    raster(shapes[record.variant],'stone',record.matrix)
  }
}
const cells=[],reach=field(),slope=field(),mass=field(),potential=field(),drive=field()
for(let k=W;k<N-W;k++){
  if(!station[k])continue
  const d=level[k]-bed[k]
  depth[k]=clamp(d,0,4)
  if(d<=.032)continue
  const s=station[k],fast=rapids(s),flat=larches(s)
  cells.push(k)
  mass[k]=.13+.87*sqrt(min(1,d/2.5))
  reach[k]=fast;vegetation[k]=flat
  slope[k]=smooth(.031,.305,(streamY(s-2)-streamY(s+2))*.25)
  drive[k]=potential[k]=(s-RIVER[0])*ppm
}
// A depth-weighted, damped potential solve. Closed faces pass zero flux.
// Relaxation toward the surveyed downhill head feeds successive reaches
// independently, even if a gravel bar splits off an isolated side pool.
const right=field(),down=field(),inverse=field()
const flux=(a,b)=>a*b?2*a*b/(a+b):0
const damping=.00135
for(const i of cells){
  right[i]=flux(mass[i],mass[i+1])
  down[i]=flux(mass[i],mass[i+W])
  inverse[i]=1/(right[i]+right[i-1]+down[i]+down[i-W]+damping)
}
for(let step=0;step<284;step++)for(let n=0;n<cells.length;n++){
  const i=cells[n]
  const mean=(right[i]*potential[i+1]+right[i-1]*potential[i-1]+down[i]*potential[i+W]+
    down[i-W]*potential[i-W]+damping*drive[i])*inverse[i]
  potential[i]+=(mean-potential[i])*1.87
}
shoreDistances(cells,banks,W)
const U=field(),V=field(),aeration=field(),lee=field(),jets=[]
for(const i of cells){
  const p=potential[i]
  const x=(right[i]*(potential[i+1]-p)+right[i-1]*(p-potential[i-1]))*.5
  const z=(down[i]*(potential[i+W]-p)+down[i-W]*(p-potential[i-W]))*.5
  const strength=hypot(x,z),slow=vegetation[i],fast=reach[i]
  const scale=(1.72+fast*1.76+1.12*slope[i]-.95*slow)/(1+.18*strength)
  const rate=min(speed/max(.01,strength),scale)*(.46+.54*smooth(.28,4,banks[i]))
  U[i]=x*rate;V[i]=z*rate
  // Flow separates downstream of a rock. Pair the lee with the side
  // current so the two flanks curl back towards the quiet centre.
  for(let j=1;j<=ppm*3;j++){
    if(mass[i-j*W])continue
    lee[i]=(1-smooth(0,ppm*3,j))*(1-smooth(.24,1.4,strength))
    break
  }
}
function sample(a,i,dx,dz){
  const x=floor(dx),z=floor(dz),j=i+x+z*W
  return mix(mix(a[j],a[j+1],dx-x),mix(a[j+W],a[j+W+1],dx-x),dz-z)
}
for(const i of cells){
  const fast=reach[i],slow=vegetation[i],d=banks[i]/ppm
  const x=U[i],z=V[i],v=hypot(x,z)
  const eddy=lee[i]
  U[i]+=clamp((lee[i+2]-lee[i-2])*.65,-.62,.62)*smooth(.08,.51,d)
  V[i]=mix(z,-.52,eddy*.86)
  const ahead=sample(banks,i,x*ppm*.26,z*ppm*.26)/ppm
  const hit=clamp((d-ahead)*2.8)
  const shore=1-smooth(.06,.43,d)
  const shear=smooth(.6,4.3,v)
  const rush=smooth(2,5.4,v)*(.2+.8*fast)
  const pool=1-.57*slow
  // The face of a rock takes the brunt of the current. Its sides should
  // trail broken streamers, while most of the lee stays dark and smooth.
  const dx=banks[i+1]-banks[i-1],dz=banks[i+W]-banks[i-W]
  const incoming=clamp((-dx*U[i-4*W]-dz*V[i-4*W])*.21)
  const attack=max(hit,incoming)
  const source=(1-smooth(.13,.96,d))*(.11+.15*fast+attack*.72+shear*.41)
  const churn=.235*rush+.31*max(shear,fast)*slope[i]+.12*eddy
  aeration[i]=clamp((max(source,churn)+shore*.14+.19*hit)*pool)
  if(attack>.39&&aeration[i]>.7&&d<.54&&d>.14&&fast>.4){
    jets.push({x:west+(i%W+.5)/ppm,z:-north-(floor(i/W)+.5)/ppm,y:level[i],
      s:station[i],vx:x,vz:-z,force:attack*.64+shear*.36})
  }
}
// The foot of a waterfall is a line of impacts. Trace the actual sheet
// edges through the tilted river and let the existing current carry air
// away from those points, including the narrower outlet at the mill.
function sprayContacts(f){
  const {geometry}=curtain(f,{},false)
  const {position:p,color}=geometry.attributes,ix=geometry.index.array
  const radius=f===millrace?.89:1.55,n=Math.ceil(radius*ppm)
  const cell=(x,z)=>floor((-z-north)*ppm)*W+floor((x-west)*ppm)
  let count=0
  for(let k=0;k<ix.length;k++){
    const a=ix[k],b=ix[k%3===2?k-2:k+1]
    if(a>=b||color.getZ(a)>3||color.getX(a)<.09&&color.getX(b)<.09)continue
    const x=p.getX(a),z=p.getZ(a),dx=p.getX(b)-x,dz=p.getZ(b)-z
    const i=cell(x,z),j=cell(x+dx,z+dz)
    if(!station[i]||!station[j])continue
    const ha=p.getY(a)-level[i],hb=p.getY(b)-level[j]
    if(ha*hb>0||ha===hb)continue
    const t=ha/(ha-hb),ii=cell(x+dx*t,z+dz*t)
    const weight=.52+.48*mix(color.getX(a),color.getX(b),t)
    for(let v=-n;v<=n;v++)for(let u=-n;u<=n;u++){
      const q=ii+v*W+u
      if(!mass[q])continue
      const ds=hypot(u,v)/(radius*ppm)
      const froth=weight*(1-smooth(.14,1,ds))
      if(froth>aeration[q]){aeration[q]=froth;count++}
    }
  }
  if(!count)throw Error('Missing stream contact at '+f.s)
  console.log(f.form,count,'foam deposits')
}
sprayContacts(terraces)
sprayContacts(millrace)
// Transport and dissipate entrained air down the computed streamlines.
let foam=aeration.slice(),swap=field()
for(let step=0;step<38;step++){
  for(let n=0;n<cells.length;n++){
    const i=cells[n],k=-.079*ppm
    const trail=sample(foam,i,U[i]*k,V[i]*k)
    const spread=(foam[i-1]+foam[i+1]+foam[i-W]+foam[i+W])*.25
    swap[i]=max(aeration[i],mix(trail,spread,.16)*(.923+.058*reach[i]))
  }
  ;[foam,swap]=[swap,foam]
}
const canvas=createCanvas(W,H+tile+2),ctx=canvas.getContext('2d')
const image=ctx.createImageData(W,H+tile+2),data=image.data
const encode=v=>clamp(round(128+v*(126/speed)),1,255)
let backflow=0,crossflow=0
for(let i=0;i<N;i++){
  const o=4*i
  const clearance=max(0,(banks[i]-.5)/ppm)
  // Reserve alpha >= 1/4 to bound browser premultiplication error. Depth
  // here is optical thickness, including the side of a partly submerged rock.
  const thickness=min(depth[i]*.37,clearance*.88)
  data[o]=encode(U[i]);data[o+1]=encode(V[i])
  data[o+2]=round(255*foam[i]);data[o+3]=64+round(191*clamp(thickness))
  if(V[i]<-.12)backflow++
  if(abs(U[i])>.5)crossflow++
}
wavelets(data,W,H,tile)
// Fill the remaining strip with soft sunlight visibility. Trace five
// rays per sample through the actual height of ledges and exposed rock.
// The runtime samples this once per vertex, including for the spray foam.
const first=tile+4,cols=W-first
for(let y=0;y<tile;y++)for(let x=0;x<cols;x++){
  const sx=(x+.5)*W/cols,sy=(y+.5)*H/tile
  let visibility=0,count=0
  for(let j=-2;j<=2;j++){
    const py=clamp(floor(sy+j*1.95),0,H-1),px=floor(sx+.43*j)
    const h=level[py*W+px]
    if(h< -1000)continue
    let blocked=0
    for(let n=1;n<ppm*25;n++){
      const u=round(px+n*SUN[0]),v=round(py-n*SUN[2])
      if(u<0||u>=W||v<0||v>=H)break
      const obstruction=blockers[v*W+u]-h-n*SUN[1]/ppm
      blocked=max(blocked,smooth(-.04,.21+.014*n,obstruction))
      if(blocked>.995)break
    }
    visibility+=1-blocked;count++
  }
  const k=4*((H+y+1)*W+x+first)
  // The spare green and blue bytes hold the undisturbed height of
  // the channel. Decoding the two bytes is linear under filtering.
  const at=floor(sy)*W+floor(sx)
  const code=station[at]?round((streamY(station[at])-channel.datum)*channel.units):0
  if(code<0||code>65535)throw Error('River elevation outside the survey range')
  data[k]=count?round(visibility/count*255):255
  data[k+1]=code>>8;data[k+2]=code&255
  data[k+3]=255
}
ctx.putImageData(image,0,0)
const bytes=canvas.toBuffer('image/png')
const name='river-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.png'
write('dist/assets/'+name,bytes)
const splashes=[]
for(const p of jets.sort((a,b)=>b.force-a.force)){
  if(splashes.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<2.8**2))continue
  splashes.push(p)
}
const contacts=splashes.sort((a,b)=>a.s-b.s).map(p=>[p.s,p.x,p.y,p.z,p.vx,p.vz,p.force].map(v=>+v.toFixed(3)))
write('src/river-atlas.js',"export const riverAsset='"+name+"'\n"+
  '// World-space spray contacts [station, x, y, z, vx, vz, strength]\n'+
  'export const splashes=[\n  '+contacts.map(row=>JSON.stringify(row)).join(',\n  ')+'\n]\n')
console.log(contacts.length,'high-energy contacts')
for(const f of readdirSync('dist/assets'))if(/^river-[0-9a-f]{16}\.png$/.test(f)&&f!==name)unlinkSync('dist/assets/'+f)
console.log(name,W,H,bytes.length,'bytes,',cells.length,'wet texels,',crossflow,'cross current,',backflow,'backflow')
