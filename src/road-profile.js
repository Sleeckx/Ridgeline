// Shared by the course centreline and independent drainage surveys.
function heading(turns,s){
  const k=turns.findIndex(x=>x[0]>s)
  const [a,u]=turns[k-1], [b,v]=turns[k]
  return u+(v-u)*((1-Math.cos(Math.PI*(s-a)/(b-a)))/2)
}
export function roadProfile(turns,s){
  const k=(heading(turns,s+3)-heading(turns,s-3))/6
  return {a:heading(turns,s),k,bank:Math.min(.195,Math.max(-.195,-k*5))}
}
