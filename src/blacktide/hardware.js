import {pos,line} from '../course.js'

const concrete=[.325,.349,.361],rust=[.41,.108,.028],iron=[.062,.085,.097]
const silver=[.62,.65,.63],amber=[1.43,.388,.013],lemon=[1.17,.71,.12]
const flags=[16,91,144,210,312,404,492,563,682,761,828,903,939,1029,1089,1183,1263,1306,1525,1565,1897,1964,2062,2134,2211,2309,2350,2411,2494]
export const layout={
  flags,
  marker:s=>s%13===4&&(s<1577||s>1882)&&s<2501&&Math.min(...flags.map(f=>Math.abs(s-f)))>2,
  signs:new Map([[86,1],[224,-1],[297,1],[370,-1],[528,1],[610,-1],[671,1],[749,-1],
    [1073,1],[1144,-1],[1282,1],[1409,-1],[1477,1],[1914,1],[2001,-1],[2091,1],[2223,-1],[2293,1]]),
  detail({iron:part},beam,r){
    const s=r.s
    if(s<1580||s>=1880||s%5)return
    for(const side of [-1,1]){
      const P=(d,y,x=0)=>pos(line(s+d),(3.48+x)*side,r.h+y)
      const bar=(a,b,w,h,c,n)=>beam(part,P(...a),P(...b),w,h,c,n)
      // Saw-cut drains between segmented sea defences. Gaps admit wash.
      bar([-.009,-.49],[5.009,-.49],.53,1.05,concrete)
      bar([.08,.114],[4.92,.114],.37,.23,concrete)
      bar([.14,.116,-.19],[1.14,.116,-.19],.029,.184,lemon)
      bar([.58,-.16],[.58,.96],.12,.15,iron)
      bar([.58,.2],[.58,.31],.23,.23,rust)
      bar([.58,.72],[.58,.97],.15,.18,amber)
      bar([.58,.953],[.58,.998],.17,.19,silver)
      if(s%20===0&&s!==1580){
        bar([.58,.89],[.58,2.1],.074,.074,silver,8)
        bar([.58,1.82],[.58,2.25],.158,.158,iron,8)
        bar([.58,1.91],[.58,2.18],.171,.171,amber,12)
      }
      // Two runs of galvanised cable with a shallow continuous sag.
      for(const y of [.48,.67])for(let i=0;i<4;i++){
        const at=k=>[.58+1.25*k,y-.038*Math.sin(k*Math.PI/4),-.027]
        bar(at(i),at(i+1),.033,.033,silver,6)
      }
    }
  }
}
