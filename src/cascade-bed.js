// The main terrain reduces the far shoulder before meeting the valley
// mesh. Give each waterfall a continuous outcrop at its surveyed crest,
// independent of the shoulder LOD. Cross-sections run from the upstream
// channel to the lip, then down into solid rock behind the free fall.
export function cascadeBed(batch,fall,point,smooth){
  const {sin,cos,abs,min,max}=Math
  const depth=min(26,fall.h*.8), half=fall.width*.5
  const scale=min(1,fall.h/18)
  const rows=[[-10,1.3],[-6,1.05],[-3,.47],[-1.6,.24],[-.65,-.04],
    [-.16,-.21],[.23,-.52],[.39,-1.36],[.62,-2.33],[.45,-4.4],
    [.88,-7.2],[1.26,-11.2],[1.74,-17],[.4,-26],[-5,-31]]
  const columns=Math.ceil(12+half*5)
  for(let j=0;j<rows.length;j++){
    const [advance,y]=rows[j]
    for(let i=0;i<=columns;i++){
      const u=2*i/columns-1, across=u*(half+5.8), rim=smooth(half*.78,half+1.4,abs(across))
      const seam=sin(.91*across+fall.s)+.45*sin(2.84*across+1.2)+.32*cos(across*4.8+.6*j)
      const shoulder=rim*(1-smooth(half+1.7,half+5.8,abs(across)))
      const retreat=smooth(.74,1,abs(u))
      const rise=shoulder*(1.94+seam*.71)-retreat*(3.1+.08*depth)
      const jagged=seam*(.12+rim*.43)+.13*sin(3.21*j+across)
      const x=advance*scale + jagged*smooth(0,7,j) - retreat*4.5
      const top=min(0,y)*depth/26+max(0,y)*scale + rise*scale + jagged*scale*.41
      const pos=point(fall,across+rim*.36*sin(j*.92+seam),-top,x)
      const light=(.86+.12*seam+.13*cos(.51*j+across))*(.51+.49*rim)*(.66+.34*smooth(-depth,0,top))
      const k=batch.point(pos,across*.246,(top-x)*.24,[light*.8,light*.83,light*.91])
      if(i&&j)batch.idx.push(k-columns-2,k-columns-1,k,k-columns-2,k,k-1)
    }
  }
}
