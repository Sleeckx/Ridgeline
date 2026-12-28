// Layout mirrors the plain snapshot written in software.js. No environment
// image is involved. Both the rays and the reflected silhouette move with eye.
typedef struct {float x,y,z;} Vec;
typedef unsigned short u16;
static float env[625];
static u32 *cloudField,*cloudData;
API float* environment(void){return env;}
API void clouds(u32* data,u32* volume){cloudField=data;cloudData=volume;}
static inline float ease(float t){t=SAT(t);return t*t*(3-2*t);}
static inline float ramp(float lo,float hi,float t){return ease((t-lo)/(hi-lo));}
static inline float square(float x){return x*x;}
static inline float fifth(float x){return x*x*x*x*x;}
static inline float eighth(float x){x*=x;x*=x;return x*x;}
static inline Vec blend(Vec a,Vec b,float t){
  return (Vec){LERP(a.x,b.x,t),LERP(a.y,b.y,t),LERP(a.z,b.z,t)};
}
static inline Vec rgb(u32 rgb){return (Vec){rgb&255,(rgb>>8)&255,(rgb>>16)&255};}
static inline Vec gray(float f){return (Vec){f,f,f};}
static float exposure;
// One transfer per visible sample, with a cheap dark-pixel path. Keep values
// above reference white through reflection/fog before compressing for SDR.
static inline u32 display(Vec c){
  float light=(.243f*c.x+.661f*c.y+.096f*c.z)*exposure;
  float gain=exposure*(.84f+.248f*ramp(18,166,light));
  float peak=MAX(c.x,MAX(c.y,c.z))*gain;
  if(peak<=203.f)return pack(c.x*gain,c.y*gain,c.z*gain);
  float x=peak-203.f,white=203.f+x*52.f/(52.f+x);
  float glow=.36f*x/(x+284.f);
  float scale=gain*white*(1-glow)/peak,bias=glow*white;
  return pack(c.x*scale+bias,c.y*scale+bias,c.z*scale+bias);
}
static inline float solar(Vec n){return n.x*env[6]+n.y*env[7]+n.z*env[8];}
static inline float sinfFast(float t){
  float x=frac(t*.159154943f+.5f)*2-1;
  float y=4*x*(1-ABS(x));
  return y*(.775f+.225f*ABS(y));
}
static inline float expMinus(float t){
  float q=MAX(0.f,t),k=q*q;
  return 1/(1+q+k*(.5f+q*(.165f+q*.067f)));
}
static inline float srgb(float v){
  // Square-root transfer approximation keeps linear lighting in the hot path.
  float a=root(MAX(0,v));
  return 255.f*(a*.91f+.1f*root(a));
}
static inline Vec screenRay(int x,int y){
  float nx=(x+.5f-W*.5f)/focal,ny=(H*.5f-y-.5f)/focal;
  return (Vec){nx*matrix[0]+ny*matrix[1]-matrix[2],nx*matrix[4]+ny*matrix[5]-matrix[6],nx*matrix[8]+ny*matrix[9]-matrix[10]};
}
static inline Vec unit(Vec v){
  float q=1/root(v.x*v.x+v.y*v.y+v.z*v.z);
  return (Vec){v.x*q,v.y*q,v.z*q};
}
static inline u32 cloudSample(float u,float v){
  float x=frac(u)*256.f,y=frac(v)*256.f;
  int i=(int)x,j=(int)y,i1=(i+1)&255,j1=(j+1)&255;
  int s=(int)((x-i)*256),t=(int)((y-j)*256);
  return bi(bi(cloudField[256*j+i],cloudField[256*j+i1],s),
    bi(cloudField[256*j1+i],cloudField[256*j1+i1],s),t);
}
#include "clouds.h"
static inline Vec skyColor(Vec ray,int cloud){
  float h=SAT(ray.y),mu=SAT(solar(ray)),air=1-h;
  float forward=eighth(mu),glow=forward*forward;
  float d=air*air;
  Vec tone={
    LERP(env[0],env[3],d*d)+.18f*forward,
    LERP(env[1],env[4],d*air)+.23f*forward,
    LERP(env[2],env[5],d)+.325f*forward
  };
  float peach=1-ramp(0,.42f,h);
  tone=(Vec){.72f*tone.x+.5f*peach,.79f*tone.y+.2f*peach,.92f*tone.z+.06f*peach};
  float veil=0;
  if(cloud&&h>.03f){
    float dist=(4700-env[18])/h;
    veil=.24f*cirrus(env[17]+ray.x*dist,env[19]+ray.z*dist)*ramp(.03f,.16f,h);
    tone=blend(tone,(Vec){1.39f,1.07f,.886f},veil);
  }
  float shine=(.59f*square(glow)+.95f*eighth(square(glow))+41.f*ramp(.99993f,.999983f,mu))*(1-veil);
  tone=(Vec){tone.x+shine,tone.y+.71f*shine,tone.z+.378f*shine};
  if(cloud)tone=vapor(tone,ray,20000);
  return (Vec){srgb(tone.x),srgb(tone.y),srgb(tone.z)};
}
// Neighbouring rays reuse recent lighting integrals. Probe directions are
// independent of screen rotation. Refresh as soon as the eye, air mass or
// small turbulent structures move by a fraction of a voxel. Reflections
// and sky consult the same integrals. No view is rendered into an image.
typedef struct {Vec rgb;float x,y,z,at;} SunProbe;
#define BEAMS 32768
static SunProbe probes[BEAMS];
static u32 probeId[BEAMS];
static inline Vec integrate(int x,int y,float scale){
  u32 id=(x+256)+((y+256)<<10)+(scale>150?1<<21:scale<100?1<<22:0);
  u32 key=(id*2654435761u)>>17;
  SunProbe *p=probes+key;
  float px=env[17]+env[23]*period,pz=env[19]+env[24]*period;
  float age=env[20]-p->at;
  if(probeId[key]==id&&age>=0&&age<1.1f){
    float dd=square(px-p->x)+square(pz-p->z)+4*square(env[18]-p->y);
    if(dd<328.f+(key&255))return p->rgb;
  }
  float u=x/scale,v=y/scale,r=u*u+v*v,t=1/(1+r);
  Vec d={2*u*t,(1-r)*t,2*v*t};
  Vec rgb=skyColor(d,1);
  probeId[key]=id;
  *p=(SunProbe){rgb,px,env[18],pz,env[20]};
  return rgb;
}
static inline Vec skyLight(Vec ray){
  if(ray.y<.10f||solar(ray)>.993f)return skyColor(ray,1);
  float scale=W>340?183.f:env[28]<.3f?86.f:108.f,f=scale/(1+ray.y);
  float x=ray.x*f,y=ray.z*f;
  int i=(int)__builtin_floorf(x),j=(int)__builtin_floorf(y);
  return blend(blend(integrate(i,j,scale),integrate(i+1,j,scale),x-i),
    blend(integrate(i,j+1,scale),integrate(i+1,j+1,scale),x-i),y-j);
}
// Interpolate the atmospheric radiance at a reduced rate. Keep a two-row
// rolling cache so only uncovered neighbourhoods incur volume integration.
// Full-resolution depth still resolves every branch and mountain edge.
static Vec skyCache[2][1024];
static inline Vec skyProbe(Vec *row,int k,int x,int y){
  if(row[k].x<0)row[k]=skyLight(unit(screenRay(x,y)));
  return row[k];
}
API void sky(void){
  const int stride=W>580?4:3;
  const int width=(W+stride-1)/stride;
  if(width>=1024)return;
  Vec *a=skyCache[0],*b=skyCache[1];
  for(int k=0;k<=width;k++)a[k].x=-1;
  for(int y=0;y<H;y+=stride){
    for(int k=0;k<=width;k++)b[k].x=-1;
    int rows=(int)MIN(stride,H-y);
    for(int x=0,k=0;x<W;x+=stride,k++){
      int cols=(int)MIN(stride,W-x),any=0;
      for(int j=0;j<rows&&!any;j++){
        int id=(y+j)*W+x;
        for(int i=0;i<cols;i++)any|=Z[id+i]<=0;
      }
      if(!any)continue;
      Vec aa=skyProbe(a,k,x,y),ab=skyProbe(a,k+1,x+stride,y);
      Vec ba=skyProbe(b,k,x,y+stride),bb=skyProbe(b,k+1,x+stride,y+stride);
      for(int j=0;j<rows;j++){
        int id=(y+j)*W+x;
        float fy=j*(1.f/stride);
        Vec left=blend(aa,ba,fy),right=blend(ab,bb,fy);
        for(int i=0;i<cols;i++)if(Z[id+i]<=0){
          Vec c=blend(left,right,i*(1.f/stride));
          rgba[id+i]=display(c);
        }
      }
    }
    Vec *temp=a;a=b;b=temp;
  }
}
// Match the GPU's exponential optical depth, including thinning at altitude.
static inline Vec aerial(Vec c,Vec ray,float z){
  if(z<7)return c;
  float d=z*root(ray.x*ray.x+ray.y*ray.y+ray.z*ray.z);
  float h=(env[18]+ray.y*z*.5f)/env[22];
  float extinction=env[12]*d*(h>0?expMinus(h):1-h+.55f*h*h)+MIN(d,180)*env[21];
  float t=1-expMinus(extinction);
  float f=z>180.f?square(eighth(SAT(solar(ray)*z/d))):0;
  // Approximate blending in linear space using squared screen values.
  return (Vec){
    root(LERP(c.x*c.x,(env[9]+.187f*f)*65025,t)),
    root(LERP(c.y*c.y,(env[10]+.114f*f)*65025,t)),
    root(LERP(c.z*c.z,(env[11]+.044f*f)*65025,t))
  };
}
static inline Vec reflection(Vec ray,float ripple,float zWater){
  ray.y=ABS(ray.y)+ripple;
  ray=unit(ray);
  float x=ABS(ray.x),z=ABS(ray.z),s=MIN(x,z)/MAX(.0001f,MAX(x,z));
  float a=s*(.7853982f+.273f*(1-s));
  if(x>z)a=1.5707963f-a;
  if(ray.z>0)a=3.14159265f-a;
  float j=frac((ray.x<0?-a:a)*.15915494f)*192;
  int i=(int)j%192,k=(i+1)%192;
  float h=LERP(env[224+i],env[224+k],j-i);
  float horizontal=root(MAX(.0001f,1-ray.y*ray.y)),slope=ray.y/horizontal;
  if(!mountain.data||slope>=h+.006f)return skyLight(ray);
  float d=LERP(env[416+i],env[416+k],j-i)*(.66f+.34f*SAT(slope/MAX(.08f,h)))/MAX(.18f,horizontal);
  float u=(env[17]+ray.x*(zWater+d)-env[29])*env[31]+.5f;
  float v=(env[19]+ray.z*(zWater+d)-env[30])*env[31]+.5f;
  u32 atlas=sample(mountain,u,v,0);
  float nx=(atlas&255)/127.5f-1,nz=((atlas>>8)&255)/127.5f-1;
  float ny=root(MAX(.0001f,1-nx*nx-nz*nz));
  float direct=SAT(solar((Vec){nx,ny,nz}))*SAT(((atlas>>24)/255.f-.24f)/.76f);
  float aspect=ramp(.33f,.56f,ny+(((atlas>>16)&255)/255.f-.5f)*.5f);
  float snow=ramp(770,1320,env[18]+ray.y*(d-zWater))*aspect;
  float kSun=direct*(.53f+1.46f*snow);
  Vec crest={srgb(.021f+.169f*snow+.48f*kSun),srgb(.042f+.348f*snow+.31f*kSun),srgb(.093f+.597f*snow+.16f*kSun)};
  crest=aerial(crest,ray,d);
  if(slope<=h-.021f)return crest;
  return blend(crest,skyLight(ray),ramp(h-.021f,h+.006f,slope));
}
