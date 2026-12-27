import {clamp,damp} from './course.js'
const {abs,max,min}=Math
export const TIRE_RADIUS=.355
// Fork yaw and angular momentum are fixed-step quantities. An airborne front
// wheel freewheels until the rider applies the brake or touches the terrain.
export function steerFork(p,dt){
  const turn=clamp(p.turn,-1,1)
  const target=p.steer*(.287-.105*clamp(p.v/31))+turn*.101
  p.fork=damp(p.fork,clamp(target,-.32,.32),p.grounded?17:9,dt)
  if(p.grounded)p.spinRate=p.v/TIRE_RADIUS
  else p.spinRate=max(0,p.spinRate-(.58+p.brake*82)*dt)
  p.spin=(p.spin+p.spinRate*dt)%(Math.PI*2)
}
export function steeringPose(p,calm=1,bob=0){
  const angle=p.fork*53-p.roll*1.94*calm
  const lateral=p.fork*.084-p.roll*.008*calm
  const rise=(p.pitch*7*calm+bob)*.01
  return [lateral,rise,angle]
}
export function frameScale(aspect,home){
  const wide=aspect>.542
  const width=aspect*(home?1.22:wide?1.1:1.15)
  return {width,height:width*977/1610,bottom:home?0:wide?-.07:-.04}
}
