import {clamp,smooth,forest} from './course.js'
const tracks=['woods','idle','motor','high','wind','wheels','gravel']
export class Mix{
  constructor(){this.fx={};this.ctx=null;this.mode='home'}
  start(){
    if(!('AudioContext' in window))return
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
      this.out=ctx.createGain();this.out.gain.value=0
      const limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-7;limit.ratio.value=7;limit.attack.value=.002;limit.release.value=.13;limit.knee.value=6
      this.out.connect(limit).connect(ctx.destination)
      for(const name of tracks)this.play(name)
    }
    this.ctx.resume().catch(()=>{})
  }
  async play(name){
    try{
      const ctx=this.ctx
      const data=await ctx.decodeAudioData(await (await fetch('./audio/'+name+'.ogg')).arrayBuffer())
      const src=ctx.createBufferSource(),gain=ctx.createGain()
      src.buffer=data;src.loop=true;gain.gain.value=0
      src.connect(gain).connect(this.out);src.start()
      this.fx[name]={src,gain}
      if(this.last)this.drive(...this.last)
    }catch(e){console.warn('Audio layer unavailable',name,e)}
  }
  drive(mode,p,enabled){
    if(!this.ctx)return
    this.last=[mode,p,enabled]
    const ctx=this.ctx,t=ctx.currentTime,ride=mode==='race'||mode==='coast',on=ride||mode==='count'
    const vol=enabled&&!document.hidden?.92:0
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
    const power=on?(.48+.25*load)*(p.shift>.06?.62:1):0
    set('idle',low*power*.95,clamp(rev/2240,.82,1.8))
    set('motor',(1-low)*(1-top*.88)*power,clamp(rev/4900,.6,1.69))
    set('high',top*power*.8,clamp(rev/7020,.74,1.38))
    set('woods',on?.07+.19*forest(p.s)+.13*(1-rush):.245)
    set('wind',rush*rush*.39,.68+.58*rush)
    set('wheels',p.grounded?rush*(.39+p.rough*.48+p.land*1.1):0,.67+1.06*rush)
    set('gravel',p.grounded?rush*(.23+p.rough*1.08+p.land*2.7+.58*p.brake):0,1.13+rush*.7)
  }
  suspend(){this.ctx?.suspend().catch(()=>{})}
}
