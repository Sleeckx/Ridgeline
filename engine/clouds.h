// The same world-aligned 256 x 256 x 32 water, direct, ambient and erosion
// field consumed by the GPU. Integrate in linear colour before display.
static const float cloudFloor=1450.f,cloudDepth=1792.f,period=12288.f;
static inline u32 volumeSlice(const u32* data,int i,int j,int s,int t){
  int i1=(i+1)&255,j1=(j+1)&255;
  return bi(bi(data[j*256+i],data[j*256+i1],s),bi(data[j1*256+i],data[j1*256+i1],s),t);
}
static inline u32 sampleFog(float u,float v,float h){
  float x=frac(u)*256,y=frac(v)*256,z=MIN(30.9999f,MAX(0,h*32));
  int i=(int)x,j=(int)y,k=(int)z,s=(int)((x-i)*256),t=(int)((y-j)*256);
  const u32* p=cloudData+k*65536;
  return bi(volumeSlice(p,i,j,s,t),volumeSlice(p+65536,i,j,s,t),(int)((z-k)*256));
}
static inline float cirrus(float x,float z){
  float u=x*.000057f+env[23]*.64f+.45f,v=z*.000057f+env[24]*.64f+.45f;
  u32 a=cloudSample(u,v),b=cloudSample(u*3.21f-env[23]*.43f,v*4.87f-env[24]*.43f);
  float value=((a&255)*.84f+((a>>8)&255)*.12f+((b>>8)&255)*.155f-(b&255)*.1f)*.00392157f;
  return ramp(.552f,.751f,value);
}
static inline float cloudTransmission(float x,float y,float z){
  float d=MAX(0,cloudFloor-y)/env[7],e=(4700.f-y)/env[7];
  u32 cell=sampleFog((x+env[6]*d)/period+env[23],(z+env[8]*d)/period+env[24],(y-cloudFloor)/cloudDepth);
  return .688f+.312f*((cell>>8)&255)*.00392157f-.051f*cirrus(x+env[6]*e,z+env[8]*e);
}
static inline Vec vapor(Vec base,Vec ray,float limit){
  if(ray.y<=.08f)return base;
  float start=(cloudFloor-env[18])/ray.y;
  float stop=MIN(limit,MIN(11600.f,start+cloudDepth/ray.y));
  if(stop<=start)return base;
  float u0=env[17]/period+env[23]+start*ray.x/period;
  float v0=env[19]/period+env[24]+start*ray.z/period;
  float du=ray.x/period,dv=ray.z/period,dh=ray.y/cloudDepth;
  float su=u0+506*du+.001953125f,sv=v0+506*dv+.001953125f;
  float wx=env[20]*.0027f,wz=env[20]*-.0018f;
  Vec broad=rgb(cloudSample(su*1.1f+wx-.001953125f,sv*1.1f+wz-.001953125f));
  Vec curl=rgb(cloudSample(sv*3.47f-wx*1.4f-.001953125f,su*3.47f-wz*1.4f-.001953125f));
  u0+=((broad.x-127.5f)*152+(curl.x-127.5f)*78)/(255*period);
  v0+=((broad.y-127.5f)*115+(curl.y-127.5f)*57)/(255*period);
  float h0=((broad.z-127.5f)*78+(curl.z-127.5f)*38)/(255*cloudDepth);
  int steps=W<340?22:34;
  float step=2290.f/steps,distance=stop-start,t=0;
  float trans=1,direct=0,ambient=0,edge=0;
  for(int k=steps;k>0&&t<distance;k--){
    float left=distance-t,small=MAX(step,left/k*(1-.55f*ramp(0,14,k)));
    float at=t+small*.5f;
    float u=u0+du*at,v=v0+dv*at,h=h0+dh*at;
    u32 a=sampleFog(u,v,h);
    float stride=MIN(left,MAX(small,(a>>24)*3.45882f-65.f));
    t+=stride;
    if(!(a&255))continue;
    u32 fine=cloudSample((u+.001953125f)*4.7f+(h+.015625f)*.73f+wx-.001953125f,
      (v+.001953125f)*4.7f+(h+.015625f)*.41f+wz-.001953125f);
    float density=ramp(.01f,.835f,(a&255)*.00392157f*(((fine>>16)&255)*.002706f+((fine>>8)&255)*.002157f+.397f));
    float drop=trans*(1-expMinus(density*stride*.0061f));
    float light=((a>>8)&255)*.00392157f*drop;
    direct+=light*(1.1f-.42f*expMinus(density*2.8f));
    ambient+=((a>>16)&255)*.00392157f*drop;
    edge+=light*(1-density);
    trans-=drop;
    if(trans<.008f)break;
  }
  if(trans>=.9999f)return base;
  float f=eighth(SAT(solar(ray))),g=fifth(f)*f;
  float glow=(.46f*f+1.47f*g+3.25f*square(square(g)))*(direct+edge*1.8f);
  float alpha=1-trans;
  Vec out={base.x*trans+.085f*alpha+.091f*ambient+1.4f*direct+glow,
    base.y*trans+.116f*alpha+.123f*ambient+1.01f*direct+.795f*glow,
    base.z*trans+.203f*alpha+.201f*ambient+.651f*direct+.546f*glow};
  return blend(base,out,expMinus(start*.000041f)*(1-ramp(8300,11600,start)));
}
static inline Vec veilPeak(Vec color,Vec ray,float z){
  if(env[18]+ray.y*z<=cloudFloor)return color;
  float norm=root(ray.x*ray.x+ray.y*ray.y+ray.z*ray.z);
  Vec base={square(color.x/255),square(color.y/255),square(color.z/255)};
  Vec out=vapor(base,(Vec){ray.x/norm,ray.y/norm,ray.z/norm},z*norm);
  return (Vec){255*root(out.x),255*root(out.y),255*root(out.z)};
}
