// Orthographic light-space silhouette. Only the small articulated rider and
// bike enter this pass. At 43 texels/m the map resolves tread and wheel gaps.
// Receivers are the actual banked, rutted road points in world coordinates.
typedef struct {float u,v;} ShadowVertex;
static ShadowVertex rideVerts[28672];
static u8 rideMask[128*128];
static Vec rideX,rideY;
static inline ShadowVertex rideCoord(float x,float y,float z){
  return (ShadowVertex){64+rideX.x*x+rideX.z*z,64+rideY.x*x+rideY.y*y+rideY.z*z};
}
static void resetRideLight(void){
  if(env[615]<=0)return;
  for(int i=0;i<128*128;i++)rideMask[i]=0;
  float axis=root(square(env[6])+square(env[8])),k=43.f/axis;
  rideX=(Vec){-env[8]*k,0,env[6]*k};
  rideY=(Vec){-env[6]*env[7]*k,43.f*axis,-env[8]*env[7]*k};
}
static inline void cover(ShadowVertex a,ShadowVertex b,ShadowVertex c){
  if((b.u-a.u)*(c.v-a.v)-(c.u-a.u)*(b.v-a.v)<.028f)return;
  if(a.v>b.v){ShadowVertex t=a;a=b;b=t;}
  if(b.v>c.v){ShadowVertex t=b;b=c;c=t;}
  if(a.v>b.v){ShadowVertex t=a;a=b;b=t;}
  int start=(int)MAX(0,ceiling(a.v)),end=(int)MIN(128,ceiling(c.v));
  if(start>=end)return;
  float dx=(c.u-a.u)/(c.v-a.v);
  for(int y=start;y<end;y++){
    ShadowVertex lo=y<b.v?a:b,hi=y<b.v?b:c;
    float x0=lo.u+(hi.u-lo.u)*(y-lo.v)/(hi.v-lo.v);
    float x1=a.u+(y-a.v)*dx;
    int x=(int)MAX(0,ceiling(MIN(x0,x1))),last=(int)MIN(128,ceiling(MAX(x0,x1)));
    for(;x<last;x++)rideMask[128*y+x]=1;
  }
}
static inline float projectedRide(float x,float y,float z){
  ShadowVertex s=rideCoord(x,y,z);
  if(s.u<0||s.u>=127||s.v<0||s.v>=127)return 0;
  int i=(int)s.u,j=(int)s.v;
  const u8 *p=rideMask+(j<<7)+i;
  float a=LERP((float)p[0],(float)p[1],s.u-i);
  float b=LERP((float)p[128],(float)p[129],s.u-i);
  return LERP(a,b,s.v-j);
}
