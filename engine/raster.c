/*
 * Ridgeline portable raster backend. Single-sample, perspective-correct textured
 * triangles, depth tested front to back. Uses the same batched meshes as WebGPU.
 * Coordinates are in camera space after the model-view multiply. Clip at z=.15.
 */
typedef unsigned int u32;
typedef unsigned char u8;
typedef struct {float x,y,z,u,v,r,g,b,lat,water;} Vertex;
typedef struct {float x,y,z,u,v,r,g,b,lat,water; int clip;} Point;
typedef struct {int w,h;u32* data;} Mip;
typedef struct {int count,repeat,alpha,type;Mip level[14];} Material;
static Material materials[16];
static Mip mountain;
static Point projected[28672];
static float matrix[16];
static int W,H;
static int spanStart[4096],spanEnd[4096],lastUncovered;
static float localCloud;
static float focal,*Z;
static u32 *rgba;
#define API __attribute__((visibility("default")))
static inline float MAX(float a,float b){return a>b?a:b;}
static inline float MIN(float a,float b){return a<b?a:b;}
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
API void begin(int w,int h,u32* c,float* z,float f){
  W=w;H=h;rgba=c;Z=z;focal=f;
  for(int i=0;i<w*h;i++)Z[i]=0.f;
}
API void tex(int id,int level,int w,int h,u32* pixels,int repeat,int alpha,int type){
  Material *m=&materials[id];
  m->count=level+1;m->repeat=repeat;m->alpha=alpha;m->type=type;
  m->level[level]=(Mip){w,h,pixels};
  if(type==4&&level==0)mountain=m->level[level];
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
#include "atmosphere.h"
#include "surfaces.h"
#include "debris.h"
// Distant geometry is submitted after the props and riding surface. Skip any
// covered run of pixels, including rows entirely hidden by the near surface.
static void skySpans(float bound){
  lastUncovered=H;
  if(H>4096)return;
  lastUncovered=0;
  for(int y=0;y<H;y++){
    int i=y*W,x=0,e=W;
    while(x<e&&Z[i+x]>=bound)x++;
    while(e>x&&Z[i+e-1]>=bound)e--;
    spanStart[y]=x;spanEnd[y]=e;
    if(x<e)lastUncovered=y+1;
  }
}
static inline Point crossPoint(Point a,Point b,float t){
  return (Point){LERP(a.x,b.x,t),LERP(a.y,b.y,t),LERP(a.z,b.z,t),
    LERP(a.u,b.u,t),LERP(a.v,b.v,t),LERP(a.r,b.r,t),LERP(a.g,b.g,t),LERP(a.b,b.b,t),LERP(a.lat,b.lat,t),LERP(a.water,b.water,t),0};
}
static inline void project(Point *p){
  const float iz=1.f/p->z;
  p->x=p->x*iz+W*.5f-.5f;p->y=p->y*iz+H*.5f-.5f;
  p->z=iz;p->u*=iz;p->v*=iz;p->r*=iz;p->g*=iz;p->b*=iz;p->lat*=iz;p->water*=iz;
}
static inline Point eyeSpace(Point p){
  if(p.clip)return p;
  p.z=1.f/p.z;
  p.x=(p.x-W*.5f+.5f)*p.z;p.y=(p.y-H*.5f+.5f)*p.z;
  p.u*=p.z;p.v*=p.z;p.r*=p.z;p.g*=p.z;p.b*=p.z;p.lat*=p.z;p.water*=p.z;
  return p;
}
static void triangle(Point a,Point b,Point c,Material *m){
  if(a.y>b.y){Point t=b;b=a;a=t;}if(b.y>c.y){Point t=c;c=b;b=t;}if(a.y>b.y){Point t=b;b=a;a=t;}
  const int distant=(m->type==4||m->type==5)&&H<=4096;
  const int limit=distant?lastUncovered:H;
  if(c.y<=0||a.y>=limit||c.y-a.y<.0001f)return;
  int yStart=ceiling(MAX(0,a.y)),yEnd=ceiling(MIN(limit,c.y)),yMid=ceiling(b.y);
  if(yEnd<=yStart)return;
  const float height=c.y-a.y,invh=1.f/height,mid=(b.y-a.y)*invh;
  const float dx=b.x-LERP(a.x,c.x,mid);
  if(ABS(dx)<.0001f)return;
  const float invx=1.f/dx;
  #define GRAD(k) const float d##k=(b.k-LERP(a.k,c.k,mid))*invx
  GRAD(z);GRAD(u);GRAD(v);GRAD(r);GRAD(g);GRAD(b);GRAD(lat);GRAD(water);
  #undef GRAD
  float xm=(c.x-a.x)*invh;
  float uz=(c.u-a.u)*invh-du*xm, vz=(c.v-a.v)*invh-dv*xm, zz=(c.z-a.z)*invh-dz*xm;
  float az=1.f/(a.z+b.z+c.z),u0=(a.u+b.u+c.u)*az,v0=(a.v+b.v+c.v)*az;
  float footprint=MAX((ABS(du-dz*u0)+ABS(uz-zz*u0))*m->level[0].w,(ABS(dv-dz*v0)+ABS(vz-zz*v0))*m->level[0].h)*az*2.7f;
  int lod=0;
  while(footprint>2.0f&&lod<m->count-1){lod++;footprint*=.5f;}
  if(m->type==6&&lod>0)lod--;
  Mip level=m->level[lod];

  float slope1=(b.x-a.x)/MAX(.00001f,b.y-a.y),slope2=(c.x-b.x)/MAX(.00001f,c.y-b.y);
  for(int y=yStart;y<yEnd;y++){
    float s=(y-a.y)*invh,xx=LERP(a.x,c.x,s),x2=y<yMid?a.x+(y-a.y)*slope1:b.x+(y-b.y)*slope2;
    int x0=ceiling(MAX(0.f,MIN(x2,xx))),x1=ceiling(MIN(W,MAX(x2,xx)));
    if(distant){
      if(x0<spanStart[y])x0=spanStart[y];
      if(x1>spanEnd[y])x1=spanEnd[y];
    }
    if(x1<=x0)continue;
    float at=x0-xx,iz=LERP(a.z,c.z,s)+at*dz,tu=LERP(a.u,c.u,s)+at*du,tv=LERP(a.v,c.v,s)+at*dv;
    float red=LERP(a.r,c.r,s)+at*dr,green=LERP(a.g,c.g,s)+at*dg,blue=LERP(a.b,c.b,s)+at*db;
    float lat=LERP(a.lat,c.lat,s)+at*dlat,water=LERP(a.water,c.water,s)+at*dwater;
    for(int i=y*W+x0,last=y*W+x1;i<last;i++,iz+=dz,tu+=du,tv+=dv,red+=dr,green+=dg,blue+=db,lat+=dlat,water+=dwater){
      if(iz<=Z[i])continue;
      float z=1.f/iz,u=tu*z,v=tv*z;
      Vec ray=screenRay(i-y*W,y),color;
      if(m->type==2){
        color=dirtColor(level,lod,u,v,lat*z,water*z,red*z,green*z,blue*z,ray,z);
      }else if(m->type==4){
        color=massifColor(level,u,v,ray,z,water*z);
      }else if(m->type==5){
        float h=env[18]+ray.y*z;
        float direct=SAT(blue*z)*localCloud;
        float incline=1-ABS(water*z);
        Vec base=blend(rgb(sample(level,u,v,1)),sampleLevel(13,u*1.64f,v*1.33f,lod),ramp(.1f,.53f,incline-green*z*.076f));
        color=(Vec){base.x*(.47f+direct*.93f),base.y*(.56f+direct*.7f),base.z*(.66f+direct*.48f)};
      }else{
        u32 value=level.data?sample(level,u,v,m->repeat):0xffffffff;
        if(m->alpha&&(value>>24)<(m->type==6?96:m->type==3?74:102))continue;
        color=(Vec){(value&255)*red*z,((value>>8)&255)*green*z,((value>>16)&255)*blue*z};
      }
      color=aerial(color,ray,z);
      rgba[i]=pack(color.x,color.y,color.z);Z[i]=iz;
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
static void drawBatch(Vertex* verts,int count,u32* index,int total,int material,float *model,Vec *normals,Vec tint){
  if(count>28672)return;
  Material *m=materials+material;
  if(m->type==4)skySpans(1.f/220.f);
  if(m->type==5)skySpans(1.f/12.f);
  if(m->type==2)localCloud=cloudTransmission(env[17],env[18],env[19]);
  if((m->type==4||m->type==5)&&!lastUncovered)return;
  float shade=root(localCloud);
  // Instances are rotated around Y and scaled independently along each axis.
  // Compute the inverse-transpose factors once per instance.
  float ix=0,iy=0,iz=0;
  if(model&&m->type!=10){
    ix=1/(square(model[0])+square(model[2]));
    iy=1/model[5];
    iz=1/(square(model[8])+square(model[10]));
  }
  for(int i=0;i<count;i++){
    Vertex a=verts[i];
    if(model&&m->type==10){
      // Rigid bike parts need full pitch, yaw, roll and spinning axles.
      Vec p={a.x,a.y,a.z},n=normals[i];
      a.x=p.x*model[0]+p.y*model[4]+p.z*model[8]+model[12];
      a.y=p.x*model[1]+p.y*model[5]+p.z*model[9]+model[13];
      a.z=p.x*model[2]+p.y*model[6]+p.z*model[10]+model[14];
      n=(Vec){n.x*model[0]+n.y*model[4]+n.z*model[8],
              n.x*model[1]+n.y*model[5]+n.z*model[9],
              n.x*model[2]+n.y*model[6]+n.z*model[10]};
      float sun=MAX(0,solar(n))*env[613];
      float gloss=SAT(1-a.u*1.98f);
      float chrome=0,glint=0;
      if(gloss>0){
        Vec view=unit((Vec){env[17]-a.x,env[18]-a.y,env[19]-a.z});
        float vn=2*SAT(view.x*n.x+view.y*n.y+view.z*n.z);
        float h=SAT(.54f+(n.y*vn-view.y)*1.12f);
        float incidence=SAT(solar(n)*vn-solar(view));
        glint=gloss*env[613]*square(square(eighth(incidence)));
        chrome=h*gloss*(.142f+.68f*a.v);
      }
      a.r=a.r*(.62f+.78f*sun)+chrome*.65f+glint;
      a.g=a.g*(.66f+.58f*sun)+chrome*.77f+glint*.77f;
      a.b=a.b*(.76f+.41f*sun)+chrome+glint*.57f;
    }else if(model){
      if(m->type==6||m->type==9){
        float growth=ease(model[3]-a.water);
        a.x*=growth;a.z*=growth;a.lat*=growth;
        a.y*=ease(model[3]);
      }
      float x=a.x*model[0]+a.z*model[8]+model[12],z=a.x*model[2]+a.z*model[10]+model[14];
      a.y=a.y*model[5]+model[13];a.x=x;a.z=z;
      Vec n=normals[i];
      n=unit((Vec){n.x*ix*model[0]+n.z*iz*model[8],n.y*iy,n.x*ix*model[2]+n.z*iz*model[10]});
      float sun=MAX(0,solar(n));
      if(m->type==8){
        a.u=(ABS(n.x)>.71f?a.z:a.x)*.346f;
        a.v=(ABS(n.y)>.68f?a.z:a.y)*.346f;
        a.r*=.43f+sun*.86f;a.g*=.48f+sun*.71f;a.b*=.57f+sun*.53f;
      }else if(m->type==9){
        a.r*=.66f+.65f*sun;a.g*=.7f+.46f*sun;a.b*=.77f+.32f*sun;
      }else{
        a.r*=.77f+sun*.73f;a.g*=.76f+sun*.43f;a.b*=.78f+sun*.24f;
      }
      a.r*=tint.x;a.g*=tint.y;a.b*=tint.z;
    }
    if((m->type==3||m->type==6||m->type==7)&&a.lat>.001f){
      float phase=a.x*.28f+a.z*.207f+env[20]*1.87f;
      float gust=sinfFast(phase)+sinfFast(phase*.57f+env[20]*1.3f)*.48f;
      float amt=a.lat*(m->type==6?.143f:m->type==7?.092f:.062f)*(env[25]+.36f);
      float wave=m->type==7?sinfFast(a.u*8.7f+env[20]*5.4f+a.y*1.83f)*a.u:0;
      a.x+=gust*.81f*amt;a.y+=wave*.28f*amt;a.z+=(wave+gust*.31f)*amt;
    }
    float x=(a.x*matrix[0]+a.y*matrix[4]+a.z*matrix[8]+matrix[12])*focal;
    float y=-(a.x*matrix[1]+a.y*matrix[5]+a.z*matrix[9]+matrix[13])*focal;
    float z=-(a.x*matrix[2]+a.y*matrix[6]+a.z*matrix[10]+matrix[14]);
    float hw=W*.5f*z,hh=H*.5f*z;
    int clip=(x < -hw)|((x > hw)<<1)|((y < -hh)<<2)|((y > hh)<<3)|((z < NEAR)<<4);
    Point *p=projected+i;
    if(m->type==2){
      // Project every ~2 m longitudinally. Soft cloud features span kilometres.
      if((i&63)==0)shade=root(cloudTransmission(a.x,a.y,a.z));
      a.r*=shade;
    }else if(m->type==4)a.water=-1;
    *p=(Point){x,y,z,a.u,a.v,a.r,a.g,a.b,a.lat,a.water,clip};
    if(z>=NEAR&&m->type==3)p->clip|=(z>110.f)<<5;
    if(!p->clip)project(p);
  }
  for(int j=0;j<total;j+=3){
    Point *a=projected+index[j],*b=projected+index[j+1],*c=projected+index[j+2];
    if(a->clip&b->clip&c->clip)continue;
    // Evaluate the broad cloud shadow once per visible mountain vertex.
    if(m->type==4){
      if(a->water<0){Vertex p=verts[index[j]];a->water=cloudTransmission(p.x,p.y,p.z)*(a->clip?1:a->z);}
      if(b->water<0){Vertex p=verts[index[j+1]];b->water=cloudTransmission(p.x,p.y,p.z)*(b->clip?1:b->z);}
      if(c->water<0){Vertex p=verts[index[j+2]];c->water=cloudTransmission(p.x,p.y,p.z)*(c->clip?1:c->z);}
    }
    int mask=a->clip|b->clip|c->clip;
    if(!mask){
      if((m->type==4||m->type==8)&&(b->x-a->x)*(c->y-a->y)>(b->y-a->y)*(c->x-a->x))continue;
      triangle(*a,*b,*c,m);
    }else if(mask&16)clipped(eyeSpace(*a),eyeSpace(*b),eyeSpace(*c),m);
    else{
      Point p=*a,q=*b,r=*c;
      if(p.clip)project(&p);if(q.clip)project(&q);if(r.clip)project(&r);
      triangle(p,q,r,m);
    }
  }
}

API void batch(Vertex* verts,int count,u32* index,int total,int material){
  drawBatch(verts,count,index,total,material,0,0,gray(1));
}
API void instances(Vertex* verts,int count,u32* index,int total,int material,float* model,Vec* colors,Vec* normals,int instances){
  for(int i=0;i<instances;i++)drawBatch(verts,count,index,total,material,model+16*i,normals,colors[i]);
}
