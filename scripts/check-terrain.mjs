import assert from 'node:assert/strict'

// Each pack binds its survey at import time, just as in the render worker.
const id=process.argv[2]
globalThis.location={search:'?track='+encodeURIComponent(id)}
const {track}=await import('../src/tracks.js')
assert.ok(track.id===id&&track.load,'Expected a registered course pack ID')
const {terrain}=await track.load()
assert.equal(typeof terrain,'function',id+' must export its terrain builder')
const {Group,DataTexture}=await import('../src/runtime/model-lib.js')
const {LENGTH}=await import('../src/course.js')
const assets={}
for(const [i,name] of [...(track.textures??[]),...(track.gpuTextures??[])].entries()){
  assets[name]=new DataTexture(new Uint8Array([31,i,97,255]),1,1)
}
const {sections}=terrain(new Group(),assets)
assert.ok(sections?.length&&sections[0].a<=0&&sections.at(-1).b>=LENGTH,'Missing course coverage')

// The first and last rows of a ribbon contribute normals only.
function grid(mesh){
  const {attributes:attrs,userData:{columns:n}}=mesh.geometry
  const rows=attrs.position.count/n-2
  assert.ok(Number.isInteger(n)&&n>=2&&Number.isInteger(rows)&&rows>=2,'Invalid terrain grid')
  return {attrs,n,rows,mat:mesh.material,hard:mesh.userData.hardEdge===true}
}

function seam(a,b,label,hard,along=false){
  const keys=['position']
  if(!hard){
    for(const key of ['map','bumpMap']){
      assert.ok(a.mat[key]?.image===b.mat[key]?.image,label+' '+key+' image')
    }
    for(const key of ['roughness','bumpScale'])assert.equal(a.mat[key],b.mat[key],label+' '+key)
    keys.push('normal','color','uv')
    if(along)for(const key of ['uv1','uv2','surfaceMix']){
      if(a.attrs[key]||b.attrs[key])keys.push(key)
    }
  }
  return (i,j)=>{
    for(const key of keys){
      const x=a.attrs[key],y=b.attrs[key]
      if(!x||!y||x.itemSize!==y.itemSize)assert.fail(label+' missing or incompatible '+key)
      for(let c=0;c<x.itemSize;c++){
        const u=x.array[i*x.itemSize+c],v=y.array[j*y.itemSize+c]
        if(!(Math.abs(u-v)<=1e-5))assert.fail(label+' '+key+' at vertices '+i+'/'+j+' differs by '+(u-v))
      }
    }
  }
}

function checkFade({attrs:{surfaceMix:mix,uv1},n,rows},label){
  assert.equal(mix?.itemSize,2,label+' needs two blend channels')
  assert.equal(uv1?.itemSize,2,label+' needs a trail chart')
  for(let row=1;row<=rows;row++){
    const first=row*n,last=first+n-1
    assert.ok(uv1.getX(first)===0&&uv1.getX(last)===1,label+' invalid trail width')
    for(const dir of [1,-1]){
      const edge=dir===1?first:last
      assert.ok(mix.getX(edge)===0&&mix.getY(edge)===0,label+' blend reaches bank at row '+row)
      let albedo=false,film=false
      for(let k=1;k<n/2;k++){
        const i=edge+dir*k,x=mix.getX(i),y=mix.getY(i)
        if(!(x>=0&&x<=1&&y>=0&&y<=1))assert.fail(label+' invalid mix at '+i)
        albedo||=x>0&&x<1
        film||=y>0&&y<1
      }
      if(!albedo||!film)assert.fail(label+' abrupt blend at row '+row+' side '+dir)
    }
  }
}

let previous,end,soft=0
for(const {a,b,lane,banks} of sections){
  assert.ok(b>a&&(end===undefined||a===end),'Invalid terrain interval at '+a)
  assert.equal(banks.length,2,'Both banks are required at '+a)
  const strips=[lane,...banks].map(grid),[road,left,right]=strips
  assert.ok(left.rows===road.rows&&right.rows===road.rows,'Mismatched bank rows at '+a)
  if(!road.hard){
    checkFade(road,'Lane at '+a)
    soft++
  }
  const leftEdge=seam(road,left,'Left bank at '+a,road.hard)
  const rightEdge=seam(road,right,'Right bank at '+a,road.hard)
  for(let j=1;j<=road.rows;j++){
    leftEdge(j*road.n,(j+1)*left.n-1)
    rightEdge((j+1)*road.n-1,j*right.n)
  }
  if(previous)strips.forEach((next,i)=>{
    const prev=previous[i],label=['Lane','Left bank','Right bank'][i]+' join at '+a
    assert.equal(prev.n,next.n,label+' width')
    const match=seam(prev,next,label,i===0&&prev.hard!==next.hard,true)
    for(let k=0;k<next.n;k++)match(prev.rows*prev.n+k,next.n+k)
  })
  previous=strips;end=b
}
assert.ok(soft,'No natural road edges tested')
console.log(id+' passed terrain checks across '+sections.length+' sections')
