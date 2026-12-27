// Layout mirrors the plain snapshot written in software.js. No environment
// image is involved. Both the rays and the reflected silhouette move with eye.
typedef struct {float x,y,z;} Vec;
typedef unsigned short u16;
static float env[608];
static u32 *cloudField;
API float* environment(void){return env;}
API void clouds(u32* data){cloudField=data;}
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
static inline float deck(float x,float z,float scale,float offset,float speed,float lo){
  float u=x*scale+env[23]*speed+offset,v=z*scale+env[24]*speed+offset;
  u32 a=cloudSample(u,v),b=cloudSample(u*3.21f-env[23]*.43f,v*4.87f-env[24]*.43f);
  float value=((a&255)*.84f+((a>>8)&255)*.12f+((b>>8)&255)*.155f-(b&255)*.1f)*.00392157f;
  return ramp(lo,lo+(speed==1?.187f:.201f),value);
}
static inline float cloudTransmission(float x,float y,float z){
  float d=(2760.f-y)/env[7],e=(4650.f-y)/env[7];
  return 1-.27f*deck(x+env[6]*d,z+env[8]*d,.000098f,0,1,.516f)
    -.117f*deck(x+env[6]*e,z+env[8]*e,.000057f,.45f,.64f,.56f);
}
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
  if(cloud&&h>.02f){
    float a=(2760-env[18])/h,b=(4650-env[18])/h;
    float low=deck(env[17]+ray.x*a,env[19]+ray.z*a,.000098f,0,1,.516f);
    float high=deck(env[17]+ray.x*b,env[19]+ray.z*b,.000057f,.45f,.64f,.56f);
    float depth=SAT(low+high*.47f)*ramp(.03f,.16f,h);
    if(depth>.001f){
      float c=(2760-env[18])/(h+env[7]*.038f);
      float rim=1-deck(env[17]+(ray.x+env[6]*.038f)*c,env[19]+(ray.z+env[8]*.038f)*c,.000098f,0,1,.516f);
      float t=rim*.68f+low*.226f,edge=glow*(1.55f+3*eighth(glow))*(.87f*rim+.15f);
      tone=blend(tone,(Vec){.235f+1.215f*t+edge,.29f+.778f*t+.71f*edge,.45f+.334f*t+.378f*edge},depth*.87f);
    }
    glow*=1-depth*.83f;
  }
  float shine=.59f*square(glow)+.95f*eighth(square(glow))+41.f*ramp(.99993f,.999983f,mu);
  return (Vec){srgb(tone.x+shine),srgb(tone.y+.71f*shine),srgb(tone.z+.378f*shine)};
}
API void sky(void){
  // Procedural atmosphere changes smoothly across several adjacent rays.
  // Interpolate spans only inside the uncovered sky, preserving every pixel
  // of the geometric ridgeline and fine needle silhouettes.
  for(int y=0;y<H;y++){
    int i=y*W,x=0;
    while(x<W){
      if(Z[i+x]>0){x++;continue;}
      int end=x+1;
      while(end<W&&Z[i+end]<=0)end++;
      Vec last=skyColor(unit(screenRay(x,y)),1);
      rgba[i+x]=pack(last.x,last.y,last.z);
      x++;
      while(x<end){
        const int run=(int)MIN(5,end-x);
        Vec next=skyColor(unit(screenRay(x+run-1,y)),1);
        for(int j=0;j<run;j++){
          Vec c=blend(last,next,(j+1.f)/run);
          rgba[i+x+j]=pack(c.x,c.y,c.z);
        }
        last=next;x+=run;
      }
    }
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
  if(!mountain.data||slope>=h+.006f)return skyColor(ray,1);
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
  return blend(crest,skyColor(ray,1),ramp(h-.021f,h+.006f,slope));
}
