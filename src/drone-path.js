import {line,mix,smooth,clamp,LENGTH,verge} from './course.js'
import {track,route} from './tracks.js'
import {shoulder} from './shoulders.js'

const {abs,max,hypot,tanh,atan,PI}=Math
// The longest coast stops 117 m beyond the beam. Leave the drone room
// to lead it by five metres before the wall at the end of the overlook.
const stop=LENGTH+121

// Rider station, lead along the trail, lateral offset, lift and vertical
// field of view. A negative lead trails the rider. Timing the moves to
// landmarks preserves composition under braking and during replay.
const moves=track.moves||[
  // Grid portrait, climb out over Skyline Ridge, then let the bike pass.
  [0,5.6,2.1,3.8,43],[45,9.3,.5,5,44],[72,7.3,-1.7,10,46],
  [99,1,-10,12.7,44],[130,-9,-6.8,9.5,47],[169,-10,-1.2,4.2,41],
  // Skim the first jump, sweep through Upper Timber and pull back to
  // reveal the crossing. Avoid the normal chase boom 5 m behind the bike.
  [214,-8.6,2.1,2.3,41],[291,-14,.4,7.5,44],[356,-9,-2.2,3,38],
  [406,-8.4,1.9,2.2,41],[471,-12,-1.7,5.3,46],[505,-14,.2,6.1,48],
  // Pass through the near tower, crane up over both suspension strands
  // in the sag, then dip through the second tower ahead of the rider.
  [535,-9,.9,4.5,47],[552,-7,-.3,8.6,47],[568,-5,-5.7,13.2,45],
  [584,0,-12.4,15.2,44],[601,6,-5.8,13.2,46],[618,8,-.4,7.6,48],
  [636,7,.8,3.6,44],[691,4.6,2,1.8,51],
  // Lead through the switchbacks. Duck under the timing arch at 800.
  [747,9.7,-1.5,5.8,44],[790,6.4,-.9,1.98,45],[806,5.3,0,1.98,47],
  [854,4.25,2.1,1.8,53],[916,8.7,-1.7,6.2,42],[989,5,1.7,2.7,49],
  [1047,9.8,-1,6.8,45],[1113,4.25,-2.48,2.2,52],[1188,8.7,1.6,4.9,42],
  // Climb the cleared shelf to look down across the lake. Hold the
  // outside of the bend, letting the rider pull ahead into Glacier Falls.
  [1214,9.5,1.8,7.8,46],[1246,9,13,16,54],[1268,-1,18.5,18.8,63],
  [1298,-14,9,15,58],[1328,-20,-2,13,56],[1364,-13,-5,9.5,51],
  [1404,-10,1.7,5.8,43],
  [1429,-8.6,2.1,3.1,41],[1491,-14,.3,7,43],[1558,-9.6,-1.4,3.4,42],
  // Gently slalom inside Echo Gallery, keeping clear of the lamp rail.
  [1586,-8.5,.4,2.35,47],[1605,-9,1,2.4,47],[1647,-11,2.25,3.9,49],
  [1702,-8.3,-2.2,2.15,44],[1757,-10,-.3,3.6,47],[1793,-10,-1,5,44],
  // Larch Valley. Sweep over the water, clear the two flag poles,
  // then fly beneath the tram and parallel to the rapids.
  [1810,-7,-6.8,8.5,46],[1831,0,-9.3,9.3,45],[1884,10,-2.1,8.5,46],
  [1938,8.4,-1.4,4.1,45],[1961,5.1,.7,2.2,47],[2013,4.2,2,1.9,53],
  [2041,7.8,-1.9,5.2,45],[2065,7,-8.5,7.5,44],[2095,0,-12.8,8,47],
  [2127,-8.7,-8.5,7.4,44],[2165,-10,-1.5,5.5,47],[2184,-8,-3.3,6.2,48],
  [2206,0,-8,7,44],[2239,9,-1.4,4.6,44],
  // Thread Stone Arch then look back through the finish beam.
  [2252,6.7,.3,2.9,45],[2282,4.65,2.33,2.4,52],[2343,10,-1.2,5.8,42],
  [2390,6.1,-.8,2.5,44],[2405,6.8,.4,2.2,46],[2456,10,2.1,5.7,43],
  [2513,5.3,-1.1,2.6,48],[stop,5,-1,3.1,46]
]

