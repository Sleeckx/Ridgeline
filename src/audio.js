import {clamp,smooth,forest} from './course.js'
import {tireMoisture} from './dust.js'
import {FALLS,fallsSound,wetZone} from './basin.js'
const tracks=['woods','idle','motor','high','wind','wheels','gravel','falls']
const impacts=['spray','touchdown']

// Sample after every fixed step. A fast rider can clear a narrow pocket
// between display frames. The rear tyre shares the front tyre's splash.
export function contacts(emit){
  let riding=null,wet=false,air=false,lastSplash=-1,previous=-1
  return p=>{
    const now=p.time+(p.coast?.age||0)
    if(riding!==p||now<previous||p.resetTime){
      riding=p;wet=false;air=false;lastSplash=-1
    }
    previous=now
    if(p.resetTime)return
    const landing=air&&p.grounded
    air=!p.grounded
    if(air){wet=false;return}
    if(landing&&p.land>.085){
      emit('touchdown',.13+.59*Math.sqrt(p.land),1.16-.24*p.land,.052*p.roll)
    }
    let water=0
    if(p.v>2.2&&!p.departure&&(Math.abs(p.u)>.4||wetZone(p.s)>.03)){
      const front=tireMoisture(p.s+.72,p.u).puddle
      const rear=tireMoisture(p.s-.72,p.u).puddle
      water=Math.max(front,rear)
    }
    if(!wet&&water>.32&&now-lastSplash>.39){
      const pace=smooth(2,34,p.v)
      emit('spray',(.27+.5*pace)*(.7+.3*water),.83+.43*pace,clamp(.06*p.u,-.2,.2))
      lastSplash=now
    }
    if(water>.32)wet=true
    if(water<.09)wet=false
  }
}
export class Mix{
  constructor(){
    this.fx={};this.ctx=null
    this.buffers={};this.active=new Set()
    this.contact=contacts((...args)=>this.cue(...args))
  }
  start(){
    if(!('AudioContext' in window))return
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
      this.out=ctx.createGain();this.out.gain.value=0
      const limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-7;limit.ratio.value=7;limit.attack.value=.002;limit.release.value=.13;limit.knee.value=6
      this.out.connect(limit).connect(ctx.destination)
      for(const name of [...tracks,...impacts])this.play(name)
    }
    this.ctx.resume().catch(()=>{})
  }
  async play(name){
    try{
      const ctx=this.ctx
      const data=await ctx.decodeAudioData(await (await fetch('./audio/'+name+'.ogg')).arrayBuffer())
      if(impacts.includes(name)){this.buffers[name]=data;return}
      const src=ctx.createBufferSource(),gain=ctx.createGain()
      src.buffer=data;src.loop=true;gain.gain.value=0
      const side=name==='falls'?ctx.createStereoPanner():null
      if(side)src.connect(gain).connect(side).connect(this.out)
      else src.connect(gain).connect(this.out)
      src.start()
      this.fx[name]={src,gain,side}
      if(this.last)this.drive(...this.last)
    }catch(e){console.warn('Audio layer unavailable',name,e)}
  }
  cue(name,volume,rate,pan){
    const buffer=this.buffers[name]
    if(!buffer||!this.volume||this.ctx?.state!=='running'||this.active.size>=6)return
    const ctx=this.ctx,src=ctx.createBufferSource(),gain=ctx.createGain(),side=ctx.createStereoPanner()
    src.buffer=buffer
    src.playbackRate.value=rate;gain.gain.value=volume;side.pan.value=pan
    src.connect(gain).connect(side).connect(this.out)
    this.active.add(src)
    src.onended=()=>{this.active.delete(src);src.disconnect();gain.disconnect();side.disconnect()}
    src.start()
  }
  drive(mode,p,enabled){
    if(!this.ctx)return
    this.last=[mode,p,enabled]
    const ctx=this.ctx,t=ctx.currentTime,ride=mode==='race'||mode==='coast',on=ride||mode==='count'
    const vol=enabled&&!document.hidden?.92:0
    if(!ride||!vol)for(const source of this.active)source.stop()
    if(this.volume!==vol){this.out.gain.setTargetAtTime(vol,t,.038);this.volume=vol}
    const set=(name,volume,rate=1)=>{
      const fx=this.fx[name]
      if(!fx)return
      if(Math.abs(volume-(fx.volume??1))>.001){
        fx.gain.gain.setTargetAtTime(volume,t,.056)
        fx.volume=volume
      }
      if(Math.abs(rate-(fx.rate??1))>.001){
        fx.src.playbackRate.setTargetAtTime(rate,t,.031)
        fx.rate=rate
      }
    }
    const rev=ride?p.rpm:1980,rush=ride?clamp(p.v/36):0,load=p.throttle
    const low=1-smooth(2130,3900,rev),top=smooth(5230,7470,rev)
    const power=on?(.48+.25*load)*(p.shift>.06?.62:1)*(p.chase?.92:1):0
    set('idle',low*power*.95,clamp(rev/2240,.82,1.8))
    set('motor',(1-low)*(1-top*.88)*power,clamp(rev/4900,.6,1.69))
    set('high',top*power*.8,clamp(rev/7020,.74,1.38))
    set('woods',on?.07+.19*forest(p.s)+.13*(1-rush):.245)
    if(ride&&Math.abs(p.s-FALLS)<210){
      const [roar,pan]=fallsSound(p)
      set('falls',roar)
      this.fx.falls?.side.pan.setTargetAtTime(pan,t,.07)
    }else set('falls',0)
    set('wind',rush*rush*.39,.68+.58*rush)
    set('wheels',p.grounded?rush*(.39+p.rough*.48+p.land*.7):0,.67+1.06*rush)
    set('gravel',p.grounded?rush*(.23+p.rough*1.08+p.land*.86+.58*p.brake):0,1.13+rush*.7)
  }
  suspend(){this.ctx?.suspend().catch(()=>{})}
}
