// Rebuild the in-game water loop from the two swells in the source take.
// Requires ffmpeg with libopus. Only dist/audio/wash.ogg ships to the phone.
import {execFileSync} from 'node:child_process'
const sr=48000,format=['-f','f32le','-ac','2','-ar',String(sr)]
const decoded=execFileSync('ffmpeg',['-v','error','-i','assets/tyre-water.wav',
  '-af','highpass=f=340,lowpass=f=10600',...format,'-'],{maxBuffer:4*1024*1024})
const src=new Float32Array(decoded.buffer,decoded.byteOffset,decoded.length/4)
const part=Math.round(1.47*sr),overlap=Math.round(.32*sr)
const count=2*part,loop=new Float32Array(count*2)
for(const [i,t] of [.64,3.39].entries()){
  const start=Math.round(t*sr)
  for(let n=0;n<part+overlap;n++){
    const mix=Math.sin(Math.PI*.5*Math.min(1,n/overlap,(part+overlap-n)/overlap))
    const frame=(i*part+n)%count
    for(let k=0;k<2;k++)loop[frame*2+k]+=src[(start+n)*2+k]*mix
  }
}
// Match the short-term power across the loop, preserving the texture of
// individual drops. Link channels and wrap the window at the join.
const half=sr*.044,output=new Float32Array(loop.length)
function power(n){
  const i=(n+count)%count*2
  return .5*(loop[i]**2+loop[i+1]**2)
}
let energy=0
for(let n=-half;n<half;n++)energy+=power(n)
for(let n=0;n<count;n++){
  const gain=.147/Math.sqrt(.000052+energy/(2*half))
  for(let k=0;k<2;k++)output[n*2+k]=.82*Math.tanh(gain*loop[n*2+k]/.82)
  energy+=power(n+half)-power(n-half)
}
execFileSync('ffmpeg',['-v','error',...format,'-i','-','-bitexact','-c:a','libopus',
  '-b:a','104k','-y','dist/audio/wash.ogg'],{input:Buffer.from(output.buffer)})
