import {placeName,sector} from './course.js'

const phaseNames=['count','race','coast','replay']
// 25 ms also catches missed 60 Hz callbacks rounded down to 33.2 or 33.3.
const limits=[16.67,25,33.33,50,100]
const worstLimit=12
const round=n=>Number.isFinite(n)?Number(n.toFixed(3)):null

// Each interval ends at a completed frame. Summing intervals excludes
// paused time and avoids bias from averaging individual reciprocal rates.
function stats(intervals){
  const n=intervals.length
  const overMs=Object.fromEntries(limits.map(limit=>[limit,0]))
  let duration=0
  for(const ms of intervals){
    duration+=ms
    for(const limit of limits)if(ms>limit)overMs[limit]++
  }
  intervals.sort((a,b)=>a-b)
  // Linear interpolation between adjacent observations. A single sample
  // has the same value at every percentile. An empty set has no quantile.
  function percentile(p){
    if(!n)return null
    const rank=(n-1)*p,lo=Math.floor(rank),hi=Math.ceil(rank)
    return round(intervals[lo]+(intervals[hi]-intervals[lo])*(rank-lo))
  }
  return {
    samples:n,durationMs:round(duration),averageFps:duration>0?round(n*1000/duration):null,
    p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99),
    maxMs:round(intervals[n-1]),overMs
  }
}

// Called on export. Keep the packed input intact and expand just the most
// expensive frames and their predecessors, including optional diagnostics.
export function summarizeFrames(columns,rows){
  const col=Object.fromEntries(columns.map((name,i)=>[name,i]))
  const phases=new Map(phaseNames.map(phase=>[phase,{intervals:[],worst:[],buckets:new Map()}]))
  function landmark(row){
    const s=row[col.stationM]
    return Number.isFinite(s)?placeName(s,row[col.section]??sector(s))??null:null
  }
  function unpack(row){
    if(!row)return null
    const frame=Object.fromEntries(columns.map((name,i)=>[name,row[i]??null]))
    frame.landmark=landmark(row)
    return frame
  }

  let previous=null
  for(const row of rows){
    const phase=phases.get(row[col.phase])
    if(!phase){previous=null;continue}
    if(previous&&(row[col.segment]!==previous[col.segment]||row[col.phase]!==previous[col.phase]))previous=null
    const ms=row[col.intervalMs]
    if(!Number.isFinite(ms)||ms<0){
      // A segment's first completion establishes the interval baseline.
      // A missing interval later in the segment must not displace it.
      if(Number.isFinite(row[col.workerCompleteMs])||(!previous&&Number.isFinite(row[col.drawMs])))previous=row
      continue
    }
    phase.intervals.push(ms)
    const s=row[col.stationM]
    if(Number.isFinite(s)){
      const fromM=Math.floor(s/50)*50
      let bucket=phase.buckets.get(fromM)
      if(!bucket){
        bucket={fromM,landmarks:new Set(),intervals:[]}
        phase.buckets.set(fromM,bucket)
      }
      const place=landmark(row)
      if(place)bucket.landmarks.add(place)
      bucket.intervals.push(ms)
    }
    const worst=phase.worst
    if(worst.length<worstLimit||ms>worst[worstLimit-1].ms){
      let i=worst.length
      while(i>0&&worst[i-1].ms<ms)i--
      worst.splice(i,0,{ms,row,previous})
      if(worst.length>worstLimit)worst.pop()
    }
    previous=row
  }

  const summary={}
  for(const [name,{intervals,worst,buckets}] of phases){
    summary[name]={
      ...stats(intervals),
      worstFrames:worst.map(({row,previous})=>({...unpack(row),previous:unpack(previous)})),
      by50m:[...buckets.values()].sort((a,b)=>a.fromM-b.fromM).map(bucket=>({
        fromM:bucket.fromM,toM:bucket.fromM+50,landmarks:[...bucket.landmarks],...stats(bucket.intervals)
      }))
    }
  }
  return summary
}
