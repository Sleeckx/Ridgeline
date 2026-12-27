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
  float pool=0,clay=0;
  if(edge>.13f&&edge<.76f&&water>.065f){
    float station=v*7,center=.44f+.026f*sinfFast(station*1.73f+lateral*3)+.014f*sinfFast(station*4.7f+lateral*8+1.57f);
    float hollow=.014f*sinfFast(station*3.21f+lateral*22.7f)+.017f*sinfFast(station*7.23f-lateral*16.65f+1.5708f);
    float channel=expMinus(square(ABS(lateral+hollow*ramp(.43f,.88f,water))-center)*LERP(74,38,ramp(.61f,1,water)));
    float wet=SAT(channel*(.13f+.94f*water)+.24f*(grain-.5f));
    float damp=ramp(.21f,.45f,wet)*ramp(.07f,.25f,water);
    clay=ramp(.45f,.69f,wet)*ramp(.31f,.53f,water);
    pool=ramp(.694f,.824f,water+.077f*(grain-.5f))*ramp(.565f,.746f,wet);
    pool=ramp(.23f,.82f,pool);
    value*=(1-.225f*damp)*(1-.24f*clay)*(1-.38f*pool);
  }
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
    float reflectionGain=SAT((.18f*clay+.82f*pool)*fresnel);
    float rim=(1-pool)*clay*env[13]*145.f;
    float f=reflectionGain*occlusion;
    c=(Vec){root(LERP(square(c.x),square(reflected.x)*env[14],f))+rim,root(LERP(square(c.y),square(reflected.y)*env[15],f))+rim,root(LERP(square(c.z),square(reflected.z)*env[16],f))+rim};
  }
  return c;
}
