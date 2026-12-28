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
static Material materials[24];
static Mip mountain;
static Point projected[28672];
static float matrix[16];
static int W,H;
static int spanStart[4096],spanEnd[4096],lastUncovered;
static float localCloud,treeCoverage;
static float focal,*Z;
static int tileCols,tileRows;
static float minDepth[48000];
static u32 *rgba;
static u32 generation;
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
static void resetRideLight(void);
API void begin(int w,int h,u32* c,float* z,float f){
  W=w;H=h;rgba=c;Z=z;focal=f;
  generation++;
  resetRideLight();
  tileCols=tileRows=0;localCloud=0;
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
#include "ride-shadow.h"
#include "surfaces.h"
#include "debris.h"
#include "antialias.h"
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
static void triangle(const Point *a,const Point *b,const Point *c,Material *m){
  if(a->y>b->y){const Point *t=b;b=a;a=t;}
  if(b->y>c->y){const Point *t=c;c=b;b=t;}
  if(a->y>b->y){const Point *t=b;b=a;a=t;}
  const int distant=(m->type==4||m->type==5)&&H<=4096;
  const int limit=distant?lastUncovered:H;
  if(c->y<=0||a->y>=limit||c->y-a->y<.0001f)return;
  int yStart=ceiling(MAX(0,a->y)),yEnd=ceiling(MIN(limit,c->y)),yMid=ceiling(b->y);
  if(yEnd<=yStart)return;
  const float height=c->y-a->y,invh=1.f/height,mid=(b->y-a->y)*invh;
  const float dx=b->x-LERP(a->x,c->x,mid);
  if(ABS(dx)<.0001f)return;
  const float invx=1.f/dx;
  #define GRAD(k) const float d##k=(b->k-LERP(a->k,c->k,mid))*invx
  GRAD(z);GRAD(u);GRAD(v);GRAD(r);GRAD(g);GRAD(b);GRAD(lat);GRAD(water);
  #undef GRAD
  int lod=0;
  if(m->count>1){
    float xm=(c->x-a->x)*invh;
    float uz=(c->u-a->u)*invh-du*xm, vz=(c->v-a->v)*invh-dv*xm, zz=(c->z-a->z)*invh-dz*xm;
    float az=1.f/(a->z+b->z+c->z),u0=(a->u+b->u+c->u)*az,v0=(a->v+b->v+c->v)*az;
    float footprint=MAX((ABS(du-dz*u0)+ABS(uz-zz*u0))*m->level[0].w,(ABS(dv-dz*v0)+ABS(vz-zz*v0))*m->level[0].h)*az*2.7f;
    if(m->type==8||m->type==15)footprint=.408f*az*m->level[0].w/focal;
    if(m->type==12)footprint*=.154f;
    while(footprint>2.0f&&lod<m->count-1){lod++;footprint*=.5f;}
    if(m->type==6&&lod>0)lod--;
  }
  Mip level=m->level[lod];

  float slope1=(b->x-a->x)/MAX(.00001f,b->y-a->y),slope2=(c->x-b->x)/MAX(.00001f,c->y-b->y);
  for(int y=yStart;y<yEnd;y++){
    float s=(y-a->y)*invh,xx=LERP(a->x,c->x,s),x2=y<yMid?a->x+(y-a->y)*slope1:b->x+(y-b->y)*slope2;
    int x0=ceiling(MAX(0.f,MIN(x2,xx))),x1=ceiling(MIN(W,MAX(x2,xx)));
    if(distant){
      if(x0<spanStart[y])x0=spanStart[y];
      if(x1>spanEnd[y])x1=spanEnd[y];
    }
    if(x1<=x0)continue;
    float at=x0-xx,iz=LERP(a->z,c->z,s)+at*dz,tu=LERP(a->u,c->u,s)+at*du,tv=LERP(a->v,c->v,s)+at*dv;
    float red=LERP(a->r,c->r,s)+at*dr,green=LERP(a->g,c->g,s)+at*dg,blue=LERP(a->b,c->b,s)+at*db;
    float lat=LERP(a->lat,c->lat,s)+at*dlat,water=LERP(a->water,c->water,s)+at*dwater;
    for(int i=y*W+x0,last=y*W+x1;i<last;i++,iz+=dz,tu+=du,tv+=dv,red+=dr,green+=dg,blue+=db,lat+=dlat,water+=dwater){
      if(iz<=Z[i])continue;
      float z=1.f/iz,u=tu*z,v=tv*z;
      Vec ray=screenRay(i-y*W,y),color;
      if(m->type==2){
        color=dirtColor(level,lod,u,v,lat*z,water*z,red*z,green*z,blue*z,ray,z,i-y*W,y);
      }else if(m->type==4){
        color=massifColor(level,u,v,ray,z,water*z);
      }else if(m->type==5){
        float h=env[18]+ray.y*z;
        float direct=SAT(blue*z)*localCloud;
        float incline=1-ABS(water*z);
        float soaked=1-ramp(-.04f,.54f,red*z);
        float cliff=MAX(soaked,ramp(.1f,.46f,incline-green*z*.076f));
        Vec base=rgb(sample(level,u,v,1));
        if(cliff>.005f){
          Mip rock=materials[13].level[(int)MIN(materials[13].count-1,MAX(0,lod-2))];
          Vec granite=strata(rock,u*.43169f,h*.079f,v*.43169f,lat*z,water*z);
          base=blend(base,(Vec){granite.x*.84f,granite.y*.91f,granite.z},cliff);
        }
        color=(Vec){base.x*(.47f+direct*.93f)*(1-.52f*soaked),base.y*(.56f+direct*.7f)*(1-.41f*soaked),base.z*(.66f+direct*.48f)*(1-.35f*soaked)};
      }else if(m->type==11){
        color=lakeSurface(level,u,v,red*z,green*z,blue*z,ray,z);
        // Measure the ray from this surface to the nearest submerged
        // triangle. The vertical survey at the entry point can be very
        // shallow even when the ray travels across a deep channel.
        if(Z[i]>0 && (1/Z[i]-z)<2.5f){
          float path=(1/Z[i]-z)*root(ray.x*ray.x+ray.y*ray.y+ray.z*ray.z);
          float opacity=1-square(square(SAT(1-.4f*path)));
          Vec front=rgb(display(aerial(color,ray,z)));
          Vec result=blend(rgb(rgba[i]),front,opacity);
          rgba[i]=pack(result.x,result.y,result.z);Z[i]=iz;
          continue;
        }
      }else if(m->type==12){
        float opacity;
        color=spillColor(m,lod,u,v,red*z,green*z,blue*z,&opacity);
        if(opacity<.036f)continue;
        if(Z[i]>0 && opacity<.992f){
          const Vec front=rgb(display(aerial(color,ray,z)));
          const Vec result=blend(rgb(rgba[i]),front,opacity);
          rgba[i]=pack(result.x,result.y,result.z);Z[i]=iz;
          continue;
        }
      }else if(m->type==8||m->type==15){
        Vec stone=gneiss(level,lod,ray,z,lat*z,water*z);
        color=(Vec){stone.x*red*z,stone.y*green*z,stone.z*blue*z};
        if(m->type==8&&u<.6f){
          const float wet=1-ramp(.04f,.47f,u+.0017f*(stone.y-75));
          color.x*=1-.43f*wet;color.y*=1-.39f*wet;color.z*=1-.31f*wet;
        }
      }else{
        if(treeCoverage<.999f){
          float noise=frac(52.982f*frac(.06711056f*(i-y*W)+.00583715f*y));
          if(noise>=treeCoverage)continue;
        }
        u32 value=level.data?sample(level,u,v,m->repeat):0xffffffff;
        if(m->alpha&&(value>>24)<(m->type==6?96:m->type==3?74:102))continue;
        color=(Vec){(value&255)*red*z,((value>>8)&255)*green*z,((value>>16)&255)*blue*z};
        if(m->type==6||m->type==3){
          float tip=SAT(lat*z)*SAT(1.21f-.004f*(value>>24));
          float warm=tip*(.4f+.97f*fifth(SAT(solar(ray))));
          color.x*=1+warm;color.y*=1+.76f*warm;color.z*=1+.32f*warm;
        }
        if(m->type==14&&env[615]>0&&z<18.f){
          float dx=env[17]+z*ray.x-env[608],dz=env[19]+z*ray.z-env[609];
          float along=ABS(dx*env[610]-dz*env[611]),across=dx*env[611]+dz*env[610];
          float contact=SAT(1-square((along-.718f)*3.43f)-square(across*5.85f));
          float body=SAT(1-square(along*.72f)-square(across*1.54f));
          float ao=1-env[612]*(body*.28f+contact*.435f);
          float sun=projectedRide(dx,env[18]+z*ray.y-env[614]-.91f,dz);
          color.x*=ao*(1-.59f*sun);color.y*=ao*(1-.47f*sun);color.z*=ao*(1-.32f*sun);
        }
      }
      color=aerial(color,ray,z);
      if(m->type==4)color=veilPeak(color,ray,z);
      rgba[i]=display(color);Z[i]=iz;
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
  if(n>2)triangle(out,out+1,out+2,m);
  if(n>3)triangle(out,out+2,out+3,m);
}
// Only accept a depth rejection when every 4x4 cell covering the
// projected face is nearer, including the occlusion margin at its edges.
static inline int covered(int x,int y,int right,int bottom,float depth){
  if(x<0||y<0||right>tileCols*4||bottom>tileRows*4)return 0;
  int i0=x>>2,j0=y>>2,i1=(right+3)>>2,j1=(bottom+3)>>2;
  for(int j=j0;j<j1;j++)for(int i=i0;i<i1;i++){
    if(minDepth[j*tileCols+i]<=depth)return 0;
  }
  return 1;
}
static void drawBatch(Vertex* verts,int count,u32* index,int total,int material,float *model,Vec *normals,Vec tint){
  if(count>28672)return;
  Material *m=materials+material;
  // Only planted instances carry a fade. Static wood stays opaque.
  treeCoverage=model&&(m->type==6||m->type==9)?model[3]:1;
  // The eye stays fixed across every patch drawn in one frame.
  if(!localCloud&&cloudData)localCloud=cloudTransmission(env[17],env[18],env[19]);
  exposure=root(MAX(.01f,env[27]));
  if((m->type==4||m->type==5)&&!lastUncovered)return;
  float shade=root(localCloud);
  // Instances are rotated around Y and scaled independently along each axis.
  // Compute the inverse-transpose factors once per instance.
  float ix=0,iy=0,iz=0;
  if(model&&m->type!=10&&m->type!=13){
    ix=1/(square(model[0])+square(model[2]));
    iy=1/model[5];
    iz=1/(square(model[8])+square(model[10]));
  }
  for(int i=0;i<count;i++){
    Vertex a=verts[i];
    if(m->type==11&&a.b>2){
      const Mip chart=m->level[0];
      float x=a.x+100,z=-a.z-1636;
      u32 field=riverSample(chart,x,z);
      float crest=((field>>16)&255)*.00392157f;
      float swell=sinfFast(x*2.4f+z*2.1f-env[20]*3.21f);
      a.y+=(crest*.12f+swell*.054f*(crest+.12f))*ramp(.25f,.55f,(field>>24)*.00392157f);
      a.r=(sample(chart,(324+x*(155.f/80))/(chart.w-1),(2785+z*(319.f/464))/(chart.h-1),0)&255)*.00392157f;
    }
    if(model&&(m->type==10||m->type==13)){
      // Rigid bike parts need full pitch, yaw, roll and spinning axles.
      Vec p={a.x,a.y,a.z},n=normals[i];
      a.x=p.x*model[0]+p.y*model[4]+p.z*model[8]+model[12];
      a.y=p.x*model[1]+p.y*model[5]+p.z*model[9]+model[13];
      a.z=p.x*model[2]+p.y*model[6]+p.z*model[10]+model[14];
      n=(Vec){n.x*model[0]+n.y*model[4]+n.z*model[8],
              n.x*model[1]+n.y*model[5]+n.z*model[9],
              n.x*model[2]+n.y*model[6]+n.z*model[10]};
      if(m->type==10&&env[615]>0)rideVerts[i]=rideCoord(a.x-env[608],a.y-env[614]-.91f,a.z-env[609]);
      float light=m->type==13?localCloud:env[613];
      float sun=MAX(0,solar(n))*light;
      if(m->type==13&&a.v>1.5f){
        float soaked=1-ramp(-.59f,1.11f,a.y-model[13]);
        float board=.84f-.28f*soaked+.061f*sinfFast(18.86f*p.x+13.17f*p.y);
        a.r*=board;a.g*=board;a.b*=board;a.v-=2;a.u-=soaked*.277f;
      }
      if(m->type==10&&a.v>1.5f){
        float mud=env[624];
        a.v-=2;a.u-=.57f*mud;
        a.r=LERP(a.r,.28f+.24f*a.r,mud);
        a.g=LERP(a.g,.17f+.24f*a.g,mud);
        a.b=LERP(a.b,.09f+.24f*a.b,mud);
      }
      float gloss=SAT(1-a.u*1.98f);
      float chrome=0,glint=0;
      if(gloss>0){
        Vec view=unit((Vec){env[17]-a.x,env[18]-a.y,env[19]-a.z});
        float vn=2*SAT(view.x*n.x+view.y*n.y+view.z*n.z);
        float h=SAT(.54f+(n.y*vn-view.y)*1.12f);
        float incidence=SAT(solar(n)*vn-solar(view));
        glint=gloss*light*square(square(eighth(incidence)));
        chrome=h*gloss*(.142f+.68f*a.v);
      }
      a.r=a.r*(.62f+.78f*sun)+chrome*.65f+glint;
      a.g=a.g*(.66f+.58f*sun)+chrome*.77f+glint*.77f;
      a.b=a.b*(.76f+.41f*sun)+chrome+glint*.57f;
    }else if(model){
      Vec n=normals[i];
      if(m->type==8&&model[3]<1){
        float weight=model[3];
        n=blend(normals[i+count],n,weight);
        Vec low=normals[i+count*2];
        a.x=LERP(low.x,a.x,weight);a.y=LERP(low.y,a.y,weight);a.z=LERP(low.z,a.z,weight);
        a.r=LERP(a.lat,a.r,weight);a.g=LERP(a.lat*.9915f,a.g,weight);a.b=LERP(a.lat*.987f,a.b,weight);
      }
      float x=a.x*model[0]+a.z*model[8]+model[12],z=a.x*model[2]+a.z*model[10]+model[14];
      a.y=a.y*model[5]+model[13];a.x=x;a.z=z;
      n=unit((Vec){n.x*ix*model[0]+n.z*iz*model[8],n.y*iy,n.x*ix*model[2]+n.z*iz*model[10]});
      float sun=MAX(0,solar(n));
      if(m->type==8){
        a.lat=n.x;a.water=n.y;
        a.u=a.y-(x*model[7]+z*model[11]+model[15]);
        a.r*=.39f+sun*.96f;a.g*=.445f+sun*.81f;a.b*=.53f+sun*.64f;
      }else if(m->type==9){
        a.r*=.66f+.65f*sun;a.g*=.7f+.46f*sun;a.b*=.77f+.32f*sun;
      }else{
        a.r*=.68f+sun*.86f;a.g*=.69f+sun*.54f;a.b*=.74f+sun*.31f;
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
    if(m->type==10&&env[615]>0)cover(rideVerts[index[j]],rideVerts[index[j+1]],rideVerts[index[j+2]]);
    if(a->clip&b->clip&c->clip)continue;
    int mask=a->clip|b->clip|c->clip;
    if(!mask){
      if((m->type==4||m->type==8)&&(b->x-a->x)*(c->y-a->y)>(b->y-a->y)*(c->x-a->x))continue;
      // A subpixel face with no integer sample in its bounds cannot add
      // any fragments. Reject it before sorting or sampling cloud light.
      float loY=MIN(a->y,MIN(b->y,c->y)),hiY=MAX(a->y,MAX(b->y,c->y));
      if(ceiling(loY)>=hiY)continue;
      float loX=MIN(a->x,MIN(b->x,c->x)),hiX=MAX(a->x,MAX(b->x,c->x));
      if(ceiling(loX)>=hiX)continue;
      if((m->type==4||m->type==5)&&ceiling(loY)>=lastUncovered)continue;
      if(tileCols&&(m->type==4||m->type==5||m->type==6||m->type==9)){
        float near=MAX(a->z,MAX(b->z,c->z))*1.001f;
        if(covered(ceiling(loX),ceiling(loY),ceiling(hiX),ceiling(hiY),near))continue;
      }
    }
    // Evaluate the broad cloud shadow once per visible mountain vertex.
    if(m->type==4){
      if(a->water<0){Vertex p=verts[index[j]];a->water=cloudTransmission(p.x,p.y,p.z)*(a->clip?1:a->z);}
      if(b->water<0){Vertex p=verts[index[j+1]];b->water=cloudTransmission(p.x,p.y,p.z)*(b->clip?1:b->z);}
      if(c->water<0){Vertex p=verts[index[j+2]];c->water=cloudTransmission(p.x,p.y,p.z)*(c->clip?1:c->z);}
    }
    if(!mask)triangle(a,b,c,m);
    else if(mask&16)clipped(eyeSpace(*a),eyeSpace(*b),eyeSpace(*c),m);
    else{
      Point p=*a,q=*b,r=*c;
      if(p.clip)project(&p);if(q.clip)project(&q);if(r.clip)project(&r);
      triangle(&p,&q,&r,m);
    }
  }
}

API void batch(Vertex* verts,int count,u32* index,int total,int material){
  drawBatch(verts,count,index,total,material,0,0,gray(1));
}
// A 4x4 cell only occludes geometry when every sample has a nearer depth.
// Transparent holes between needles remain open, as do incomplete edge cells.
API void tileDepth(void){
  tileCols=W>>2;tileRows=H>>2;
  if(tileCols*tileRows>48000){tileCols=0;return;}
  for(int j=0;j<tileRows;j++)for(int i=0;i<tileCols;i++){
    float* src=Z+j*4*W+i*4;
    float z=1e6f;
    for(int y=0;y<4;y++){
      z=MIN(z,MIN(MIN(src[0],src[1]),MIN(src[2],src[3])));
      if(z<=0)break;
      src+=W;
    }
    minDepth[j*tileCols+i]=z;
  }
}
static inline int hidden(float x,float y,float z,float r,float h){
  float d=-(matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]);
  float delta=r*(ABS(matrix[2])+ABS(matrix[10]))+h*ABS(matrix[6]);
  if(d+delta<=NEAR)return 1;
  if(d-delta<5){
    float sx=matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12];
    float sy=matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13];
    float maxX=r*(ABS(matrix[0])+ABS(matrix[8]))+h*ABS(matrix[4]);
    float maxY=r*(ABS(matrix[1])+ABS(matrix[9]))+h*ABS(matrix[5]);
    return (ABS(sx)-maxX)*focal>W*.5f*(d+delta)||(ABS(sy)-maxY)*focal>H*.5f*(d+delta);
  }
  float sx=(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])*focal/d;
  float sy=-(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])*focal/d;
  float near=1/(d-delta);
  float dx=(focal*(r*(ABS(matrix[0])+ABS(matrix[8]))+h*ABS(matrix[4]))+ABS(sx)*delta)*near+1;
  float dy=(focal*(r*(ABS(matrix[1])+ABS(matrix[9]))+h*ABS(matrix[5]))+ABS(sy)*delta)*near+1;
  sx+=W*.5f;sy+=H*.5f;
  if(sx+dx<0||sy+dy<0||sx-dx>W||sy-dy>H)return 1;
  if(!tileCols)return 0;
  int x0=(int)MAX(0,(sx-dx)*.25f),x1=ceiling((sx+dx)*.25f);
  int y0=(int)MAX(0,(sy-dy)*.25f),y1=ceiling((sy+dy)*.25f);
  if((x1>tileCols&&tileCols*4<W)||(y1>tileRows&&tileRows*4<H))return 0;
  x1=(int)MIN(x1,tileCols);y1=(int)MIN(y1,tileRows);
  for(int j=y0;j<y1;j++)for(int i=x0;i<x1;i++)if(minDepth[j*tileCols+i]<=near)return 0;
  return 1;
}
typedef struct {int first,count,start,total;float x,y,z,rx,ry,rz;} Patch;
// Terrain tiles can be very thin or cover a large arc on the outer ring.
// Project their true box, including depth variation across each face.
// A near-plane crossing must keep the patch instead of projecting it
// through the camera. The depth test also handles partial screen tiles.
static inline int hiddenPatch(Patch p,int type){
  float x=p.x,y=p.y,z=p.z;
  float d=-(matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14]);
  float delta=ABS(matrix[2])*p.rx+ABS(matrix[6])*p.ry+ABS(matrix[10])*p.rz;
  if(d+delta<=NEAR)return 1;
  float u=x*matrix[0]+y*matrix[4]+z*matrix[8]+matrix[12];
  float v=x*matrix[1]+y*matrix[5]+z*matrix[9]+matrix[13];
  float rx=ABS(matrix[0])*p.rx+ABS(matrix[4])*p.ry+ABS(matrix[8])*p.rz;
  float ry=ABS(matrix[1])*p.rx+ABS(matrix[5])*p.ry+ABS(matrix[9])*p.rz;
  if((ABS(u)-rx)*focal>W*.5f*(d+delta)||(ABS(v)-ry)*focal>H*.5f*(d+delta))return 1;
  if(!tileCols||d-delta<=NEAR)return 0;
  float left=W,top=H,right=0,bottom=0;
  for(int i=0;i<8;i++){
    float a=i&1?p.rx:-p.rx,b=i&2?p.ry:-p.ry,c=i&4?p.rz:-p.rz;
    float f=focal/(d-matrix[2]*a-matrix[6]*b-matrix[10]*c);
    float sx=W*.5f+f*(u+matrix[0]*a+matrix[4]*b+matrix[8]*c);
    float sy=H*.5f-f*(v+matrix[1]*a+matrix[5]*b+matrix[9]*c);
    left=MIN(left,sx);right=MAX(right,sx);
    top=MIN(top,sy);bottom=MAX(bottom,sy);
  }
  int x0=(int)MAX(0,left-1),x1=ceiling(MIN(W,right+1));
  int y0=(int)MAX(0,top-1),y1=ceiling(MIN(H,bottom+1));
  if(y0>=y1||x0>=x1)return 1;
  float near=1.001f/(d-delta);
  if(type!=11&&near<(type==4?1.f/220.f:1.f/12.f)&&H<=4096){
    if(y0>=lastUncovered)return 1;
    int j=y0;
    for(;j<y1;j++)if(spanEnd[j]>x0&&spanStart[j]<x1)break;
    if(j==y1)return 1;
  }
  return covered(x0,y0,x1,y1,near);
}
API void terrain(Vertex *verts,u32 *index,Patch *patches,int count,int material){
  // Water can cover a completely filled opaque framebuffer. Cull its
  // tiles against depth, never against the spans reserved for sky.
  if(materials[material].type==4||materials[material].type==5){
    skySpans(materials[material].type==4?1.f/220.f:1.f/12.f);
    if(!lastUncovered)return;
  }
  for(int j=0;j<count;j++){
    Patch p=patches[j];
    if(hiddenPatch(p,materials[material].type))continue;
    drawBatch(verts+p.first,p.count,index+p.start,p.total,material,0,0,gray(1));
  }
}
API void instances(Vertex* verts,int count,u32* index,int total,int material,float* model,Vec* colors,Vec* normals,int instances,float radius,float center,float height){
  for(int i=0;i<instances;i++){
    float *m=model+16*i;
    if(radius>0){
      float r=radius*root(MAX(square(m[0])+square(m[2]),square(m[8])+square(m[10])))+.27f;
      float h=height*m[5];
      if(hidden(m[12],m[13]+center*m[5],m[14],r,h+.11f))continue;
    }
    drawBatch(verts,count,index,total,material,m,normals,colors[i]);
  }
}
