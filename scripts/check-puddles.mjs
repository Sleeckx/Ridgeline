import assert from 'node:assert/strict'

// Sample the actual contact survey loaded by the game, including legacy
// trails. Find connected patches, independent of start station and lane.
const id=process.argv[2]
globalThis.location={search:'?track='+encodeURIComponent(id)}
const {track}=await import('../src/tracks.js')
assert.equal(track.id,id)
const {line,LENGTH}=await import('../src/course.js')
const {tireMoisture}=await import('../src/runtime/index.js')
const columns=29,step=.25,rows=Math.ceil(LENGTH/step)
const wet=new Uint8Array(rows*columns)
for(let j=0;j<rows;j++){
  const s=j*step,{w}=line(s)
  for(let i=0;i<columns;i++){
    const u=w*(2*i/(columns-1)-1),{puddle}=tireMoisture(s,u)
    assert.ok(puddle>=0&&puddle<=1,'Invalid puddle depth at '+s)
    if(puddle>.05)wet[j*columns+i]=Math.round(255*puddle)
  }
}

const seen=new Map(),visited=new Uint8Array(wet.length)
for(let i=0;i<wet.length;i++){
  if(!wet[i]||visited[i])continue
  const cells=[i]
  visited[i]=1
  for(const p of cells){
    for(const q of [p-columns,p+columns,p-1,p+1]){
      if(!wet[q]||visited[q]||Math.abs(q%columns-p%columns)>1)continue
      cells.push(q)
      visited[q]=1
    }
  }
  // Ignore tiny traces where there are too few samples to tell two
  // silhouettes apart. A dry course is valid without any exceptions.
  if(cells.length<12)continue
  const shape=cells.map(q=>[q-i,wet[q]].join(':')).join(',')
  const station=Math.floor(i/columns)*step
  assert.ok(!seen.has(shape),id+' duplicates a puddle at '+station+' m and '+seen.get(shape)+' m')
  seen.set(shape,station)
}
console.log(id,seen.size,'distinct puddles')
