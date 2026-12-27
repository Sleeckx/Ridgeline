static inline Vec contact(float u,float v){
  Mip level=materials[15].level[0];
  u=SAT(u)*(level.w-1);v=SAT(v)*(level.h-1);
  int x=(int)MIN(u,level.w-2),y=(int)MIN(v,level.h-2);
  u16 *p=((u16 *)level.data)+y*level.w+x;
  float t=u-x;
  float sun=LERP(LERP((float)(p[0]&255),(float)(p[1]&255),t),
    LERP((float)(p[level.w]&255),(float)(p[level.w+1]&255),t),v-y)*.00392157f;
  u16 value=p[(int)(t+.5f)+level.w*(int)(v-y+.5f)];
  return (Vec){sun,((value>>8)&15)/15.f,(value>>12)/15.f};
}
static inline Vec sampleLevel(int id,float u,float v,int lod){
  Material *m=&materials[id];
  return rgb(sample(m->level[(int)MIN(lod,m->count-1)],u,v,1));
}
// Use a single world-space UV field across a mineral face, never switch
// axes per vertex. Skip negligible projections on near-axis-aligned faces.
static inline Vec strata(Mip mip,float x,float y,float z,float nx,float ny){
  float u=nx*nx,v=ny*ny,w=MAX(.0f,1-u-v);
  u*=u;v*=v;w*=w;
  float q=1/(u+v+w);
  u*=q;v*=q;w*=q;
  if(u>.984f)return rgb(sample(mip,z,y,1));
  if(v>.984f)return rgb(sample(mip,x,z,1));
  if(w>.984f)return rgb(sample(mip,x,y,1));
  Vec a=u>.012f?rgb(sample(mip,z,y,1)):gray(0);
  Vec b=v>.012f?rgb(sample(mip,x,z,1)):gray(0);
  Vec c=w>.012f?rgb(sample(mip,x,y,1)):gray(0);
  return (Vec){a.x*u+b.x*v+c.x*w,a.y*u+b.y*v+c.y*w,a.z*u+b.z*v+c.z*w};
}
static inline Vec gneiss(Mip mip,int lod,Vec ray,float z,float nx,float ny){
  float x=env[17]+ray.x*z,y=env[18]+ray.y*z,w=env[19]+ray.z*z;
  Vec stone=strata(mip,x*.222f,y*.222f,w*.222f,nx,ny);
  float detail=sampleLevel(13,x*1.12f+w*.82f,y*1.12f-x*.16f,lod+1).y;
  float mineral=(.59f+.0037f*detail)*(.68f+.36f*ramp(69,134,stone.y));
  Vec base={stone.x*.89f*mineral,stone.y*.95f*mineral,stone.z*1.045f*mineral};
  if(ny>.59f){
    Vec moss=sampleLevel(14,x*.46f,w*.46f,lod);
    base=blend(base,moss,.71f*ramp(.59f,.91f,ny)*ramp(78,128,moss.y-.09f*stone.x));
  }
  return base;
}
static inline Vec massifColor(Mip level,float u,float v,Vec ray,float z,float cloud){
  u32 atlas=sample(level,u,v,0);
  float nx=(atlas&255)/127.5f-1,nz=((atlas>>8)&255)/127.5f-1;
  float slope=root(MAX(.0001f,1-nx*nx-nz*nz));
  float bowl=((atlas>>16)&255)/255.f-.5f,visibility=SAT(((atlas>>24)/255.f-.24f)/.76f);
  float aspect=solar((Vec){nx,slope,nz}),light=MAX(0,aspect)*visibility;
  float x=env[17]+ray.x*z,y=env[18]+ray.y*z,w=env[19]+ray.z*z;
  float tex=sampleLevel(13,(ABS(nx)>.68f?w:x)/305.f,(slope>.68f?w:y)/305.f,3).x/255.f;
  float grain=(tex*tex-.17f)*2.1f;
  float altitude=y+bowl*665-aspect*93+grain*465;
  float snow=ramp(782,1270,altitude)*ramp(.325f,.515f,slope+bowl*.57f+grain*.35f);
  float shale=ramp(.54f,.89f,slope),bare=ramp(-380,626,altitude-slope*273);
  float grade=(.75f+tex*.72f);
  Vec grit=blend((Vec){26,38,53},blend((Vec){23,40,44},(Vec){52,64,76},bare),shale);
  Vec glacier={127+17*slope,161+18*slope,206+10*slope};
  Vec c=blend(grit,glacier,snow);
  float direct=light*(.51f+tex*.79f)*cloud;
  return (Vec){c.x*grade+direct*(242+snow*53),c.y*grade+direct*(151+snow*45),c.z*grade+direct*(87+snow*35)};
}
static inline Vec noiseField(float u,float v){
  Vec a=rgb(cloudSample(u-.001953125f,v-.001953125f));
  return (Vec){a.x/255.f,a.y/255.f,a.z/255.f};
}
static inline Vec lakeSurface(float u,float v,float depth,Vec ray,float z){
  float clock=env[20],wind=clock*.009f;
  const Vec a=noiseField(u*.38f+wind,v*1.71f-wind);
  const Vec b=noiseField(v*1.34f-1.6f*wind,u*.83f+2.2f*wind);
  const float x=env[17]+ray.x*z,w=env[19]+ray.z*z;
  const float d=root(square(x+75.839f)+square(w+1242.135f)),impact=1-ramp(1.3f,12,d);
  const float rim=sinfFast(d*2.3f-clock*3.9f)*.42f+a.y;
  const float swell=.0038f*sinfFast(x*.62f+w*.83f-clock*.67f);
  const float dx=.035f*(a.x+b.y-1)+swell,dy=.064f*(a.y+b.x-1)+swell+impact*rim*.092f;
  Vec view=unit(ray);
  float mu=SAT(-view.y-view.x*dx-view.z*dy);
  Vec bent={view.x+2*mu*dx,view.y,view.z+2*mu*dy};
  Vec reflected=reflection(bent,-2*(view.x*dx+view.z*dy),z);
  float f=.099f+.77f*(.02f+.98f*fifth(1-mu));
  float deep=ramp(.04f,.9f,depth+(b.y-.5f)*.29f);
  Vec base=blend((Vec){58,164,151},(Vec){21,102,120},deep);
  float light=localCloud*.84f+.17f;
  float glow=SAT(solar(unit((Vec){bent.x,bent.y+2*mu,bent.z})));
  glow=eighth(eighth(eighth(glow)))*glow;glow=glow*glow*3.55f*65025.f;
  Vec sky={root(LERP(square(base.x)*light,square(reflected.x),f)+glow),
    root(LERP(square(base.y)*light,square(reflected.y),f)+glow*.73f),
    root(LERP(square(base.z)*light,square(reflected.z),f)+glow*.47f)};
  float foam=impact*ramp(.53f,1.02f,rim+b.z*.51f);
  float edge=(1-ramp(0,.18f,depth))*ramp(.62f,.85f,b.x+a.z*.2f)*.46f;
  return blend(sky,(Vec){214,244,258},MAX(foam,edge));
}
static inline Vec spillColor(float u,float v,float edge,float plume,float body){
  float t=v-env[20];
  Vec a=noiseField(u*.119f,t*.53f),b=noiseField(u*.39f+a.x*.09f,t*1.37f),c=noiseField(u*.052f,t*.19f);
  float density=edge*.27f+a.x*.51f+b.y*.23f+c.x*.36f;
  if(density<.612f)return gray(-1);
  float fine=ramp(.57f,1.036f,density);
  float pulse=a.y*.67f+b.x*.46f+b.z*.28f+c.x*.56f-.19f;
  float white=SAT(fine*pulse*.941f+plume*.072f+body*.143f);
  float light=.67f*localCloud+.33f;
  return (Vec){srgb(LERP(.016f,.943f,white)*light),srgb(LERP(.052f,1.09f,white)*light),srgb(LERP(.082f,1.15f,white)*light)};
}
// Same cross-trail runoff field as the JS tyre survey and TSL fallMask.
static inline Vec wash(float u,float t,float grain){
  float shield=ramp(-48,-13,t)*(1-ramp(16,55,t));
  float eddy=.14f*sinfFast(9*u+1.57f*t)+.063f*sinfFast(25*u-2.23f*t)+.49f*(grain-.5f);
  float stream=ABS(t+.91f*u+eddy+.28f*sinfFast(4.2f*u));
  float lobe=ABS(t-3.85f+.48f*u-1.44f*eddy+.33f*sinfFast(5.43f*u+1.5708f));
  float trickle=ABS(t+8.07f+.77f*u+eddy+.19f*sinfFast(11*u+1.5708f));
  float flow=MAX(1-ramp(.39f,1.26f,stream),MAX(.86f*(1-ramp(.23f,.82f,lobe)),.66f*(1-ramp(.13f,.62f,trickle))));
  float earth=shield*(1-ramp(.93f,1.42f,ABS(u)));
  float low=.22f*sinfFast(1.71f*t+u*5)+.19f*sinfFast(.426f*t-13*u+1.5708f)+.13f*sinfFast(3.43f*t+21*u)+.52f*(grain-.5f);
  float clay=ramp(.04f,.66f,earth*(.63f+low));
  return (Vec){MAX(clay,.98f*earth),clay,MAX(flow,.84f*ramp(.94f,1.15f,earth*(.57f+low)))};
}
static inline Vec dirtColor(Mip level,int lod,float u,float v,float lateral,float water,float value,float su,float sv,Vec ray,float z){
  Vec shade=contact(su,sv);
  float edge=ABS(lateral);
  Vec c={0};
  if(edge<1.38f)c=rgb(sample(level,u,v,1));
  float grain=SAT(1.48f-c.x*.0067f);
  if(edge>.7f){
    Vec grass=sampleLevel(14,u*1.93f,v*2.1f,lod);
    Vec rock=sampleLevel(13,u*1.16f,v*1.34f,lod);
    float scree=ramp(1.09f,2.1f,edge+rock.x*.0022f-grass.y*.003f);
    Vec soil=blend((Vec){grass.x*.88f,grass.y*.99f,grass.z*.75f},rock,scree*.69f);
    float fringe=edge+(grass.x-94.f)*.00115f+(rock.x-108.f)*.00084f+.04f*sinfFast(v*11.7f);
    c=blend(c,soil,ramp(.865f,1.15f,fringe));
    value*=1-.2f*ramp(.68f,.9f,edge)*(1-ramp(1.03f,1.4f,edge))*water;
  }
  float pool=0,clay=0,damp=0,extra=0;
  if(edge>.13f&&edge<.76f&&water>.065f){
    float station=v*7,center=.44f+.026f*sinfFast(station*1.73f+lateral*3)+.014f*sinfFast(station*4.7f+lateral*8+1.57f);
    float hollow=.014f*sinfFast(station*3.21f+lateral*22.7f)+.017f*sinfFast(station*7.23f-lateral*16.65f+1.5708f);
    float channel=expMinus(square(ABS(lateral+hollow*ramp(.43f,.88f,water))-center)*LERP(74,38,ramp(.61f,1,water)));
    float wet=SAT(channel*(.13f+.94f*water)+.24f*(grain-.5f));
    damp=ramp(.21f,.45f,wet)*ramp(.07f,.25f,water);
    clay=ramp(.45f,.69f,wet)*ramp(.31f,.53f,water);
    pool=ramp(.694f,.824f,water+.077f*(grain-.5f))*ramp(.565f,.746f,wet);
  }
  float station=v*7;
  if(station>1257&&station<1360&&edge<1.45f){
    Vec runoff=wash(lateral,station-1305,grain);
    damp=MAX(damp,runoff.x);clay=MAX(clay,runoff.y);pool=MAX(pool,runoff.z);
    extra=runoff.y*.038f+runoff.z*.096f;
  }
  pool=ramp(.23f,.82f,pool);
  value*=(1-.225f*damp)*(1-.24f*clay)*(1-.38f*pool);
  float occlusion=(.36f+shade.y*.64f)*(.77f+shade.z*.23f);
  float light=shade.x;
  if(env[615]>0 && z<19.f){
    float dx=env[17]+z*ray.x-env[608],dz=env[19]+z*ray.z-env[609];
    float along=ABS(dx*env[610]-dz*env[611]),across=dx*env[611]+dz*env[610];
    float contact=SAT(1-square((along-.718f)*3.43f)-square(across*5.85f));
    float body=SAT(1-square(along*.72f)-square(across*1.54f));
    float toe=SAT(1-31.92f*(square(env[17]+z*ray.x-env[616])+square(env[19]+z*ray.z-env[617])));
    occlusion*=1-env[612]*(body*.28f+contact*.435f+toe*env[618]*.43f);
    if(light>.01f)light*=1-.96f*projectedRide(dx,env[18]+z*ray.y-env[614]-.91f,dz);
  }
  value*=occlusion;
  c.x*=value*(.48f+light*.64f);
  c.y*=value*(.565f+light*.46f);
  c.z*=value*(.67f+light*.26f);
  if(clay>.05f||pool>.02f){
    float ripple=sinfFast(u*117+v*201+env[20]*2.7f)*.0032f*(env[25]+.44f);
    Vec reflected=reflection(ray,ripple,z);
    float fresnel=.02f+.98f*fifth(1-SAT(ABS(ray.y)/root(ray.x*ray.x+ray.y*ray.y+ray.z*ray.z)));
    float reflectionGain=SAT((.18f*clay+.82f*pool)*fresnel+extra);
    float rim=(1-pool)*clay*MIN(env[13],.12f)*145.f;
    float f=reflectionGain*occlusion;
    c=(Vec){root(LERP(square(c.x),square(reflected.x)*env[14],f))+rim,root(LERP(square(c.y),square(reflected.y)*env[15],f))+rim,root(LERP(square(c.z),square(reflected.z)*env[16],f))+rim};
  }
  return c;
}
