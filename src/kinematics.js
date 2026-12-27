import * as T from 'three/webgpu'
import {arm,boot,glove,helmet,jersey,pelvis,shin,thigh} from './motocross.js'
import {posePart} from './machine.js'
import {clamp,smooth} from './course.js'
const {abs,min,max,sin,cos,sqrt,exp}=Math
const vec=()=>new T.Vector3(),mat=()=>new T.Matrix4()
const axis=vec(),ortho=vec(),sideX=vec(),sideZ=vec()
const local=mat(),model=mat(),scale=vec(),up=new T.Vector3(0,1,0),quat=new T.Quaternion(),euler=new T.Euler()

// Analytic two-link inverse kinematics. Project the requested bend direction
// onto the plane normal to the shoulder-to-hand (or ankle-to-hip) axis.
export function solveJoint(start,end,pole,upper,lower,out){
  axis.subVectors(end,start)
  const d=max(.00001,axis.length())
  axis.multiplyScalar(1/d)
  const span=min(d,(upper+lower)*.9994)
  const along=(span*span+upper*upper-lower*lower)/(2*span)
  const radius=sqrt(max(0,upper*upper-along*along))
  ortho.copy(pole).addScaledVector(axis,-pole.dot(axis))
  if(ortho.lengthSq()<.0001)ortho.set(1,0,0).addScaledVector(axis,-axis.x)
  return out.copy(start).addScaledVector(axis,along*d/span).addScaledVector(ortho.normalize(),radius)
}
function bone(bike,mesh,start,end,length,leg=false){
  axis.subVectors(end,start)
  const size=axis.length()
  axis.divideScalar(size)
  if(leg){
    // Buckles always face outward, even when the inside foot comes forward.
    sideX.set(1,0,0).addScaledVector(axis,-axis.x).normalize()
    sideZ.crossVectors(sideX,axis)
    local.makeBasis(sideX,axis,sideZ).scale(scale.set(1,size/length,1)).setPosition(start)
  }else{
    quat.setFromUnitVectors(up,axis)
    local.compose(start,quat,scale.set(1,size/length,1))
  }
  posePart(mesh,model.multiplyMatrices(bike,local))
}
function frame(m,pos,rx,ry,rz){
  return m.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ')).setPosition(pos)
}

export function makeRider(add){
  const jerseyMesh=add(jersey()),hipMesh=add(pelvis()),helm=add(helmet())
  const upper=arm(true),fore=arm(false),foot=boot(),hand=glove()
  const limbs=[-1,1].map(side=>({
    side,upper:add(upper),fore:add(fore),glove:add(hand),thigh:add(thigh(side)),shin:add(shin(side)),boot:add(foot),
    shoulder:vec(),elbow:vec(),hand:vec(),hip:vec(),knee:vec(),foot:vec()
  }))
  const pole=vec(),base=vec(),neck=vec()
  const torso=mat(),waist=mat()
  const pivot=vec().set(0,-1.039,-.157)
  function pose(bike,fork,p,pitch,roll){
    const b=p.body,t=p.time+(p.coast?.age||0),speed=smooth(1,19,p.v)
    const breath=.005*sin(t*3.47)+.003*cos(t*5.25)
    const shifting=p.shift>0?sin(Math.PI*p.shift/.16):0
    const load=clamp(b.rise/.15)
    const moving=speed*(.006*sin(p.s*1.25)+.005*sin(p.s*.45+.22))
    const turn=abs(b.twist)
    // Keep the seat under the pelvis. Standing rotates the hips forward,
    // braking moves them towards the rear guard and extends the arms.
    base.set(b.hips+.009*shifting,1.063+b.rise,
      .167-.116*load+.091*p.brake-.092*turn-.038*p.throttle+.038*b.compression)
    frame(waist,base,-b.dip*.35,-.28*b.twist,-.35*b.lean)
    // Both boots constrain the maximum standing height. Leave a small bend
    // in the outside knee, even with full rebound at the crest of a jump.
    let lower=0
    for(const {side:s,hip,foot} of limbs){
      const inside=clamp(s*b.foot),outside=clamp(-s*b.foot)
      hip.set(s*.109,-.006,.002).applyMatrix4(waist)
      foot.set(s*(.182+.143*inside),.462+.033*inside-.01*outside,.08-.372*inside)
      const dy=sqrt(max(.01,.803**2-(hip.x-foot.x)**2-(hip.z-foot.z)**2))
      lower=max(lower,hip.y-foot.y-dy)
    }
    base.y-=lower
    waist.setPosition(base)
    posePart(hipMesh,model.multiplyMatrices(bike,waist))
    const lean=-b.lean+.012*b.leanSpeed+.024*shifting
    const duck=-b.dip-.048*shifting-.093*b.compression+moving
    frame(torso,base,duck,-b.twist,lean)
    torso.multiply(local.makeTranslation(...pivot))
    posePart(jerseyMesh,model.multiplyMatrices(bike,torso))
    neck.set(0,1.676+breath-.044*b.compression,-.185).applyMatrix4(torso)
    // Independent gaze levels the visor and traces the next bend.
    frame(local,neck,b.chin-.041+.18*duck,-b.look-.19*p.fork,-.71*roll-.2*b.lean)
    posePart(helm,model.multiplyMatrices(bike,local))
    for(const limb of limbs){
      const {side:s,shoulder,elbow,hand,hip,knee,foot}=limb
      const inside=clamp(s*b.foot),outside=clamp(-s*b.foot)
      const reach=clamp(s*b.twist,-.45,.45)
      shoulder.set(.207*s,1.425,-.033).applyMatrix4(torso)
      hand.set(s*.362,1.117,-.309).applyMatrix4(fork)
      // The scapula can slide under the sleeve as an arm approaches full
      // reach. Ease into extension to keep the elbow away from a singularity.
      const extension=shoulder.distanceTo(hand)
      if(extension>.548){
        const reach=.548+.029*(1-exp((.548-extension)/.029))
        shoulder.lerp(hand,1-reach/extension)
      }
      const bracing=b.brace*.47+b.compression*.4
      pole.set(s*(1.09-.36*bracing),.33+bracing-.97*reach+.12*load+moving*6,
        .51-.27*b.brace+.39*reach-.27*p.fork*s+.08*sin(t*4.3+s))
      solveJoint(shoulder,hand,pole,.283,.302,elbow)
      bone(bike,limb.upper,shoulder,elbow,.244)
      bone(bike,limb.fore,elbow,hand,.293)
      const flex=s>0?-.41*p.throttle+.18*p.brake:.31*shifting
      frame(local,hand,flex,-p.fork+s*.22,-s*.13)
      posePart(limb.glove,model.multiplyMatrices(bike,local))
      hip.y-=lower
      const kneeOut=.193+.22*b.spread+.21*inside+.06*outside
      pole.set(s*kneeOut,.053,-1)
      solveJoint(foot,hip,pole,.402,.411,knee)
      bone(bike,limb.shin,foot,knee,.397,true)
      bone(bike,limb.thigh,knee,hip,.41,true)
      const shiftFoot=s<0?.29*shifting:-p.brake*.22
      frame(local,foot,shiftFoot+.41*inside-.12*load,-s*(.035+.17*inside),s*inside*.14)
      posePart(limb.boot,model.multiplyMatrices(bike,local))
    }
  }
  return {pose,base,neck,limbs}
}
