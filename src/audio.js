import {route} from './tracks.js'
import {acoustics,createAcoustics,seamImpact,overheadSound,rollerNoise,bankSound} from './acoustics.js'
import {clamp,smooth,damp,forest,onSpan,underRoof,SPAN} from './course.js'
import {tireMoisture,fallsSound,wetZone} from './runtime/index.js'
const tracks=['woods','idle','motor','high','wind','wheels','gravel','falls','wash']
const impacts=['touchdown']
const banks=['landing','timber-wheel']

// The wet layer follows both contact patches. Integrate on the physics
// clock so an entire shallow crossing between two draws is still audible.
export function contacts(emit){
  let riding=null,wet=0,air=false,previous=-1,previousS=-1
  return p=>{
    const now=p.filmTime??(p.time+(p.coast?.age||0))
    if(riding!==p||now<previous||p.resetTime){
      riding=p;wet=0;air=false;previousS=p.s;previous=now-1/120
    }
    const dt=clamp(now-previous,0,.1)
    previous=now
    const from=previousS
    previousS=p.s
    if(p.resetTime)return 0
    const landing=air&&p.grounded
    air=!p.grounded
    if(air||p.departure){wet=0;return 0}
    let water=0
    const sheltered=underRoof(p.s)
    if(!sheltered&&p.v>1&&(route||!onSpan(p.s))&&(Math.abs(p.u)>.4||wetZone(p.s)>.03)){
      const front=tireMoisture(p.s+.72,p.u).puddle
      const rear=tireMoisture(p.s-.72,p.u).puddle
      // The driven wheel displaces more water. One continuous swish
      // bridges their separation, then droplets taper off behind the bike.
      water=clamp(.59*front+.71*rear)*smooth(1,6,p.v)
    }
    wet=sheltered?0:damp(wet,water,water>wet?48:12,dt)
    if(wet<.001)wet=0
    if(landing&&p.land>.085){
      emit('touchdown',(.13+.59*Math.sqrt(p.land))*(1-.67*water),1.16-.24*p.land,.052*p.roll)
    }
    // Check both tyres on the fixed clock. Coasting slowly separates the
    // front and rear knocks, jumping clears the joint without a sound.
    if(!route&&p.v>2&&p.s>from&&p.s-from<2&&p.s>SPAN[0]-1&&p.s<SPAN[1]+1){
      for(const wheel of [.72,-.72]){
        const a=(from+wheel-SPAN[0])/4,b=(p.s+wheel-SPAN[0])/4
        if(b<0||b>=33||Math.floor(a)===Math.floor(b))continue
        const plate=b<1||b>=32
        emit('timber',(plate?.38:.184)*smooth(1,25,p.v)*(wheel<0?1:.72),
          (wheel<0?.85:1.04)+.063*Math.sin(Math.floor(b)*7.2),clamp(.09*p.u,-.31,.31))
      }
    }
    return wet
  }
}
export class Mix{
  constructor(){
    this.fx={};this.ctx=null
    this.buffers={};this.active=new Set()
    this.wet=0
    const sample=contacts((...args)=>this.cue(...args))
    this.contact=p=>{this.wet=sample(p)}
  }
  start(){
    if(!('AudioContext' in window))return
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext({latencyHint:'interactive'})
      this.out=ctx.createGain();this.out.gain.value=0
      const limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-7;limit.ratio.value=7;limit.attack.value=.002;limit.release.value=.13;limit.knee.value=6
      this.out.connect(limit).connect(ctx.destination)
      this.room=createAcoustics(ctx,this.out)
      this.buffers.timber=seamImpact(ctx)
      // A low blade thump from filtered turbulence, synthesised once.
      // No new audio download and no DSP loop on the gameplay thread.
      const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
      const noise=buffer.getChannelData(0)
      let seed=381,low=0,air=0
      const envelope=Float32Array.from({length:1024},(_,i)=>Math.exp(-i*6/1024))
      const wave=Float32Array.from(envelope,(v,i)=>.36*v*Math.sin(i*Math.PI/128))
      for(let i=0;i<noise.length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0
        low+=(seed/2147483648-1-low)*.044
        air+=(low-air)*.011
        const k=Math.floor(i*36864/noise.length)&1023
        noise[i]=(.35+1.95*envelope[k])*(low*.75+air*2)+wave[k]
      }
      for(const [name,data] of [['rotor',buffer],['sheave',rollerNoise(ctx)]]){
        const src=ctx.createBufferSource(),gain=ctx.createGain(),side=ctx.createStereoPanner()
        src.buffer=data;src.loop=true;gain.gain.value=0
        src.connect(gain).connect(side).connect(this.out);src.start()
        this.fx[name]={src,gain,side}
      }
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
      const bank=banks.includes(name)
      const side=bank||name==='falls'||name==='wash'?ctx.createStereoPanner():null
      const output=bank||name==='woods'||name==='wind'||name==='falls'?this.out:this.room.bus
      src.connect(gain)
      if(side)gain.connect(side).connect(output)
      else gain.connect(output)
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
    src.connect(gain).connect(side).connect(this.room.bus)
    this.active.add(src)
    src.onended=()=>{this.active.delete(src);src.disconnect();gain.disconnect();side.disconnect()}
    src.start()
  }
  drive(mode,p,enabled){
    if(!this.ctx)return
    this.last=[mode,p,enabled]
    const ctx=this.ctx,t=ctx.currentTime,ride=mode==='race'||mode==='coast'||mode==='replay',on=ride||mode==='count'
    const vol=enabled&&!document.hidden?.92:0
    if(!ride||!vol)for(const source of this.active)source.stop()
    if(this.volume!==vol){this.out.gain.setTargetAtTime(vol,t,.038);this.volume=vol}
    const lens=p.replay
    const distance=lens?Math.hypot(...lens.eye.map((x,i)=>x-lens.target[i])):0
    const proximity=lens?Math.min(1,5.1/Math.max(1,distance)):1
    const set=(name,volume,rate=1,fade=.056)=>{
      if(lens&&['motor','idle','high','gravel','wash','wheels'].includes(name)){
        volume*=proximity
      }
      const fx=this.fx[name]
      if(!fx)return
      if(Math.abs(volume-(fx.volume??1))>.001){
        fx.gain.gain.setTargetAtTime(volume,t,fade)
        fx.volume=volume
      }
      if(Math.abs(rate-(fx.rate??1))>.001){
        fx.src.playbackRate.setTargetAtTime(rate,t,.031)
        fx.rate=rate
      }
    }
    const room=acoustics(p.s)
    this.room.update(room,on&&enabled)
    const rev=ride?p.rpm:1980,rush=ride?clamp(p.v/36):0,load=p.throttle
    const low=1-smooth(2130,3900,rev),top=smooth(5230,7470,rev)
    const power=on?(.48+.25*load)*(p.shift>.06?.62:1)*(p.chase?.92:1):0
    set('idle',low*power*.95,clamp(rev/2240,.82,1.8))
    set('motor',(1-low)*(1-top*.88)*power,clamp(rev/4900,.6,1.69))
    set('high',top*power*.8,clamp(rev/7020,.74,1.38))
    set('woods',route?0:(on?.07+.19*forest(p.s)+.13*(1-rush):.245)*room.woods)
    const deck=onSpan(p.s),roof=underRoof(p.s),outside=ride||mode==='tour'
    // Queue distant ambiences well after the opening run. Jumping straight
    // into the tour can request either recording at any time.
    if(!route&&outside&&p.s>775&&!this.banksQueued&&this.ctx.decodeAudioData){
      this.banksQueued=true
      for(const name of banks)this.play(name)
    }
    // Rotate the stereo field with the view, leaving the riding heading intact.
    const listener=p.viewYaw?{...p,heading:p.heading+p.viewYaw}:p
    const bank=!route&&outside&&bankSound(listener)
    for(const name of banks){
      set(name,bank?.name===name?bank.gain:0)
      if(bank?.name===name)this.fx[name]?.side.pan.setTargetAtTime(bank.pan,t,.071)
    }
    const above=!route&&outside&&overheadSound(listener)
    for(const name of ['rotor','sheave']){
      if(name===above?.name){
        set(name,above.gain,above.rate)
        this.fx[name].side.pan.setTargetAtTime(above.pan,t,.064)
      }else set(name,0)
    }
    if(outside&&p.s>350){
      const [roar,pan,pitch]=fallsSound(listener)
      set('falls',roar,pitch)
      this.fx.falls?.side.pan.setTargetAtTime(pan,t,.07)
    }else set('falls',0)
    set('wind',room.wind*((route?.082:0)+rush*rush*.39+(mode==='tour'?.12:0)),.68+.58*rush)
    if(!ride||!vol)this.wet=0
    const wet=p.grounded&&(route||!deck)&&!roof?this.wet:0
    set('wash',wet*(.17+.42*rush),wet?.83+.31*rush:1,.019)
    if(wet)this.fx.wash?.side.pan.setTargetAtTime(clamp(.06*p.u,-.2,.2),t,.043)
    set('wheels',p.grounded?rush*(.39+p.rough*.48+p.land*.7)*(deck?1.31:roof?1.14:1)*(1-.51*wet):0,(.67+1.06*rush)*(deck?.63:1))
    set('gravel',p.grounded&&!deck?rush*(.23+p.rough*1.08+p.land*.86+.58*p.brake)*(1-.85*wet):0,1.13+rush*.7)
  }
  suspend(){this.ctx?.suspend().catch(()=>{})}
}
