// Orthographic light-space depth for the articulated rider and motorcycle.
// All distances, including bias, are metres. This pass runs before camera
// clipping, so a hidden/off-screen wheel or shoulder still blocks sunlight.
#ifdef RIDE_MODULE
typedef unsigned int u32;
typedef struct {float x,y,z,u,v,r,g,b,lat,water;} Vertex;
#endif
enum { RIDE_SIZE=256, RIDE_SCALE=72 };
typedef struct { float u,v,d; } LightVertex;
static LightVertex lightPoints[28672];
static float rideDepth[RIDE_SIZE*RIDE_SIZE];
static float sunX,sunY,sunZ,rightX,rightZ,upX,upY,upZ,originX,originY,originZ;

void rideBegin(const float *frame){
  if(frame[615]<=0)return;
  __builtin_memset(rideDepth,0,sizeof(rideDepth));
  originX=frame[608];originY=frame[614]+.91f;originZ=frame[609];
  sunX=frame[6];sunY=frame[7];sunZ=frame[8];
  float h=__builtin_sqrtf(sunX*sunX+sunZ*sunZ);
  rightX=h>1.e-6f?-sunZ/h:1;
  rightZ=h>1.e-6f?sunX/h:0;
  upX=-sunY*rightZ;upY=h;upZ=sunY*rightX;
}
static inline LightVertex rideCoord(float x,float y,float z){
  x-=originX;y-=originY;z-=originZ;
  // Positive depth grows toward the sun. Zero is reserved for empty sky.
  return (LightVertex){128+RIDE_SCALE*(x*rightX+z*rightZ),
    128+RIDE_SCALE*(x*upX+y*upY+z*upZ),4+x*sunX+y*sunY+z*sunZ};
}
static inline float low(float a,float b){return a<b?a:b;}
static inline float high(float a,float b){return a>b?a:b;}
void rideCast(const Vertex *vertices,int count,const u32 *index,int total,const float *m){
  for(int i=0;i<count;i++){
    const Vertex p=vertices[i];
    lightPoints[i]=rideCoord(p.x*m[0]+p.y*m[4]+p.z*m[8]+m[12],
      p.x*m[1]+p.y*m[5]+p.z*m[9]+m[13],p.x*m[2]+p.y*m[6]+p.z*m[10]+m[14]);
  }
  for(int i=0;i<total;i+=3){
    LightVertex a=lightPoints[index[i]],b=lightPoints[index[i+1]],c=lightPoints[index[i+2]];
    int x0=(int)__builtin_ceilf(high(0,low(a.u,low(b.u,c.u))));
    int x1=(int)__builtin_floorf(low(RIDE_SIZE-1,high(a.u,high(b.u,c.u))));
    if(x1<x0)continue;
    int y0=(int)__builtin_ceilf(high(0,low(a.v,low(b.v,c.v))));
    int y1=(int)__builtin_floorf(low(RIDE_SIZE-1,high(a.v,high(b.v,c.v))));
    if(y1<y0)continue;
    float det=(b.u-a.u)*(c.v-a.v)-(c.u-a.u)*(b.v-a.v);
    if(__builtin_fabsf(det)<1.e-5f)continue;
    float ux=(c.v-a.v)/det,uy=(a.u-c.u)/det,vx=(a.v-b.v)/det,vy=(b.u-a.u)/det;
    for(int y=y0;y<=y1;y++){
      float *row=rideDepth+y*RIDE_SIZE;
      for(int x=x0;x<=x1;x++){
        float u=(x-a.u)*ux+(y-a.v)*uy,v=(x-a.u)*vx+(y-a.v)*vy;
        if(u>=-.00001f && v>=-.00001f && u+v<=1.00001f)
          row[x]=high(row[x],a.d+u*(b.d-a.d)+v*(c.d-a.d));
      }
    }
  }
}

// Compare depth *before* filtering. Blend adjacent taps at the fractional
// texel offset so a moving slat doesn't snap at the shadow boundary.
static inline float compareRow(const float *p,float d,float t){
  return (p[0]>d)*(1-t)+(p[1]>d)*(4-3*t)+(p[2]>d)*(7-3*t)+(p[3]>d)*(8-t)
        +(p[4]>d)*(7+t)+(p[5]>d)*(4+3*t)+(p[6]>d)*(1+3*t)+(p[7]>d)*t;
}
float rideReceive(float x,float y,float z){
  LightVertex p=rideCoord(x,y,z);
  if(p.u<3||p.u>=RIDE_SIZE-4||p.v<3||p.v>=RIDE_SIZE-4)return 0;
  int i=(int)p.u,j=(int)p.v;
  float t=p.u-i,s=p.v-j,d=high(0,p.d+.002f);
  const float *row=rideDepth+(j-3)*RIDE_SIZE+i-3;
  #define HIT(k) compareRow(row+(k)*RIDE_SIZE,d,t)
  return (HIT(0)*(1-s)+HIT(1)*(4-3*s)+HIT(2)*(7-3*s)+HIT(3)*(8-s)+
          HIT(4)*(7+s)+HIT(5)*(4+3*s)+HIT(6)*(1+3*s)+HIT(7)*s)*(1.f/1024.f);
  #undef HIT
}
