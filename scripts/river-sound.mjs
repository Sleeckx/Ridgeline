// A slow mill wheel and quiet water at the landing. Keep each sound
// mono so the game can place it at the matching point in world space.
import {execFileSync} from 'node:child_process'
const rate=48000,format=['-f','f32le','-ac','1','-ar',String(rate)]
function loop(name,seconds,overlap,gain,cut){
  const decoded=execFileSync('ffmpeg',['-v','error','-i','assets/'+name+'.wav',
    '-af','highpass=f='+cut+',lowpass=f=11400',...format,'-'],{maxBuffer:2*1024*1024})
  const src=new Float32Array(decoded.buffer,decoded.byteOffset,decoded.length/4)
  const n=Math.round(seconds*rate),length=Math.round(overlap*rate)
  if(n+length>src.length)throw Error('Short source recording '+name)
  const out=new Float32Array(n)
  for(let i=0;i<n;i++){
    const t=Math.PI*.5*Math.min(i/length,1)
    const mixed=src[i]*Math.sin(t)+(i<length?src[i+n]*Math.cos(t):0)
    out[i]=.62*Math.tanh(gain*mixed/.62)
  }
  execFileSync('ffmpeg',['-v','error',...format,'-i','-','-bitexact','-c:a','libopus',
    '-b:a','56k','-y','dist/audio/'+name+'.ogg'],{input:Buffer.from(out.buffer)})
}
// Eight paddles per loop. Crossfade between two quiet natural gaps.
loop('timber-wheel',6.4,.221,8.35,157)
loop('landing',6.46,.95,128,100)
