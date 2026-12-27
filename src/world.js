import * as T from 'three/webgpu'
import {makeRaster} from './software.js'
import {texture,uv,attribute,vec2,vec3,mix as blend,smoothstep,float} from 'three/tsl'
import {random,clamp,smooth,mix,line,verge,pos,LENGTH,GATES} from './course.js'
const {cos,sin,abs,min,max,PI,sqrt,floor}=Math
const SLAB=80

class Batch{
  constructor(){this.xyz=[];this.st=[];this.light=[];this.idx=[]}
  point(p,s,t,light=[1,1,1]){
    this.xyz.push(...p);this.st.push(s,t);this.light.push(...light)
    return this.xyz.length/3-1
  }
  quad(a,b,c,d,light,uv=[0,0,1,1],top=light){
    const [u,v,w,h]=uv,i=this.point(a,u,v,light)
    this.point(b,w,v,light);this.point(c,w,h,top);this.point(d,u,h,top)
    this.idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  mesh(mat){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.st,2))
    g.setAttribute('color',new T.Float32BufferAttribute(this.light,3))
    g.setIndex(this.idx);g.computeBoundingSphere()
    return new T.Mesh(g,mat)
  }
}
function canvas(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
  return t
}
const mat=(map,props)=>new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,...props})
function makeSky(img){
  const b=new Batch()
  const at=(u,v)=>{const a=(u-.588)*3.54
    return [360*sin(a),360*(v-.414)*1.46,-360*cos(a)]}
  for(let i=0;i<96;i++){
    let u=i/96,x=(i+1)/96
    b.quad(at(u,-1.7),at(x,-1.7),at(x,2),at(u,2),[1,1,1],[u,-1.7,x,2])
  }
  const m=b.mesh(mat(img,{depthWrite:false,fog:false}))
  m.material.name='sky';m.renderOrder=-10;m.frustumCulled=false
  return m
}
function art(){
  const stripe=(ctx,x,y,s)=>{
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.fillStyle='#ff6418'
    ctx.transform(1,0,-.52,1,0,0)
    for(let i=0;i<3;i++)ctx.fillRect(i*24,0,16,56)
    ctx.restore()
  }
  const flag=canvas(256,1024,(ctx,w,h)=>{
    ctx.fillStyle='#171718';ctx.fillRect(0,0,8,h)
    ctx.beginPath();ctx.moveTo(6,h*.82);ctx.lineTo(w-6,h*.75);ctx.lineTo(w-6,8);ctx.quadraticCurveTo(6,0,6,155);ctx.closePath()
    ctx.clip();let g=ctx.createLinearGradient(0,0,w,0)
    ;[[0,'#a1380b'],[.18,'#fd5d08'],[.46,'#ff942c'],[.62,'#ff7111'],[.9,'#d94c0a'],[1,'#ff7415']].forEach(([p,c])=>g.addColorStop(p,c))
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#191b20';ctx.transform(1,-.74,0,1,0,0)
    for(let j=0;j<3;j++)ctx.fillRect(0,474+j*85,w,48)
  })
  function sign(title){
    return canvas(1024,180,(ctx,w,h)=>{
      ctx.fillStyle='#12161b';ctx.fillRect(0,0,w,h)
      ctx.fillStyle='#ff6216';ctx.fillRect(0,h-14,w,14)
      ctx.fillStyle='#fff'
      if(title==='FINISH'){
        for(let i=0;i<7;i++)for(let j=0;j<5;j++)if((i+j)%2===0)for(let k of [0,793])ctx.fillRect(k+i*33,j*33,33,33)
      }else{stripe(ctx,81,44,1.42);stripe(ctx,888,44,1.42)}
      ctx.font='italic 800 144px Charge, sans-serif';ctx.textAlign='center';ctx.fillText(title,w/2,135,585)
    })
  }
  const grass=canvas(512,256,(c,w,h)=>{
    const rng=random(273)
    for(let i=0;i<640;i++){
      const x=w*(.12+rng()*.76),y=h*(.12+rng()*.9),d=(rng()-.5)*95+(x-w*.5)*.24
      const shade=rng()
      c.fillStyle=['#7b803e','#a89c4c','#96722d','#d5a74a','#e9c566','#fff2ba'][floor(shade*6)]
      c.beginPath();c.moveTo(x,h);c.quadraticCurveTo(x+d*.12,y+23,x+d,y);c.quadraticCurveTo(x+d*.17,y+27,x+2+rng()*6,h);c.fill()
    }
  })
  const board=canvas(256,188,(c,w,h)=>{
    c.fillStyle='#131416';c.fillRect(0,0,w,h)
    c.fillStyle='#ff6a0a'
    for(let x=28;x<236;x+=100){
      c.beginPath();c.moveTo(x,18);c.lineTo(x+55,18);c.lineTo(x+115,94);c.lineTo(x+55,170);c.lineTo(x,170);c.lineTo(x+60,94);c.fill()
    }
  })
  return {flag,grass,board,finish:sign('FINISH'),gate:sign('RIDGELINE MX')}
}
function shadeMap(pine){
  const tex=canvas(512,2048,(ctx,w,h)=>{
    const rng=random(6787)
    ctx.fillStyle='white';ctx.fillRect(0,0,w,h)
    ctx.filter='brightness(0) blur(2px)'
    for(let j=0;j<70;j++){
      const x=rng()*w-w*.63,y=rng()*h,hh=340+rng()*620
      ctx.save();ctx.translate(x,y);ctx.rotate(1.14+.24*rng())
      ctx.globalAlpha=.42+.47*rng()
      for(let off of [-h,0,h]){
        ctx.save();ctx.translate(off*sin(1.2),off*cos(1.2))
        ctx.drawImage(pine.image,0,0,520,1536,-hh*.154,-hh,hh*.31,hh)
        ctx.restore()
      }
      ctx.restore()
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}
function roadMat(tex,shade){
  const m=new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  m.map=tex;m.userData.shadow=shade
  const base=texture(tex,uv()).rgb,detail=texture(tex,uv().mul(vec2(3.11,2.77)).add(vec2(.12,1.31))).rgb
  const factor=attribute('color','vec3')
  const x=uv().x.sub(.5).abs().mul(2)
  const sh=texture(shade,uv().mul(vec2(.51,.081))).r
  const cast=sh.oneMinus().mul(factor.b)
  const sun=blend(vec3(1.15,1.13,1.04),vec3(.29,.375,.53),cast)
  const tint=blend(vec3(1,.95,.94),vec3(.75,.79,.69),smoothstep(.76,1.05,x))
  m.colorNode=base.mul(detail.mul(1.05).add(vec3(.71,.83,.97))).mul(sun).mul(tint).mul(factor.r)
  return m
}
function materials(tex){
  const shadow=shadeMap(tex.pine)
  const card=(x)=>mat(x,{alphaTest:.47})
  return {road:roadMat(tex.dirt,shadow),ground:mat(tex.dirt),rock:mat(tex.rock),pine:card(tex.pine),grass:card(tex.grass),flag:card(tex.flag),board:mat(tex.board),post:mat(null),gate:mat(tex.gate),finish:mat(tex.finish)}
}
const grid=[0,.24,.53,.9,1.5,2.45,3.8,5.6,8.2,12,17,23,30]
function strips(b,start,step,rows,cols,fn){
  for(let j=0;j<=rows;j++){
    const r=line(start+j*step)
    for(let k=0;k<cols;k++){
      const i=fn(r,b,k)
      if(j&&k)b.idx.push(i-cols-1,i-cols,i,i-cols-1,i,i-1)
    }
  }
}
function buildTerrain(o,s){
  strips(o.road,s,.5,SLAB*2,15,(r,b,k)=>{
    const t=k/14,u=r.w*(t*2-1)
    const value=(.94+.08*cos(r.s*.4+u*2)+.06*sin(r.s*.7+u)+.14*sin(r.s*.098))*(1-.18*abs(t*2-1)**2)
    const shade=mix(.47+.25*sin(r.s*.064),.99,r.f)
    return b.point(pos(r,u),t+.009*sin(r.s*.43+u),r.s/7,[value*(1-.22*r.f),0,shade])
  })
  for(let side of [-1,1]){
    strips(o.ground,s,1,SLAB,grid.length,(r,b,k)=>{
      const d=grid[k],u=(r.w+d)*side
      const light=(.63+.18*cos(r.s*.5+u*.36)+.18*sin(u*1.98+r.s))*(1-.62*r.f)
      const color=mix(.05,1,smooth(.1,2.4,d))
      return b.point(pos(r,u),d*.216,r.s/4,[light*(1-.14*color),light*(1.17+.45*color),light*(1.05+.31*color)])
    })
  }
}
const stoneGeo=new T.DodecahedronGeometry(1,0)
const stonePositions=stoneGeo.attributes.position.array
function rock(b,r,u,w,h,d,rng){
  const p=pos(r,u),a=rng()*6.28,ca=cos(a),sa=sin(a)
  const tone=(.65+rng()*.67)*(1-.36*r.f)
  for(let i=0;i<stonePositions.length;i+=9){
    const pts=[]
    for(let k=0;k<3;k++){
      let m=i+k*3,xx=stonePositions[m],yy=stonePositions[m+1],zz=stonePositions[m+2]
      const noise=1+.17*sin(xx*5+yy*4+zz*6+a)
      let x=xx*w*noise,y=yy*h*noise,z=zz*d*noise
      pts.push([p[0]+x*ca-z*sa,p[1]+y-.15*h,p[2]+x*sa+z*ca])
    }
    const a0=new T.Vector3(...pts[0]),a1=new T.Vector3(...pts[1]),a2=new T.Vector3(...pts[2])
    const norm=a1.sub(a0).cross(a2.sub(a0)).normalize()
    const l=max(0,-norm.x*.67+norm.y*.66-norm.z*.25)
    for(let q of pts){
      const f=clamp(.65+.83*(q[1]-p[1])/h,.19,1)*tone
      const id=b.point(q,(abs(norm.x)>.62?q[2]:q[0])*.28,(abs(norm.y)>.68?q[2]:q[1])*.28,[f*(.57+1.66*l),f*(.62+1.25*l),f*(.72+.85*l)])
      b.idx.push(id)
    }
  }
}
function billboard(b,r,u,w,h,base,light,st,angle=0,high=light){
  const p=pos(r,u),dx=cos(angle)*w/2,dz=sin(angle)*w/2
  const [x,y,z]=p
  b.quad([x-dx,y+base,z-dz],[x+dx,y+base,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz],light,st,high)
}
function vegetation(o,s,rng){
  for(let i=0;i<112;i++){
    const r=line(s+rng()*SLAB),side=rng()<.5?-1:1
    const t=side*(r.w+1.65+rng()**1.3*24)
    const density=r.f*.92+(side>0?.19:.115)+.11*sin(r.s*.056)
    if(rng()<density){
      const h=6+rng()*10+6*r.f
      const m=rng()<.5?[.001,0,.524,.999]:[.535,0,.999,.999]
      const w=h*(.27+rng()*.125)
      const shade=(.58+rng()*.58)*(1-.18*r.f)
      billboard(o.pine,r,t,w,h,-.51,[shade*.52,shade*.6,shade*.73],m,r.a+(rng()-.5)*.6,[shade,shade,shade])
    }
  }
  for(let i=0;i<490;i++){
    const r=line(s+rng()*SLAB),side=rng()<.5?-1:1
    const t=(r.w+(rng()**2)*6.7)*side,h=.1+.68*rng()**2
    const l=(.62+.69*rng())*(1-.45*r.f)
    billboard(o.grass,r,t,h*(1.3+rng()*2.2),h,-.13,[l*.35,l*.39,l*.29],undefined,rng()*PI,[l*(1-.56*r.f),l,l*.92])
  }
  for(let i=0;i<61;i++){
    const r=line(s+rng()*SLAB),side=rng()<.47?-1:1
    const w=.08+rng()**2*1.8
    rock(o.rock,r,side*(r.w+.35+w+3.4*rng()),w,w*(.48+rng()),w*(.8+rng()),rng)
  }
  for(let i=0;i<19;i++){
    const r=line(s+rng()*SLAB)
    if(r.f<.7&&sin(r.s*.031)>.05){
      const w=2+rng()*3.2
      rock(o.rock,r,r.w+2+w,w,3+rng()*7,w*.6+2,rng)
    }
  }
}
function decor(o,s){
  for(let d=s;d<s+SLAB;d++){
    const r=line(d)
    if((d===12||d%110===26||d%110===38||d%110===50||d%110===62)&&d>0){
      for(let side of [-1,1]){
        if(d>14&&d%110!==26&&side===Math.sign(r.k))continue
        const u=(r.w+.73)*side,h=d===12?3.8:3.26
        billboard(o.flag,r,u,.87*side,h,-.28,[1,1,1],undefined,r.a)
      }
    }
    if(d%13===0&&abs(r.k)>.0178){
      const u=-(r.w+.56)*Math.sign(r.k)
      billboard(o.post,r,u,.086,1.1,-.27,[.1,.08,.063],undefined,r.a)
      billboard(o.board,r,u,1.32*Math.sign(r.k),1.69,.67,[1,1,1],undefined,r.a)
    }
    if(d%10===0){
      for(let side of [-1,1]){
        const u=(r.w+.24)*side
        billboard(o.post,r,u,.078,.69,-.26,[.94,.76,.58],undefined,r.a)
        billboard(o.post,r,u,.089,.94,.68,[1,.14,.006],undefined,r.a)
      }
    }
    if(GATES.includes(d)&&d>0){
      for(let side of [-1,1]){
        const u=side*(r.w+.81)
        billboard(o.post,r,u,.63,r.h-verge(r,u)+4.71,-.62,[.018,.021,.027],undefined,r.a)
        billboard(o.post,r,u,.67,r.h-verge(r,u)+2.02,-.58,[.97,.14,.008],undefined,r.a-.06)
      }
      const w=r.w+1.14
      o[d===LENGTH?'finish':'gate'].quad(pos(r,-w,r.h+3.68),pos(r,w,r.h+3.68),pos(r,w,r.h+5.23),pos(r,-w,r.h+5.23),[1,1,1])
    }
  }
}
function makeSlab(m,s){
  const geom={},g=new T.Group()
  for(let k in m)geom[k]=new Batch()
  buildTerrain(geom,s)
  vegetation(geom,s,random(17087+s))
  decor(geom,s)
  for(let k in geom)if(geom[k].xyz.length){m[k].name=k;g.add(geom[k].mesh(m[k]))}
  g.userData.station=s
  return g
}
async function platform(target,options){
  if(options.software)return makeRaster(target,options.wasm)
  try{
    if(navigator.gpu||document.createElement('canvas').getContext('webgl2')){
      const renderer=new T.WebGPURenderer({canvas:target,antialias:false,alpha:false,powerPreference:'high-performance',outputBufferType:T.UnsignedByteType})
      await renderer.init()
      return renderer
    }
  }catch{}
  return makeRaster(target,options.wasm)
}
export async function makeWorld(canvasElement,onStatus,options={}){
  const init=platform(canvasElement,options)
  const tex={},loader=new T.TextureLoader()
  const names=['sky','pine','rock','dirt']
  await Promise.all([init,document.fonts.load('italic 800 32px Charge'),...names.map(async name=>{
    const t=await loader.loadAsync('./assets/'+name+'.webp')
    t.colorSpace=T.SRGBColorSpace
    if(name==='dirt'||name==='rock'){t.wrapT=t.wrapS=T.RepeatWrapping;t.anisotropy=4}
    tex[name]=t
  })])
  const renderer=await init
  const backend=renderer.software?'WebAssembly':renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
  onStatus(backend)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(88,.48,.12,950)
  camera.rotation.order='YXZ'
  scene.background=new T.Color(0x507baa)
  scene.fog=new T.FogExp2(0x98b1c6,.0068)
  const sky=makeSky(tex.sky)
  scene.add(sky)
  const mats=materials({...tex,...art()})
  const groups=[]
  const create=s=>{let g=makeSlab(mats,s);g.visible=false;groups.push(g);scene.add(g)}
  for(let s=-SLAB;s<=SLAB*3;s+=SLAB)create(s)
  let distance=206,scale=1.5,lastScale=-1
  function resize(quality=scale){
    const w=canvasElement.clientWidth,h=canvasElement.clientHeight
    if(!w||!h)return
    scale=quality
    const ratio=min(quality,Math.sqrt(1230000/(w*h)))
    renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
    camera.aspect=w/h;camera.updateProjectionMatrix();lastScale=ratio
    distance=renderer.software?152:206
  }
  function draw(p,steady=false){
    const r=line(p.s),v=p.v,boost=clamp((v-9)/29),impulse=steady?0:1
    const bump=(sin(p.s*1.6)+.61*sin(p.s*2.7))*.014*boost*(1+2*p.rough)*impulse*(p.grounded?1:0)
    const eye=p.y+1.52+(.65*p.travel+bump)*impulse
    const u=p.u+p.roll*.3
    camera.position.set(r.x+u*r.c,eye,r.z+u*r.n)
    camera.rotation.set(-.12+p.pitch*.65-min(.21,p.jump*.065)+bump*.21,-p.heading,-p.roll*(steady?.1:.34),'YXZ')
    camera.fov=86+6*boost;camera.updateProjectionMatrix()
    sky.position.copy(camera.position)
    for(let g of groups){
      const delta=g.userData.station-p.s
      g.visible=delta>-SLAB-15&&delta<distance+SLAB*.3
    }
    scene.fog.color.setRGB(.29+.27*r.f,.43+.09*r.f,.545-.17*r.f)
    scene.fog.density=mix(1.21/distance,.011,r.f)
    renderer.render(scene,camera)
  }
  resize()
  let next=SLAB*4
  function buildNext(){
    if(next>LENGTH+SLAB)return
    create(next);next+=SLAB;renderer.prepare?.(groups.at(-1))
    schedule()
  }
  function schedule(){if(options.sync){buildNext();return}if('requestIdleCallback' in window)requestIdleCallback(buildNext,{timeout:245});else setTimeout(buildNext,120)}
  schedule()
  return {backend,draw,resize,renderer,get scale(){return lastScale}}
}
