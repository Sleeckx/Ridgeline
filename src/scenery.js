import {falls,streamY,riverWidth,byRiver,runnel,advance,shoals,millrace,terraces,brook,raceStation,raceWidth,racePoint} from './wildwater.js'
import {archRow,archPoint} from './arch.js'
import {understory} from './forest.js'
import {galleryLight} from './gallery-light.js'
import {FALLS,LAKE_Y,glacier,lakeRim} from './basin.js'
import {shoulder} from './shoulders.js'
import {line,verge,pos,clamp,smooth,mix,random,LENGTH,GATES,onSpan,GALLERY,RIVER} from './course.js'
const {abs,PI,cos,sin}=Math
export const SLAB=80
export const TILES_X=11,TILES_Y=3
export const LIGHT_W=48*TILES_X,LIGHT_H=164*TILES_Y
// Stable placement also feeds the offline soft shadow bake.
export function setDress(start){
  const rand=random(98115+start),sample=(a,b)=>a+(b-a)*rand()
  const trees=[],stones=[],plants=[],signs=[]
  for(let i=0;i<165;i++){
    const r=line(start+rand()*SLAB)
    const side=rand()<.52?-1:1,depth=rand()**1.26
    const u=side*(r.w+1.65+depth*24)
    const exposed=smooth(.15,.83,cos(r.s*.024+.83))
    const f=r.f
    const view=side===-1?(.19+.15*exposed)*(.6+.58*sin(r.s*.041+1.82)): .32+.17*cos(r.s*.054)
    if(rand()>mix(view,.95,f))continue
    if(r.s>LENGTH+84&&(r.s>LENGTH+119||depth>.42||side<0))continue
    let h=sample(4.2,12.5)+f*sample(4.5,10)
    if(r.s<38&&side===-1&&depth<.5)h*=.66
    const species=rand()<.63?(rand()<.58?0:1):(rand()<.74?2:3)
    const w=h*[.39,.31,.324,.30][species]*sample(.88,1.14)
    const yaw=r.a+sample(-.58,.58),light=sample(.64,1.27)*(1-.24*f)
    trees.push({r,u,w,h,species,yaw,light,offset:-.72})
    if(depth>.83&&f<.85&&r.s>120){
      trees.push({r,u:side*(r.w+depth*24+1),w:w*.79,h:h*1.28,species:1,yaw:yaw+.33,light:light*.79,offset:-1})
    }
  }
  // Hero trees mark the edge of the ridge and the last straight.
  for(const [s,u,h,sp] of [[8,-6.8,11,0],[16,6.45,12,2],[36,-7.3,9.1,1],[57,-6.8,5.1,0],[66,-5.7,8,2],[115,-7,7,0],[132,6.4,15,2],[213,-6.4,14,0],[401,-8,14,0],[559,-8,11,1],[695,-5.87,8.5,0],[878,7,11,1],[1305,-6,9,2],[2382,-8,17,0],[2398,8,16,2],[2405,-9,16,0]]){
    if(s>=start&&s<start+SLAB)trees.push({r:line(s),u,w:.356*h,h,species:sp,yaw:line(s).a*.7,light:1.04,offset:-.35})
  }
  for(let i=0;i<635;i++){
    const r=line(start+rand()*SLAB),side=rand()<.5?-1:1
    const u=side*(r.w+(rand()**2)*7.6-.19)
    const dice=rand(),type=r.f>.45?(dice<.5?1:dice<.88?3:2):dice<.66?0:dice<.8?2:3
    const h=(.19+.7*rand()**1.66)*(type===3?1.2:1)*(abs(u)<r.w+.2?.56:1)
    const light=sample(.66,1.24)*(1-.41*r.f)
    plants.push({r,u,w:h*sample(1.7,2.48),h,type,light,yaw:r.a+sample(-1.32,1.32)})
  }
  function block(r,u,w,h,d){
    stones.push({r,u,w,h,d,yaw:rand()*PI*2,tone:(.63+rand()*.65)*(1-.36*r.f)})
  }
  for(let i=0;i<74;i++){
    const r=line(start+rand()*SLAB),side=rand()<.55?-1:1
    const w=.08+rand()**2*1.69
    block(r,side*(r.w+.21+w+3.99*rand()),w,w*sample(.43,1.18),w*sample(.8,1.5))
  }
  // Broken bands of tilted gneiss rather than isolated pillars. Each face
  // has an eroded foot, one offset cap, and talus below the exposed joint.
  for(let i=0;i<9;i++){
    const s=start+rand()*SLAB,r=line(s)
    if(s<LENGTH+74&&r.f<.65&&sin(s*.031+.38)>.012){
      const w=2.3+rand()*3.6,height=sample(2.1,6.26)
      const yaw=r.a+sample(-.37,.37),depth=w*sample(.86,1.48)
      for(let j=0;j<3;j++){
        const station=line(s+j*sample(1.85,4.7))
        const size=w*(1-.18*j),u=station.w+size+sample(1.93,2.68)+j*.66
        stones.push({r:station,u,w:size,h:height*(1.02-.21*j),d:depth*(1-.17*j),yaw:yaw+sample(-.25,.25),tone:sample(.71,1.02)})
      }
      for(let j=0;j<5;j++){
        const station=line(s+sample(-4.6,6)),a=sample(.26,.9)
        block(station,station.w+sample(.9,2.1)+a,a,a*sample(.59,.86),a*sample(.69,1.43))
      }
    }
  }
  for(let i=0;i<105;i++){
    const r=line(start+rand()*SLAB),side=rand()<.5?-1:1
    const a=sample(.024,.102),u=side*(r.w+sample(-.46,.81))
    block(r,u,a,a*sample(.36,.72),a*sample(.71,1.53))
  }
  for(let d=start;d<start+SLAB;d++){
    if(d>LENGTH){
      const r=line(d)
      if([36,89].includes(d-LENGTH)){
        for(const side of [-1,1])signs.push({type:'flag',r,u:side*(r.w+.51),h:d===LENGTH+125?3.23:2.84,side})
      }else if(d%13===0&&d<LENGTH+121){
        for(let side of [-1,1])signs.push({type:'post',r,u:side*(r.w+.25),side})
      }
      continue
    }
    if(d<0)continue
    const r=line(d)
    if(d===13||d===86||d===155||d%141===58||d%141===70||d%141===82){
      if(d<85&&d!==13)continue
      for(let side of [-1,1]){
        if(d>160&&d%141!==58&&side===Math.sign(r.k))continue
        signs.push({type:'flag',r,u:(r.w+.64)*side,side,h:d===13?3.86:3.37})
      }
    }
    if(d%13===0&&abs(r.k)>.022)signs.push({type:'board',r,u:-(r.w+.9)*Math.sign(r.k),side:Math.sign(r.k)})
    if(d%11===0&&d>15){
      for(let side of [-1,1])signs.push({type:'post',r,u:(r.w+.31)*side,side})
    }
    if(GATES.includes(d)&&d>0)signs.push({type:'gate',r,u:0})
  }
  if(start===LENGTH+SLAB){
    // Natural-sided turnout, with mortised log rail and grass growing through
    // the edge of the gravel. Leave the centre of the view open to the massif.
    for(let i=-5;i<=5;i++){
      const u=i*1.72,r=line(LENGTH+129-.032*u*u)
      signs.push({type:'timber',r,u,h:.78+(i%2?.014:.052)})
    }
    for(const side of [-1,1]){
      signs.push({type:'flag',r:line(LENGTH+128),u:side*5.31,h:3.64,side})
      for(let j=0;j<68;j++){
        const s=sample(81,136),u=side*sample(12.2,56)
        const h=sample(4.5,17)*(.81+.24*sin(u*.54+s*.37))
        if(Math.abs(s-116)<9&&Math.abs(u)<24)continue
        trees.push({r:line(LENGTH+s),u,w:h*sample(.28,.4),h,species:Math.floor(4*rand()),yaw:sample(-3,3),light:sample(.66,1.08)})
      }
      for(let i=0;i<18;i++){
        const w=sample(.46,2.18),r=line(LENGTH+sample(89,133))
        block(r,side*(r.w+w+sample(1.02,6.51)),w,w*sample(.41,1.23),w*sample(.88,1.42))
      }
      for(const [s,u,h,k] of [[134,8.29,11,0],[138,9.43,8,2],[145,6.86,7,1],[142,11.73,15,0]]){
        trees.push({r:line(LENGTH+s+2*side),u:side*u,h:h*sample(.86,1.14),w:.35*h,species:k,yaw:sample(0,6.1),light:sample(.68,1.18)})
      }
    }
    for(let i=0;i<215;i++){
      const u=sample(-10,10),r=line(LENGTH+sample(128,137)-.055*u*u)
      const h=sample(.08,.51)
      plants.push({r,u,w:h*2.35,h,type:rand()<.84?0:3,light:sample(.71,1.51),yaw:sample(-1.3,1.3)})
      if(i%3===0){const w=.12+rand()**3*.62;block(r,u,w,w*sample(.32,.68),w*sample(.67,1.14))}
    }
  }
  const distant=understory(start,SLAB,trees)
  if(start>=1040&&start<1520){
    const clear=(arr,test)=>{
      let n=0
      for(const entry of arr)if(!test(entry))arr[n++]=entry
      arr.length=n
    }
    const bank=({r,u})=>r.s>1158&&r.s<1404&&u<-5&&u>=-238&&shoulder(r,u)[1]<LAKE_Y+.35
    const clearing=({r,u,h})=>u<0
      ?r.s>1202&&r.s<1390&&-u<61&&(h>2.7||-u<8)
      :r.s>1228&&r.s<FALLS+14&&u<23
    for(const a of [trees,distant])clear(a,t=>bank(t)||clearing(t))
    clear(stones,t=>bank(t)||(t.u>0&&t.r.s>1234&&t.r.s<1318&&(t.h>1.3||abs(t.r.s-FALLS)<6))||(t.u<0&&t.r.s>1210&&t.r.s<1375&&t.h>.43))
    clear(plants,t=>bank(t)||abs(t.r.s-FALLS)<6)
    if(start===1280){
      for(let i=0;i<62;i++){
        const side=i%2?1:-1
        const s=FALLS+side*sample(2.84,8.27)
        const r=line(s),u=r.w+sample(1.31,7.36)
        const size=.21+rand()**1.91*1.14
        stones.push({r,u,w:size,h:size*sample(.63,1.14),d:size*sample(.9,1.49),yaw:rand()*Math.PI,tone:sample(.29,.64)})
      }
    }
    // Broken shoreline, low young trees and dark wet talus.
    for(let i=0;i<122;i++){
      const s=start+rand()*SLAB
      if(s<1176||s>1410)continue
      const r=line(s),u=-sample(8,231),bed=shoulder(r,u)[1]
      if(bed<LAKE_Y-.9||bed>LAKE_Y+23||-u<25||s>1330&&-u<40)continue
      if(bed>LAKE_Y+1&&rand()>.21){
        const h=sample(4.5,17)
        distant.push({r,u,w:h*sample(.28,.4),h,species:Math.floor(4*rand()),yaw:sample(-3,3),light:sample(.67,1.02),distant:true})
      }else{
        const size=sample(.46,2.4)
        block(r,u,size,size*.8,size*.97)
      }
    }
    // Keep roots away from the lip, rock steps and both splash zones.
    const channel=({r,u})=>{
      if(u<0)return shoulder(r,u)[1]<LAKE_Y+.35
      const f=glacier
      const [x,y,z]=shoulder(r,u)
      const cross=(x-f.x)*f.nz-(z-f.z)*f.nx
      const out=(x-f.x)*f.nx+(z-f.z)*f.nz
      return out> -6&&out<12&&(abs(cross)<5.2||y<LAKE_Y+.93&&u<0)
    }
    for(let i=0;i<168;i++){
      const s=start+rand()*SLAB
      if(s<1255||s>1450)continue
      const r=line(s),u=s>1355?-sample(24,128):sample(18,76)
      const [x,bed,z]=shoulder(r,u)
      if((u<0&&bed<LAKE_Y+1.43)||sin(x*.15-z*.061)<-.53)continue
      const steep=abs(shoulder(r,u+1)[1]-shoulder(r,u-1)[1])*.5
      if(steep>1.17)continue
      const h=sample(5.1,14.4)*(1-.26*steep)
      distant.push({r,u,w:h*sample(.28,.4),h,species:Math.floor(4*rand()),yaw:sample(-3,3),light:sample(.72,1.08),distant:true})
    }
    // A few uneven groups of firs standing on the island and behind the pier.
    for(let i=0;i<94;i++){
      const s=start+rand()*SLAB
      if(s<1356||s>1412)continue
      const r=line(s),u=-sample(14,61),[x,y,z]=shoulder(r,u)
      if(y<LAKE_Y+.82||y>LAKE_Y+9||x> -39||x> -64&&z> -1247)continue
      const h=sample(4.5,15)
      trees.push({r,u,w:h*sample(.28,.39),h,species:Math.floor(4*rand()),yaw:sample(-3,3),light:sample(.73,1.03)})
    }
    for(const a of [trees,distant])clear(a,channel)
  }
  // The cuttings and shoreline are shared by the runtime and shadow bake.
  // Keep the cadence of the older placements by pruning after generation.
  function prune(list,test){
    let n=0
    for(const entry of list)if(!test(entry))list[n++]=entry
    list.length=n
  }
  if(start>=400&&start<720){
    const deck=({r,u})=>onSpan(r.s)||(r.s>484&&r.s<665&&abs(u)<8.7)
    for(const list of [trees,distant])prune(list,({r,u})=>deck({r,u})||(r.s>465&&r.s<669&&abs(u)<19&&u>0))
    for(const list of [plants,signs,stones])prune(list,({r,u})=>r.s>=516&&r.s<652&&abs(u)<26)
  }
  if(start>=1280&&start<1360)prune(signs,t=>t.type==='flag'&&t.u<0&&t.r.s>1306)
  if(start>=1520&&start<=1760){
    const inside=({r,u})=>r.s>GALLERY[0]-5&&r.s<GALLERY[1]+6&&abs(u)<(u>0?11.2:8.6)
    for(const list of [trees,plants,stones,signs])prune(list,inside)
  }
  if(start>=1760&&start<=2240){
    const stream=({r,u})=>u<0&&byRiver(r.s)&&-u<riverWidth(r.s)+2&&shoulder(r,u)[1]<streamY(r.s)+.38
    // Transplant the waterside row to the opposite bank. Young larches are
    // short enough to allow a view of the glacial steps behind them.
    for(const tree of trees){
      if(tree.u>=0||!byRiver(tree.r.s)||-tree.u>riverWidth(tree.r.s)+2)continue
      tree.u=-riverWidth(tree.r.s)-2.4-abs(tree.u)*.65
      tree.h*=.67;tree.w*=.67
    }
    for(const list of [plants,stones,trees,distant])prune(list,stream)
    // Gravel exposed by the low water holds saplings upstream. The
    // narrower channel downstream can only hold rounded slabs of granite.
    for(const [a,b,len,width] of shoals){
      if(a<start||a>=start+SLAB)continue
      for(let j=0;j<(a<2000?24:31);j++){
        const s=a+sample(-.91,.91)*len,r=line(s),u=-b+sample(-.84,.84)*width
        if(u> -r.w-1.6||-u>riverWidth(s)+1)continue
        const base=shoulder(r,u)[1]-streamY(s)
        if(base< -1.5)continue
        if(a<=1900&&base>.53&&j%3===0){
          const h=sample(4.3,12.5)
          trees.push({r,u,w:h*.37,h,species:j%4,light:sample(.9,1.34),yaw:rand()*6.28})
        }else{
          const w=sample(.46,a<2000?1.34:1.96)
          block(r,u,w,w*sample(.33,1.13),w*sample(.76,1.61))
        }
      }
    }
    for(let i=0;i<94;i++){
      const s=start+rand()*SLAB
      if(s<RIVER[0]||s>RIVER[1])continue
      const r=line(s),u=rand()<.61?-r.w-sample(.35,2.1):-riverWidth(s)+sample(-1.6,2.48)
      const w=sample(.15,1.08)
      block(r,u,w,w*sample(.57,1.43),w*sample(.7,1.68))
    }
  }
  if(start>=1760&&start<=2240){
    // Larch saplings above the rapids break up the tree line behind the
    // rocky ledges, leaving the foreground clear of branches.
    for(let i=0;i<18;i++){
      const r=line(start+SLAB*rand()),w=sample(1.2,2.4)
      trees.push({r,u:sample(18,30),w,h:w*2.7,species:1,yaw:sample(-3,3),light:sample(.68,1.21)})
    }
  }
  if(falls.some(f=>f.s>=start-75&&f.s<start+SLAB+75)){
    const curtain=({r,u,h})=>{
      for(const f of falls){
        if(f.u*u<0||abs(r.s-f.s)>60)continue
        if(f.u>0&&r.s>f.s-61&&r.s<f.s+7&&u<17.5&&h>1.16)return true
        const [x,y,z]=shoulder(r,u),v=advance(f,x,z)
        if(v> -6&&v<f.reach+7&&abs(runnel(f,x,z))<f.width*.82+2.25)return true
      }
      return false
    }
    for(const list of [trees,distant,stones,plants])prune(list,curtain)
    for(const f of falls){
      if(f.s<start||f.s>=start+SLAB)continue
      if(f===millrace)continue
      for(let i=0;i<(f===brook?24:f===terraces?42:59);i++){
        const s=f.s+(i%2?1:-1)*sample(f.width*.53,f.width*1.6+6.2)
        const r=line(s),u=f.u-Math.sign(f.u)*sample(2,f.reach+1.6)
        const w=sample(.29,1.55)
        if(abs(u)>r.w+w+.42)block(r,u,w,w*sample(.8,2.15),w*sample(.88,1.68))
      }
    }
  }
  if(start<1973&&start+SLAB>1946){
    // A maintained opening either side of the overhead tramway.
    for(const list of [trees,distant])prune(list,({r})=>abs(r.s-1960)<9.6)
  }
  if(start===2000){
    // A ridge of younger firs behind the headrace.
    for(let i=0;i<19;i++){
      const r=line(2045+rand()*34),h=sample(4.5,10.6)
      trees.push({r,u:sample(24,36),h,w:h*.36,species:i%4,light:sample(.72,1.03),yaw:rand()*PI})
    }
  }
  if(archRow.s>=start&&archRow.s<start+SLAB){
    // Root outcroppings and tufts in the rim, with a much sparser,
    // wind-exposed crest. No extra geometry in the central riding lane.
    for(const [x,y,z,h] of [[-6.3,12.76,.51,5.6],[-4.8,13.4,1.39,3.8],[-3.73,12.39,.46,2.52],
      [1.32,13.98,.46,2.68],[3.35,15.15,-1.27,5.25],[5.16,17.42,.9,3.74]]){
      distant.push({r:line(archRow.s-z),u:x,w:h*.41,h,species:1,yaw:x*2.92,light:1.04,
        root:archPoint(x,y,z),distant:true})
    }
    for(const [x,y,z,h] of [[-16,13.3,1,6],[-12.6,14.4,1.37,8.5],[-10,15,-.4,4.9],
      [7.6,18.3,-1.62,5.4],[10.95,22.6,-.66,7.49],[17.31,18.67,-1.81,10.54],
      [20.1,14.71,-1.14,6.1],[23,14.1,-.75,8.82]]){
      trees.push({r:line(archRow.s-z),u:x,w:h*.35,h,species:Math.floor(rand()*4),yaw:x*1.73,
        light:.97,root:archPoint(x,y,z)})
    }
    for(const [x,y,z,w,h,d] of [[-11.68,4.11,4.15,3.8,7.82,5.17],[-12.41,8.21,6.35,3.42,5.96,2.13],
      [-9.23,1.03,6.37,2.63,2.87,3.24],[-14.28,7.2,6.36,3.86,8.02,4.27],
      [11.81,3.85,7.71,4.15,7.04,5.48],[12.15,12.41,7.11,3.63,6.76,3.55],
      [15.25,8.7,6.9,5.75,7.91,3.84],[9.85,2.72,7.85,2.57,3.14,4.12],
      [8.52,1.26,9.78,1.84,2.61,2.32]]){
      stones.push({r:line(archRow.s-z),u:x,w,h,d,yaw:sample(.31,1),tone:sample(.63,1.11),root:archPoint(x,y,z)})
    }
  }
  if(start===2000||start===2080){
    // The outlet cuts between two banks of dark wet stones. Leave the
    // crown and the centre of the sluice unobstructed.
    for(const list of [trees,plants,signs,stones])prune(list,({r,u,w=0})=>
      abs(u)<8.6&&abs(r.s-raceStation(u))<raceWidth(u)+.43+w||
      u>0&&u<7&&r.s>2073.6&&r.s<2081&&(w>.46||list===signs))
    prune(signs,({r,u,type})=>type==='post'&&abs(r.s-millrace.s)<9&&stones.some(
      b=>b.h>.53&&abs(b.u-u)<b.w*.89&&abs(b.r.s-r.s)<b.d*.87))
    if(start===2080){
      for(const side of [-1,1])for(const direction of [-1,1]){
        let x=direction*(3.28+sample(0,.1))
        while(abs(x)<(direction===1?6.35:5.07)){
          const w=sample(.114,.34)*Math.min(1,(abs(x)-2.89)*1.41),h=w*sample(.86,1.64)
          const end=side*(1.09+sample(0,.42)),root=racePoint(x,end)
          const r=line(raceStation(x)+end*raceWidth(x))
          root[1]-=h*.51
          stones.push({r,u:x,w,h,d:w*1.52,yaw:sample(-.5,1.55),tone:sample(.4,.83),root})
          x+=direction*sample(.18,.46)
        }
      }
      // Damp hollows on either side of the trough collect low clumps
      // of grass. Keep a clean sightline to the water from both banks.
      for(const side of [-1,1])for(const x of [4.67,6.16,7.77,9.12]){
        const centre=raceStation(x)+side*(raceWidth(x)+sample(.84,1.76))
        for(let i=0;i<5;i++){
          const r=line(centre+sample(-.37,.37)),u=x+sample(-.44,.44)
          const h=sample(.15,.43)*(x>7?1.38:.92)
          plants.push({r,u,w:h*sample(1.64,2.1),h,type:i%3===0?3:1,
            yaw:r.a+sample(-1.3,1.3),light:sample(.57,.98)})
        }
      }
    }
  }
  if(start>=1120&&start<1440)shoreStones(start,stones)
  return {trees,stones,plants,signs,distant}
}
// Trace the contour of the actual bank. Gravel collects in patches along
// the stepped shelves, with larger slabs on the exposed tips of the spurs.
function shoreStones(start,stones){
  const rng=random(start+8147)
  for(let s=start+rng()*1.7;s<start+SLAB;s+=.57+1.4*rng()){
    if(s<1160||s>1402)continue
    const r=line(s)
    if(sin(s*.49)+cos(s*.147)+rng()<.1)continue
    let a=lakeRim(s),b=a+.68
    while(b<23&&shoulder(r,-b)[1]>LAKE_Y){a=b;b+=.68}
    if(b>=23)continue
    for(let i=0;i<5;i++){
      const mid=(a+b)*.5
      if(shoulder(r,-mid)[1]>LAKE_Y)a=mid
      else b=mid
    }
    const size=.21+.71*rng()**1.45
    for(let i=0,n=2+Math.floor(rng()*4);i<n;i++){
      const w=i?size*(.15+.54*rng()):size
      const d=w*(.72+1.22*rng()),h=w*(.33+.53*rng())
      const u=-b+(rng()-.46)*w*.96
      const row=i?line(s+(rng()-.5)*2.1):r
      if(-u<row.w+w+.42)continue
      const y=shoulder(row,u)[1]-LAKE_Y
      if(y<-.78*h||y>h+.14)continue
      stones.push({r:row,u,w,h,d,yaw:row.a+1.44*rng()-.72,tone:.58+.53*rng()})
    }
  }
  // Walk both sides of offshore outcrops. Root the broken slabs in the
  // same bed sampled for contact shading, including the back of the islet.
  for(let s=start+rng()*2;s<start+SLAB;s+=s>1364&&s<1384?.72+rng()*.73:3.2+rng()*3.8){
    if(s<1160||s>1402)continue
    const r=line(s)
    let dry=shoulder(r,-38)[1]>LAKE_Y
    for(let d=40;d<=172;d+=2){
      const [x,y,z]=shoulder(r,-d)
      if(dry===(y>LAKE_Y))continue
      dry=!dry
      if(x> -64&&z< -1225||sin(x*.58-z*.22)+rng()<-.51)continue
      let a=d-2,b=d
      for(let j=0;j<6;j++){
        const mid=(a+b)*.5
        if((shoulder(r,-mid)[1]>LAKE_Y)===dry)b=mid
        else a=mid
      }
      const scale=.57+1.37*rng()**1.4
      const angle=.76+.65*sin(x*.13-z*.18)
      for(let i=0,n=2+Math.floor(2*rng());i<n;i++){
        const w=i?scale*(.29+.44*rng()):scale,h=w*(.46+.47*rng())
        const row=i?line(s+(rng()-.5)*scale*1.72):r
        const u=-b+(rng()-.53)*w*(i?1.54:.71)
        const gap=shoulder(row,u)[1]-LAKE_Y
        if(gap<-.61*h||gap>h+.73)continue
        stones.push({r:row,u,w,h,d:w*(.79+1.07*rng()),yaw:angle+.62*rng(),tone:.55+.56*rng()})
      }
    }
  }
}
// Each 80 m strip occupies a 192x656 tile, with eight texels of end padding.
export function shadeUV(slab,station,offset){
  const id=1+slab/SLAB,tx=id%TILES_X,ty=Math.floor(id/TILES_X)
  const d=abs(offset)
  const u=(96+Math.sign(offset)*(d<=8.25?d*8:66+Math.min(29.5,(d-8.25)*30/27.75)))/192
  return [(tx+u)/TILES_X,1-(ty+(1+station-slab)/82)/TILES_Y]
}
export function lightAt(lightMap,s,u){
  const [x,y]=shadeUV(Math.floor(s/SLAB)*SLAB,s,u)
  const col=Math.floor(x*LIGHT_W),row=Math.floor((1-y)*LIGHT_H)
  const light=lightMap[(col+LIGHT_W*row)*4]/255
  if(s>GALLERY[0]-3&&s<GALLERY[1]+3)return light*Math.min(1,galleryLight(line(s),u))
  return light
}
