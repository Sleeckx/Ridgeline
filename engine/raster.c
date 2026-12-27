/*
 * Ridgeline portable raster backend. Single-sample, perspective-correct textured
 * triangles, depth tested front to back. Uses the same batched meshes as WebGPU.
 * Coordinates are in camera space after the model-view multiply. Clip at z=.15.
 */
typedef unsigned int u32;
typedef unsigned char u8;
typedef struct {float x,y,z,u,v,r,g,b;} Vertex;
typedef struct {float x,y,z,u,v,r,g,b; int clip;} Point;
typedef struct {int w,h;u32* data;} Mip;
typedef struct {int count,repeat,alpha,type;Mip level[14];} Material;
static Material materials[16];
static Point projected[24576];
static float matrix[16],depthFog;
static int W,H;
static float focal,*Z;
static u32 *rgba;
#define API __attribute__((visibility("default")))
#define MAX(a,b) __builtin_fmaxf(a,b)
#define MIN(a,b) __builtin_fminf(a,b)
#define ABS(x) __builtin_fabsf(x)
#define SAT(x) MIN(1.f,MAX(0.f,(x)))
#define NEAR .15f
#define LERP(a,b,s) ((a)+((b)-(a))*(s))
static inline int ceiling(float f){return (int)__builtin_ceilf(f);}
static inline float root(float f){return __builtin_sqrtf(f);}
static inline float frac(float f){return f-__builtin_floorf(f);}
static inline u32 pack(float r,float g,float b){
  return 0xff000000|(u32)MIN(255.f,MAX(0.f,r))|((u32)MIN(255.f,MAX(0.f,g))<<8)|((u32)MIN(255.f,MAX(0.f,b))<<16);
}
API float* camera(void){return matrix;}
API void begin(int w,int h,u32* c,float* z,float f,float density){
  W=w;H=h;rgba=c;Z=z;focal=f;depthFog=density;
  for(int i=0;i<w*h;i++){rgba[i]=0xff965b32;Z[i]=0.f;}
}
API void tex(int id,int level,int w,int h,u32* pixels,int repeat,int alpha,int type){
  Material *m=&materials[id];
  m->count=level+1;m->repeat=repeat;m->alpha=alpha;m->type=type;
  m->level[level]=(Mip){w,h,pixels};
}
static inline u32 bi(u32 a,u32 b,int f){
  u32 x=a&0x00ff00ff,y=b&0x00ff00ff,l=(a>>8)&0x00ff00ff,r=(b>>8)&0x00ff00ff;
  return ((x+(((y-x)*f)>>8))&0x00ff00ff)|(((l+(((r-l)*f)>>8))&0x00ff00ff)<<8);
}
static inline u32 sample(Mip l,float u,float v,int wrap){
  u=(wrap?frac(u):SAT(u))*(l.w-1);v=(wrap?frac(v):SAT(v))*(l.h-1);
  int x=(int)u,y=(int)v;
  u32 *p=l.data+y*l.w+x;
  if(x==l.w-1||y==l.h-1)return *p;
  int fx=(int)((u-x)*256),fy=(int)((v-y)*256);
  return bi(bi(p[0],p[1],fx),bi(p[l.w],p[l.w+1],fx),fy);
}
static inline Point crossPoint(Point a,Point b,float t){
  return (Point){LERP(a.x,b.x,t),LERP(a.y,b.y,t),LERP(a.z,b.z,t),
    LERP(a.u,b.u,t),LERP(a.v,b.v,t),LERP(a.r,b.r,t),LERP(a.g,b.g,t),LERP(a.b,b.b,t),0};
}
static inline void project(Point *p){
  const float iz=1.f/p->z;
  p->x=p->x*iz+W*.5f-.5f;p->y=p->y*iz+H*.5f-.5f;
  p->z=iz;p->u*=iz;p->v*=iz;p->r*=iz;p->g*=iz;p->b*=iz;
}
static void triangle(Point a,Point b,Point c,Material *m){
  if(a.y>b.y){Point t=b;b=a;a=t;}if(b.y>c.y){Point t=c;c=b;b=t;}if(a.y>b.y){Point t=b;b=a;a=t;}
  if(c.y<=0||a.y>=H||c.y-a.y<.0001f)return;
  const float height=c.y-a.y,invh=1.f/height,mid=(b.y-a.y)*invh;
  const float dx=b.x-LERP(a.x,c.x,mid);
  if(ABS(dx)<.0001f)return;
  const float invx=1.f/dx;
  #define GRAD(k) const float d##k=(b.k-LERP(a.k,c.k,mid))*invx
  GRAD(z);GRAD(u);GRAD(v);GRAD(r);GRAD(g);GRAD(b);
  #undef GRAD
  float xm=(c.x-a.x)*invh;
  float uz=(c.u-a.u)*invh-du*xm, vz=(c.v-a.v)*invh-dv*xm, zz=(c.z-a.z)*invh-dz*xm;
  float az=1.f/(a.z+b.z+c.z),u0=(a.u+b.u+c.u)*az,v0=(a.v+b.v+c.v)*az;
  float footprint=MAX((ABS(du-dz*u0)+ABS(uz-zz*u0))*m->level[0].w,(ABS(dv-dz*v0)+ABS(vz-zz*v0))*m->level[0].h)*az*2.7f;
  int lod=0;
  while(footprint>2.0f&&lod<m->count-1){lod++;footprint*=.5f;}
  Mip level=m->level[lod];
  int yStart=ceiling(MAX(0,a.y)),yEnd=ceiling(MIN(H,c.y)),yMid=ceiling(b.y);
  float slope1=(b.x-a.x)/MAX(.00001f,b.y-a.y),slope2=(c.x-b.x)/MAX(.00001f,c.y-b.y);
  for(int y=yStart;y<yEnd;y++){
    float s=(y-a.y)*invh,xx=LERP(a.x,c.x,s),x2=y<yMid?a.x+(y-a.y)*slope1:b.x+(y-b.y)*slope2;
    int x0=ceiling(MAX(0.f,MIN(x2,xx))),x1=ceiling(MIN(W,MAX(x2,xx)));
    if(x1<=x0)continue;
    float at=x0-xx,iz=LERP(a.z,c.z,s)+at*dz,tu=LERP(a.u,c.u,s)+at*du,tv=LERP(a.v,c.v,s)+at*dv;
    float red=LERP(a.r,c.r,s)+at*dr,green=LERP(a.g,c.g,s)+at*dg,blue=LERP(a.b,c.b,s)+at*db;
    for(int i=y*W+x0,last=y*W+x1;i<last;i++,iz+=dz,tu+=du,tv+=dv,red+=dr,green+=dg,blue+=db){
      if(iz<=Z[i])continue;
      float z=1.f/iz,u=tu*z,v=tv*z;
      u32 rgb=level.data?sample(level,u,v,m->repeat):0xffffffff;
      if(m->alpha&&(rgb>>24)<104)continue;
      if(m->type==1){rgba[i]=rgb;Z[i]=iz;continue;}
      float R=(rgb&255),G=((rgb>>8)&255),B=((rgb>>16)&255);
      if(m->type==2){
        float shade=(1.f-(sample(materials[15].level[0],u*.51f,v*.081f,1)&255)*.00392157f)*blue*z;
        float value=red*z;
        R*=value*(1.045f-.51f*shade);G*=value*(1.014f-.42f*shade);B*=value*(1.015f-.32f*shade);
      }else{ R*=red*z;G*=green*z;B*=blue*z; }
      float dist=z*depthFog,q=dist*dist;
      float mist=1.f-1.f/(1.f+q+.64f*q*q);
      rgba[i]=pack(LERP(R,181,mist),LERP(G,192,mist),LERP(B,199,mist));Z[i]=iz;
    }
  }
}
static void clipped(Point a,Point b,Point c,Material *m){
  Point in[4]={a,b,c,a},out[4];int n=0;
  for(int j=0;j<3;j++){
    Point x=in[j],y=in[j+1];
    if(x.z>=NEAR)out[n++]=x;
    if((x.z<NEAR)!=(y.z<NEAR))out[n++]=crossPoint(x,y,(NEAR-x.z)/(y.z-x.z));
  }
  for(int j=0;j<n;j++)project(out+j);
  if(n>2)triangle(out[0],out[1],out[2],m);
  if(n>3)triangle(out[0],out[2],out[3],m);
}
API void batch(Vertex* verts,int count,u32* index,int total,int material){
  if(count>24576)return;
  Material *m=materials+material;
  for(int i=0;i<count;i++){
    Vertex a=verts[i];
    float x=(a.x*matrix[0]+a.y*matrix[4]+a.z*matrix[8]+matrix[12])*focal;
    float y=-(a.x*matrix[1]+a.y*matrix[5]+a.z*matrix[9]+matrix[13])*focal;
    float z=-(a.x*matrix[2]+a.y*matrix[6]+a.z*matrix[10]+matrix[14]);
    float hw=W*.5f*z,hh=H*.5f*z;
    int clip=(x < -hw)|((x > hw)<<1)|((y < -hh)<<2)|((y > hh)<<3)|((z < NEAR)<<4);
    Point *p=projected+i;
    *p=(Point){x,y,z,a.u,a.v,a.r,a.g,a.b,clip};
    if(z>=NEAR&&m->type==3)p->clip|=(z>110.f)<<5;
  }
  for(int j=0;j<total;j+=3){
    Point a=projected[index[j]],b=projected[index[j+1]],c=projected[index[j+2]];
    if(a.clip&b.clip&c.clip)continue;
    if((a.clip|b.clip|c.clip)&16)clipped(a,b,c,m);
    else{project(&a);project(&b);project(&c);triangle(a,b,c,m);}
  }
}
