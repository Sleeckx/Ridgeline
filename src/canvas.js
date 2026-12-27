export function surface(w=1,h=1){
  if(typeof document==='undefined')return new OffscreenCanvas(w,h)
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
