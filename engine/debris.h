// Premultiplied scatter in a single back-to-front stream, depth-tested against
// the race, the rider, the forest and the mountains. All dimensions in metres.
API void particles(float *data,int count){
  for(int j=0;j<count;j++,data+=12){
    float px=data[0],py=data[1],pz=data[2],seed=data[3];
    float d=-(px*matrix[2]+py*matrix[6]+pz*matrix[10]+matrix[14]);
    if(d<=NEAR)continue;
    int type=(int)data[7];
    float z=1/d,k=focal*z;
    float x=(px*matrix[0]+py*matrix[4]+pz*matrix[8]+matrix[12])*k+W*.5f-.5f;
    float y=H*.5f-.5f-(px*matrix[1]+py*matrix[5]+pz*matrix[9]+matrix[13])*k;
    float rx=MAX(.86f,data[4]*k),ry=MAX(.86f,data[5]*k);
    float c=sinfFast(data[6]+1.57079633f),s=sinfFast(data[6]);
    float w=ABS(rx*c)+ABS(ry*s),h=ABS(rx*s)+ABS(ry*c);
    int left=ceiling(MAX(0,x-w)),right=ceiling(MIN(W,x+w));
    int top=ceiling(MAX(0,y-h)),bottom=ceiling(MIN(H,y+h));
    float red=srgb(data[8]),green=srgb(data[9]),blue=srgb(data[10]);
    float ax=c/rx,bx=s/rx,ay=-s/ry,by=c/ry;
    for(int row=top;row<bottom;row++){
      float dy=y-row;
      int base=row*W;
      for(int col=left;col<right;col++){
        int i=base+col;
        if(Z[i]>z)continue;
        float dx=col-x,u=dx*ax+dy*bx,v=dx*ay+dy*by;
        float r=u*u+v*v;
        if(r>=1)continue;
        float t=1-r,alpha=data[11],l=1;
        switch(type){
          case 0:{
            float tick=env[20]*.013f;
            u32 noise=cloudSample(.24f*u+seed+tick,.24f*v+seed*3.47f+tick);
            float density=(noise&255)*.88f+((noise>>8)&255)*.47f+((noise>>16)&255)*.12f;
            alpha*=SAT(density*.00639f-.46f)*t*t*1.25f;
          }break;
          case 1:alpha*=t*t*.56f+.44f*(1-ramp(0,.29f,r));break;
          case 2:{
            float facet=u*.53f+v*.82f+(seed-.5f)*.31f;
            alpha*=(1-ramp(.57f,.72f,ABS(facet)))*(1-ramp(.61f,.96f,r));
            l=.67f+.69f*ramp(.07f,.17f,facet);
          }break;
          case 3:{
            alpha*=SAT(t*1.8f);
            l=.67f+.33f*ramp(.37f,.79f,r)+.87f*(1-ramp(0,.18f,square(u+.26f)+square(v-.41f)));
          }break;
          case 4:{
            float stripe=sinfFast(v*11.7f+seed*37+env[20]*.23f);
            alpha*=t*t*(1+.26f*stripe);
          }break;
        }
        Vec p=rgb(rgba[i]);
        rgba[i]=pack(LERP(p.x,red*l,alpha),LERP(p.y,green*l,alpha),LERP(p.z,blue*l,alpha));
      }
    }
  }
}
