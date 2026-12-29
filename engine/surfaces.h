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
// Project the reflected ray into the current opaque depth field. Travel
// linearly in reciprocal depth. Reject near occluders, disocclusions and
// off-screen samples, fading back to the physical skyline at the bounds.
static inline Vec nearMirror(Vec origin,Vec out,float z,Vec distant,float strength){
  float forward=-(out.x*matrix[2]+out.y*matrix[6]+out.z*matrix[10]);
  if(forward<.23f||env[28]<.01f||strength<.02f)return distant;
  float u=(origin.x*matrix[0]+origin.y*matrix[4]+origin.z*matrix[8])*focal;
  float v=-(origin.x*matrix[1]+origin.y*matrix[5]+origin.z*matrix[9])*focal;
  float du=(out.x*matrix[0]+out.y*matrix[4]+out.z*matrix[8])*focal/forward-u;
  float dv=-(out.x*matrix[1]+out.y*matrix[5]+out.z*matrix[9])*focal/forward-v;
  u+=W*.5f;v+=H*.5f;
  float start=.036f;
  for(int j=0;j<7;j++){
    float q=.102f+j*.14f,x=u+q*du,y=v+q*dv;
    if(x<1||x>=W-1||y<1||y>=H-1)break;
    float depth=Z[(int)y*W+(int)x]*z;
    if(depth>1-q&&depth<.975f){
      float t=MAX(start,1-depth);
      int col=(int)(u+t*du),row=(int)(v+t*dv);
      int k=row*W+col;
      float error=ABS(1-t-Z[k]*z);
      float edge=MIN(MIN(col,W-1-col),MIN(row,H-1-row));
      float blendWeight=env[28]*strength*ramp(0,12,edge)*(1-ramp(.025f,.14f,error))*ramp(.04f,.19f,t);
      return blend(distant,rgb(rgba[k]),blendWeight);
    }
    start=q;
  }
  return distant;
}
// The same world-space chart as src/current.js. The fourth channel is
// optical thickness and remains independent of the advected foam.
static inline u32 riverSample(Mip chart,float x,float z){
  return sample(chart,(x*6-.5f)/(chart.w-1),(z*6-.5f)/(chart.h-1),0);
}
// Same two rectangular surveys and metre scale as src/current.js.
static inline u32 shoreSample(Mip chart,float x,float z,int gorge){
  float u=gorge?(x+176)*2:(x+296)*3;
  float v=gorge?(-z-448)*2+768:(-z-1040)*3;
  return sample(chart,(u-.5f)/(chart.w-1),(v-.5f)/(chart.h-1),0);
}
static inline u32 wavelets(Mip chart,float u,float v){
  return sample(chart,(frac(u)*320+.5f)/(chart.w-1),(frac(v)*320+2784.5f)/(chart.h-1),0);
}
static inline Vec waveTint(u32 value){
  Vec t=rgb(value);
  return (Vec){t.x/255.f,t.y/255.f,t.z/255.f};
}
// Negative water kinds carry the coastal chart's range in metres.
// Outside its survey, do not extend the last row of breakers to infinity.
static inline Vec coast(Mip chart,float u,float v,float range){
  if(u<0||u>1||v<0||v>1)return (Vec){range,0,0};
  Vec q=rgb(sample(chart,u,v,0));
  return (Vec){q.x*(range/255.f),q.y/127.5f-1,q.z/127.5f-1};
}
static inline float seaPhase(float x,float z,float kx,float kz){
  return x*kx+z*kz-env[20]*root(9.81f*root(kx*kx+kz*kz));
}
// Propagate the returning crest from the impact point. Its phase agrees
// with the incident crest at distance zero, so the water rises at contact.
static inline float seaHeight(Vertex p,Mip chart){
  Vec shore=coast(chart,p.u,p.v,-p.b);
  float phase=seaPhase(p.x,p.z,p.r,p.g);
  float normal=p.r*shore.y+p.g*shore.z;
  float reflected=SAT(-normal/root(MAX(.0001f,p.r*p.r+p.g*p.g)))*(1-ramp(0,7,shore.x));
  return .113f*sinfFast(phase)+.084f*reflected*sinfFast(phase-2*normal*shore.x);
}
static inline Vec lakeSurface(Mip chart,float u,float v,float depth,float wake,float kind,Vec ray,float z,float *alpha){
  const int ocean=kind<0,flow=ocean||kind>1.21f,current=kind>2;
  float clock=env[20],wind=clock*.009f;
  const float flats=current?1-ramp(2.5f,3.5f,kind):0,rapid=ramp(3.5f,4.5f,kind);
  const float x=env[17]+ray.x*z,w=env[19]+ray.z*z;
  const float near=1-ramp(9,53,z);
  const float sunlit=localCloud*(current?.43f+.57f*depth:1);
  Vec a,b;
  float speed=0,fold=0,shore=0,shallows=0,ripple=0,turnX=0,turnZ=0;
  if(ocean){
    Vec edge=coast(chart,u,v,-kind);
    shore=edge.x;
    float kx=depth,kz=wake,k=root(MAX(.0001f,kx*kx+kz*kz));
    float nx=edge.y,nz=edge.z,dot=(kx*nx+kz*nz)/k;
    float local=1-ramp(0,7,shore),exposed=SAT(-dot);
    float phase=seaPhase(x,w,kx,kz),back=phase-2*dot*k*shore;
    // Project the incident velocity onto the tangent. Cross-fade two
    // short advection steps to avoid indefinitely stretching the foam.
    float vx=kx/k-local*dot*nx,vz=kz/k-local*dot*nz;
    float t=frac(clock*.39f)-.5f,s=frac(t+1)-.5f;
    Vec first=noiseField((x-3*t*vx)*.019f,(w-3*t*vz)*.019f);
    Vec second=noiseField((x-3*s*vx)*.019f,(w-3*s*vz)*.019f);
    a=blend(first,second,ABS(t)*2);
    b=noiseField(w*.049f-wind,x*.049f-1.6f*wind);
    float lift=.5f+.5f*sinfFast(phase);
    float returning=.5f+.5f*sinfFast(back+2.7f*shore+b.y);
    float spread=(1.03f+2.6f*exposed)*(.59f+.73f*lift)+MAX(0,3.2f*a.x-.88f);
    wake=(1-ramp(.03f,spread,shore))*(.46f+.33f*exposed+.28f*lift)
         +local*(.14f+.28f*exposed)*returning;
    wake=SAT(wake);
    shallows=1-ramp(.06f,2.4f,shore);
    depth=.57f+.43f*(1-local);
    // The reflected slope reverses only the normal component.
    float forward=.12f*sinfFast(phase-1.571f),rebound=.092f*local*exposed*sinfFast(back-1.571f);
    turnX=forward*kx+rebound*(kx-2*dot*k*nx);
    turnZ=forward*kz+rebound*(kz-2*dot*k*nz);
  }else if(current){
    float sx=x+100,sy=-w-1636;
    u32 field=riverSample(chart,sx,sy);
    float vx=((float)(field&255)-128)*(7.f/126),vy=((float)((field>>8)&255)-128)*(7.f/126);
    depth=SAT(((float)(field>>24)-64)/191.f);
    wake=MAX(wake,((field>>16)&255)*.00392157f);
    speed=SAT(root(square(vx)+square(vy))*.21f);
    float t=.94f*clock+sx*.027f+sy*.018f;
    float f=frac(t)-.5f,g=frac(t+.5f)-.5f,fade=ABS(f)*2;
    float ax=sx-vx*(f/.94f),az=sy-vy*(f/.94f),bx=sx-vx*(g/.94f),bz=sy-vy*(g/.94f);
    int step=(int)(fade*256);
    u32 sea=bi(wavelets(chart,ax*.124f,az*.124f),wavelets(chart,bx*.124f,bz*.124f),step);
    a=waveTint(sea);
    fold=((sea>>24)/255.f-.621f)*1.52f;
    if(near>.025f&&env[28]>.36f){
      float gx=clock*.047f,gy=-clock*.073f;
      u32 ripples=bi(wavelets(chart,az*.333f+gx,ax*.333f+gy),wavelets(chart,bz*.333f+gx,bx*.333f+gy),step);
      b=waveTint(ripples);
      fold+=((ripples>>24)/255.f-.621f)*.52f;
    }else b=(Vec){.5f,.5f,.31f};
  }else{
    a=noiseField(u*.38f+wind,v*1.71f-wind);
    b=noiseField(v*1.34f-1.6f*wind,u*.83f+2.2f*wind);
    u32 field=shoreSample(chart,x,w,flow);
    depth=(field&255)/255.f;
    shore=((field>>16)&255)*(20.f/255.f);
    shallows=1-ramp(.03f,2.4f,shore);
    if(shallows>0)ripple=shallows*sinfFast(shore*12+clock*3.4f+b.y*6);
  }
  const float impact=flow?wake:0;
  const float rim=a.y+b.x*.39f;
  const float rough=flow?1:.44f;
  const float swell=.0038f*sinfFast(x*.62f+w*.83f-clock*.67f);
  const float soften=1-.63f*ramp(10,104,z);
  float dx=(.035f*(a.x+b.y-1)+swell)*soften*rough,dy=((.064f*(a.y+b.x-1)+swell)*rough+impact*rim*.081f)*soften;
  dx+=ripple*.009f*soften;dy+=ripple*.014f*soften;
  if(ocean){
    // Blend unresolved ripples into the horizon over their projected
    // footprint to keep the near-horizontal reflections from striping.
    float resolved=1-ramp(.23f,1.83f,z/(focal*MAX(.001f,ABS(ray.y))));
    float chop=.28f+.72f*resolved;
    dx=dx*chop+turnX*resolved;
    dy=dy*chop+turnZ*resolved;
  }
  if(current){
    float wave=(.112f+.209f*rapid+.34f*wake+.181f*speed)*(.21f+.79f*near)*(1-.53f*flats);
    dx=wave*(a.x-.5f+.61f*near*(b.y-.5f));
    dy=wave*(a.y-.5f+.61f*near*(b.x-.5f))+.032f*speed;
  }
  Vec view=unit(ray);
  float mu=SAT(-view.y-view.x*dx-view.z*dy);
  Vec bent={view.x+2*mu*dx,view.y,view.z+2*mu*dy};
  Vec out=unit((Vec){bent.x,bent.y+2*mu,bent.z});
  Vec reflected=reflection(bent,-2*(view.x*dx+view.z*dy),z);
  float fresnel=.02f+.98f*fifth(1-mu);
  float f=(flow?.113f:.212f)+.72f*fresnel;
  float shade=0;
  if(!current){
    reflected=nearMirror(ray,out,z,reflected,.87f*(1-impact));
    if(!ocean&&shore<18){
      float t0=shore+.77f+dy*7;
      u32 first=shoreSample(chart,x+out.x*t0,w+out.z*t0,flow);
      float t1=t0+((first>>16)&255)*(20.f/255.f)+1.61f;
      u32 second=shoreSample(chart,x+out.x*t1,w+out.z*t1,flow);
      float bank=MAX(((first>>8)&255)*(15.f/255.f)-out.y*t0,((second>>8)&255)*(15.f/255.f)-out.y*t1);
      shade=MAX(.92f*shallows,ramp(-.19f,.47f,bank)*(1-ramp(7,18,shore)));
      reflected=blend(reflected,(Vec){40,57,62},.89f*shade);
    }
  }
  else if(near>.01f){
    float stride=.84f+4.5f*dx;
    u32 edge=riverSample(chart,x+100+out.x*stride,-w-1636-out.z*stride);
    float bank=(1-ramp(66,166,(float)(edge>>24)))*near;
    reflected=blend(reflected,(Vec){43,60,69},bank*.92f);
    if(env[28]>.53f&&f>.26f)reflected=nearMirror(ray,out,z,reflected,(1-impact)*near*.7f);
  }
  float deep=ramp(.04f,.96f,depth+(b.y-.5f)*.14f);
  Vec base;
  float light=(sunlit*.84f+.17f)*(flow?1:1-.69f*wake)*(1-.61f*shallows);
  float caustic=(1-ramp(.011f,.069f,ABS(a.x+b.y-1)))*(1-deep)*(1-f)*(.46f+a.z)*soften;
  if(current){
    deep=ramp(.025f,.87f,depth);
    base=blend((Vec){54+20*flats,128-15*flats,115-25*flats},(Vec){20+9*flats,80,93-10*flats},deep);
    float close=1-ramp(.015f,.39f,depth);
    light*=1-.53f*close;
    caustic*=1-close;
  }else if(flow)base=blend((Vec){35,107,126},(Vec){13,45,73},deep);
  else base=blend((Vec){63,120,99},(Vec){13,77,82},deep);
  base.x+=caustic*14;base.y+=caustic*34;base.z+=caustic*27;
  float glow=SAT(solar(out));
  glow=eighth(eighth(eighth(glow)))*glow;glow=glow*glow*3.55f*65025.f;
  glow*=1-shade;
  Vec sky={root(LERP(square(base.x)*light,square(reflected.x),f)+glow),
    root(LERP(square(base.y)*light,square(reflected.y),f)+glow*.73f),
    root(LERP(square(base.z)*light,square(reflected.z),f)+glow*.47f)};
  float foam=impact*ramp(.63f,1.136f,rim+b.z*.51f);
  if(ocean)foam=impact*(.22f+.78f*ramp(.66f,1.23f,rim+b.z*.45f+.37f*(b.y-.5f)));
  if(current){
    float lace=a.z*.64f+b.z*.4f-.32f;
    float streak=wake*.879f+lace*(near*.9f+.1f)+fold*(near*.47f+.53f);
    foam=ramp(.46f,1.22f,streak)*ramp(.068f,.44f,wake);
  }
  float film=current?depth:depth+.033f*ripple+.074f*(a.x-.5f);
  *alpha=MAX(ramp(current?.008f:.026f,current?.53f:.73f,film),foam*ramp(0,current?.12f:.15f,depth));
  float tint=root((.68f*sunlit+.27f)*(.64f+b.y*.59f)*(current?.74f+.26f*ramp(.015f,.39f,depth):1));
  return blend(sky,(Vec){222*tint,243*tint,253*tint},foam*.87f+.105f*impact);
}
static inline Vec spillColor(float u,float v,float edge,float plume,float body){
  float t=v-env[20];
  Vec a=noiseField(u*.119f,t*.53f),b=noiseField(u*.39f+a.x*.09f,t*1.37f),c=noiseField(u*.052f,t*.19f);
  float density=edge*.27f+a.x*.51f+b.y*.23f+c.x*.36f;
  if(density<.612f)return gray(-1);
  float fine=ramp(.57f,1.036f,density);
  float pulse=a.y*.67f+b.x*.46f+b.z*.28f+c.x*.56f-.19f;
  float white=SAT(fine*pulse*.784f+plume*.092f+body*.071f);
  float thin=.52f*(1-ramp(.62f,1.04f,density));
  float light=.67f*localCloud+.33f;
  return (Vec){srgb((LERP(.012f,.955f,white)+.16f*thin)*light),srgb((LERP(.065f,1.086f,white)+.42f*thin)*light),srgb((LERP(.096f,1.16f,white)+.49f*thin)*light)};
}
// Same cross-trail runoff field as the JS tyre survey and TSL fallMask.
static inline Vec wash(float u,float offset,float grain,float lip){
  // Length, angle, channel width and secondary strand from runoffProfiles.
  float stretch=1,angle=0,width=1,branch=.86f;
  if(lip==1037){stretch=.94f;angle=-.96f;width=1.21f;branch=.93f;}
  if(lip==2082){stretch=.83f;angle=.93f;width=1.61f;branch=0;}
  if(lip==2254){stretch=.79f;angle=-.56f;width=.74f;branch=.34f;}
  const float along=offset/stretch,t=(offset+angle*u)*width;
  float shield=ramp(-48,-13,along)*(1-ramp(16,55,along));
  float eddy=.14f*sinfFast(9*u+1.57f*t)+.063f*sinfFast(25*u-2.23f*t)+.49f*(grain-.5f);
  float stream=ABS(t+.91f*u+eddy+.28f*sinfFast(4.2f*u));
  float lobe=ABS(t-3.85f+.48f*u-1.44f*eddy+.33f*sinfFast(5.43f*u+1.5708f));
  float trickle=ABS(t+8.07f+.77f*u+eddy+.19f*sinfFast(11*u+1.5708f));
  float flow=MAX(1-ramp(.39f,1.26f,stream),MAX(branch*(1-ramp(.23f,.82f,lobe)),lip==1305?.66f*(1-ramp(.13f,.62f,trickle)):0));
  float earth=shield*(1-ramp(.93f,1.42f,ABS(u)));
  float low=.22f*sinfFast(1.71f*t+u*5)+.19f*sinfFast(.426f*t-13*u+1.5708f)+.13f*sinfFast(3.43f*t+21*u)+.52f*(grain-.5f);
  float clay=ramp(.04f,.66f,earth*(.63f+low)*stretch);
  return (Vec){MAX(clay,.98f*earth),clay,MAX(flow,.84f*ramp(.94f,1.15f,earth*(.57f+low)))};
}
// Share only the distant radiance of rough, wet soil within a 2x2 quad.
// The silhouette of each puddle, sun glints, tread and the Fresnel term
// stay at pixel resolution. Never reuse samples across frames or on lakes.
typedef struct {u32 frame,quad;Vec tone;} WetProbe;
static WetProbe wetProbes[4096];
static inline Vec wetReflection(Vec ray,float ripple,float z,float weight,int x,int y){
  if(env[28]>.63f||weight>.32f)return reflection(ray,ripple,z);
  u32 quad=(x>>1)+(y>>1)*((W+1)>>1);
  WetProbe *p=wetProbes+(quad&4095);
  if(p->frame!=generation||p->quad!=quad){
    p->tone=reflection(ray,ripple,z);
    p->frame=generation;p->quad=quad;
  }
  return p->tone;
}
static __attribute__((noinline)) Vec dirtColor(Mip level,int lod,float u,float v,float lateral,float water,float value,float su,float sv,Vec ray,float z,int px,int py){
  Vec shade=contact(su,sv);
  float edge=ABS(lateral);
  Vec c={0};
  if(edge<1.38f)c=rgb(sample(level,u,v,1));
  float grain=SAT(1.48f-c.x*.0067f);
  if(edge>.7f){
    Vec grass,rock;
    float cliff=0;
    if(water<-.059f){
      float x=env[17]+z*ray.x,y=env[18]+z*ray.y,q=env[19]+z*ray.z;
      cliff=ramp(.059f,.37f,-water);
      grass=sampleLevel(14,(q+x*.67f)*.297f,(y-x*.65f)*.328f,lod);
      rock=sampleLevel(13,(q+x*.46f)*.182f,(y+x*.08f)*.193f,MAX(0,lod-1));
    }else{
      grass=sampleLevel(14,u*1.93f,v*2.1f,lod);
      rock=sampleLevel(13,u*1.16f,v*1.34f,lod);
    }
    float scree=MAX(cliff,ramp(1.09f,2.1f,edge+rock.x*.0022f-grass.y*.003f)*(.69f+.31f*cliff));
    Vec soil=blend((Vec){grass.x*.88f,grass.y*.99f,grass.z*.75f},
      (Vec){rock.x*(1-.19f*cliff),rock.y*(1-.08f*cliff),rock.z},scree);
    float fringe=edge+(grass.x-94.f)*.00115f+(rock.x-108.f)*.00084f+.04f*sinfFast(v*11.7f);
    c=blend(c,soil,ramp(.865f,1.15f,fringe));
    value*=1-.2f*ramp(.68f,.9f,edge)*(1-ramp(1.03f,1.4f,edge))*water;
  }
  float pool=0,clay=0,damp=0,extra=0;
  if(edge>.13f&&edge<.76f&&water>.07f&&ABS(edge-.44f)<.26f){
    float station=v*7,center=.44f+.026f*sinfFast(station*1.73f+lateral*3)+.014f*sinfFast(station*4.7f+lateral*8+1.57f);
    float offset=lateral;
    if(water>.43f){
      float hollow=.014f*sinfFast(station*3.21f+lateral*22.7f)+.017f*sinfFast(station*7.23f-lateral*16.65f+1.5708f);
      offset+=hollow*ramp(.43f,.88f,water);
    }
    float channel=expMinus(square(ABS(offset)-center)*LERP(74,38,ramp(.61f,1,water)));
    float wet=SAT(channel*(.13f+.94f*water)+.24f*(grain-.5f));
    damp=ramp(.21f,.45f,wet)*ramp(.07f,.25f,water);
    clay=ramp(.45f,.69f,wet)*ramp(.31f,.53f,water);
    pool=ramp(.694f,.824f,water+.077f*(grain-.5f))*ramp(.565f,.746f,wet);
  }
  float station=v*7;
  float lip=station<1171?1037:station<1694?1305:station<2168?2082:2254;
  if(station>lip-48&&station<lip+55&&edge<1.45f){
    Vec runoff=wash(lateral,station-lip,grain,lip);
    damp=MAX(damp,runoff.x);clay=MAX(clay,runoff.y);pool=MAX(pool,runoff.z);
    extra=runoff.y*.038f+runoff.z*.096f;
  }
  pool=ramp(.23f,.82f,pool);
  if(damp>.01f&&z<23&&edge<.59f){
    float off=ABS(edge-.435f-.019f*sinfFast(station*.79f));
    float lug=sinfFast(station*32.4f+off*87+grain*2.1f+1.57f);
    float groove=(1-ramp(.014f,.057f,off))*(1-ramp(4,23,z))*damp*(1-pool)*ramp(-.43f,.31f,lug);
    value*=1-.36f*groove;
    c.x+=clay*(1-pool)*grain*13.f;
  }
  value*=(1-.225f*damp)*(1-.24f*clay)*(1-.38f*pool);
  float occlusion=(.29f+shade.y*.71f)*(.77f+shade.z*.23f);
  float light=shade.x;
  if(env[615]>0&&light>.01f)
    light*=1-.96f*rideReceive(env[17]+z*ray.x,env[18]+z*ray.y,env[19]+z*ray.z);
  value*=occlusion;
  c.x*=value*(.415f+light*.756f);
  c.y*=value*(.49f+light*.59f);
  c.z*=value*(.61f+light*.363f);
  if(clay>.05f||pool>.02f){
    float fresnel=.02f+.98f*fifth(1-SAT(ABS(ray.y)/root(ray.x*ray.x+ray.y*ray.y+ray.z*ray.z)));
    float reflectionGain=SAT((.18f*clay+.82f*pool)*fresnel+extra);
    float rim=(1-pool)*clay*MIN(env[13],.12f)*145.f;
    float f=reflectionGain*occlusion;
    if(f>=.004f){
      float ripple=sinfFast(u*117+v*201+env[20]*2.7f)*.0032f*(env[25]+.44f);
      Vec reflected=wetReflection(ray,ripple,z,f,px,py);
      c=(Vec){root(LERP(square(c.x),square(reflected.x)*env[14],f)),root(LERP(square(c.y),square(reflected.y)*env[15],f)),root(LERP(square(c.z),square(reflected.z)*env[16],f))};
    }
    c.x+=rim;c.y+=rim;c.z+=rim;
  }
  if(env[623]>.001f&&z<8.f){
    float dx=env[17]+z*ray.x-env[608]+.718f*env[610],dz=env[19]+z*ray.z-env[609]-.718f*env[611];
    float along=dz*env[622]-dx*env[621],side=ABS(dx*env[622]+dz*env[621]);
    if(along>-.075f&&along<3.8f&&side<.99f){
      float strength=ramp(-.075f,.064f,along)*(1-ramp(1.37f,3.8f,along))*env[623];
      float displaced=side+.046f*(grain-.5f);
      float lugs=sinfFast(station*61.5f+side*36+grain*2.4f);
      float imprint=1-(1-ramp(.047f,.095f,displaced))*strength*(.215f*lugs+.53f)*(.57f*damp+.4f)*.67f;
      float ripple=ABS(displaced-.08f-.203f*along);
      float foam=(1-ramp(.014f,.093f,ripple))*strength*pool*(grain*.58f+.38f);
      c=(Vec){c.x*imprint+92*foam,c.y*imprint+131*foam,c.z*imprint+142*foam};
    }
  }
  return c;
}