// Monotone cubic Hermite interpolation: continuous velocity through each
// cue with no overshoot into the walls, gantries or overhead cables.
const slopes=moves.map((row,i)=>row.map((x,j)=>{
  const a=moves[i-1],b=moves[i+1]
  if(!a||!b)return 0
  const l=(x-a[j])/(row[0]-a[0]),r=(b[j]-x)/(b[0]-row[0])
  return l*r>0?2*l*r/(l+r):0
}))
function cue(s){
  let i=0
  while(i<moves.length-2&&s>moves[i+1][0])i++
  const a=moves[i],b=moves[i+1],h=b[0]-a[0],t=clamp((s-a[0])/h)
  const k=t*t*(3-2*t)
  return [1,2,3,4].map(j=>mix(a[j],b[j],k)+h*t*(1-t)*((1-t)*slopes[i][j]-t*slopes[i+1][j]))
}

// Ramp smoothly into a longer lens for selected close-ups. The middle
// third of each interval holds the same apparent size as the bike moves.
const [wideIn,wideStart,wideEnd,wideOut]=track.revealWindow||[1210,1255,1328,1402]
const portraits=track.portraits||[[0,37],[214,49],[691,52],[1113,56],[1429,43],[1702,49],[2013,49],[2282,42],[2400,39]]

// Smooth the road profile in space. Never feed suspension shake, fork yaw
// or sudden steering corrections back into the camera's flight path.
const grade=s=>(line(s-7).h+2*line(s-3.5).h+3*line(s).h+2*line(s+3.5).h+line(s+7).h)/9
export function dronePath(p){
  const {s,u,y}=p
  if(!Number.isFinite(s+u+y)||s<0||s>stop||p.departure||p.resetTime>0)return null
  const road=line(s)
  if(abs(u)>road.w+1.6)return null
  const x=p.flight?.x??road.x+road.c*u,z=p.flight?.z??road.z+road.n*u
  const [lead,side,lift,lens]=cue(s),q=line(s+lead)
  const narrow=1-smooth(.6,2.5,abs(side))
  let cross=side+.94*tanh(.54*u)*narrow
  // The bike may be right against the cable on the outside of the orbit.
  // Tighten that arc to preserve a clear line of sight over the main span.
  if(!route&&s>540&&s<624)cross*=1-.54*smooth(.3,3.2,-u)*smooth(1,5,-side)
  const ex=q.x+q.c*cross,ez=q.z+q.n*cross
  const planar=hypot(ex-x,ez-z)
  const base=grade(s)
  const air=clamp(y-base-road.bank*u,0,4)
  const ground=route?verge(q,cross):shoulder(q,cross)[1]
  const ey=max(ground+1.23,mix(base,grade(s+lead),.61)+lift+.28*air)
  const range=hypot(planar,ey-y-1)
  if(!(range>=3&&planar>1.3))return null
  // Leave some space in front of the wheels on broadside passes and bias
  // the horizon upwards on wides. The gimbal follows the true flight point.
  const wide=smooth(6,17,range)
  const drift=(.1+.96*wide)*smooth(1,8,abs(side))
  const aim=mix(y,base+road.bank*u,.43*(1-smooth(.2,1.1,air)))
  const reveal=smooth(wideIn,wideStart,s)*(1-smooth(wideEnd,wideOut,s))
  let close=0
  for(const [at,radius] of portraits)close=max(close,1-smooth(.26,1,abs(s-at)/radius))
  // A low front wheel projects larger than the helmet on a short lens.
  // Leave the tyre a little more room at the bottom of the frame.
  const near=1-smooth(5.6,8,range)
  const height=mix(1.04+.76*wide+range*.24*reveal,.925-.115*near,close)
  const target=[x+road.n*drift,aim+height,z-road.c*drift]
  const bank=clamp(-1.26*road.k+.002*cross,-.062,.062)
  const tight=360/PI*atan((1.69+.08*near)/range)
  const fov=mix(max(lens,tight),tight,close)
  return {eye:[ex,ey,ez],target,bank,fov}
}
