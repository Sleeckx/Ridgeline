#include <wasm_simd128.h>

// The depth plane is dead after particles. Resolve into it, rather than
// allocating a third framebuffer or feeding filtered samples back in.
static inline int contrast(u32 a,u32 b){
  int r=(int)(a&255)-(int)(b&255);
  int g=(int)((a>>8)&255)-(int)((b>>8)&255);
  int t=(int)((a>>16)&255)-(int)((b>>16)&255);
  return r*r+g*g+t*t;
}
static inline float endpoint(int i,int span,int across,Vec c,Vec edge){
  Vec a=rgb(rgba[i+span]),b=rgb(rgba[i+span+across]);
  return (a.x+b.x-2*c.x)*edge.x+(a.y+b.y-2*c.y)*edge.y+(a.z+b.z-2*c.z)*edge.z-1;
}
static inline u32 resolveEdge(int i,int x,int y,int reach){
  u32 center=rgba[i];
  int left=contrast(center,rgba[i-1]),right=contrast(center,rgba[i+1]);
  int up=contrast(center,rgba[i-W]),down=contrast(center,rgba[i+W]);
  int h=left>right?left:right,v=up>down?up:down;
  int strong=h>=v?h:v;
  if(strong<540)return center;
  int normal=h>=v?(left>right?-1:1):(up>down?-W:W);
  int tangent=h>=v?W:1;
  Vec c=rgb(center),b=rgb(rgba[i+normal]);
  float inv=1.f/strong;
  Vec edge={(b.x-c.x)*inv,(b.y-c.y)*inv,(b.z-c.z)*inv};
  float a=endpoint(i,tangent,normal,c,edge),d=endpoint(i,-tangent,normal,c,edge);
  float weight=SAT(MAX(a,d))*.345f;
  int room=h>=v?(y<H-1-y?y:H-1-y):(x<W-1-x?x:W-1-x);
  if(reach>=3&&room>=3&&weight<.224f){
    float e=endpoint(i,3*tangent,normal,c,edge)-ABS(a);
    float f=endpoint(i,-3*tangent,normal,c,edge)-ABS(d);
    weight=MAX(weight,.224f*SAT(MAX(e,f)));
    if(reach>=6&&room>=6&&weight<.114f){
      e=endpoint(i,6*tangent,normal,c,edge)-ABS(a);
      f=endpoint(i,-6*tangent,normal,c,edge)-ABS(d);
      weight=MAX(weight,.114f*SAT(MAX(e,f)));
    }
  }
  float thin=MAX(MIN(left,right),MIN(up,down))*inv;
  weight=LERP(weight,MIN(.21f,weight+.077f),thin)*SAT((strong-540)*.00114f);
  Vec result=blend(c,b,weight);
  return pack(result.x+.5f,result.y+.5f,result.z+.5f);
}
// One RGB test per pixel, never separate coverage on the three channels.
static inline v128_t exceeds(v128_t a,v128_t b,int limit){
  v128_t d=wasm_v128_or(wasm_u8x16_sub_sat(a,b),wasm_u8x16_sub_sat(b,a));
  return wasm_i32x4_ne(wasm_u8x16_gt(d,wasm_i8x16_splat(limit)),wasm_i32x4_splat(0));
}
static inline v128_t shortEdge(v128_t c,v128_t l,v128_t r,v128_t u,v128_t d){
  // A stair corner has contrast across both axes. Preserve straight
  // cables and give isolated one-pixel details a lighter correction.
  v128_t h=exceeds(l,r,24),v=exceeds(u,d,24);
  v128_t mean=wasm_u8x16_avgr(wasm_u8x16_avgr(l,r),wasm_u8x16_avgr(u,d));
  v128_t thin=wasm_v128_andnot(exceeds(mean,c,31),wasm_v128_or(h,v));
  v128_t mid=wasm_u8x16_avgr(c,mean);
  v128_t fine=wasm_v128_bitselect(wasm_u8x16_avgr(c,mid),c,thin);
  return wasm_v128_bitselect(mid,fine,wasm_v128_and(h,v));
}
API void antialias(int reach){
  u32 *out=(u32*)Z;
  __builtin_memcpy(out,rgba,W*H*sizeof(u32));
  for(int y=1;y<H-1;y++){
    int x=1;
    // Reject four low-contrast pixels at once. If every colour channel
    // differs by at most 13, the squared RGB distance is at most 507.
    for(;x+4<W;x+=4){
      int i=y*W+x;
      const u32 *p=rgba+i;
      v128_t c=wasm_v128_load(p),l=wasm_v128_load(p-1),r=wasm_v128_load(p+1);
      v128_t u=wasm_v128_load(p-W),d=wasm_v128_load(p+W);
      if(reach==1){
        wasm_v128_store(out+i,shortEdge(c,l,r,u,d));
        continue;
      }
      v128_t hi=wasm_u8x16_max(wasm_u8x16_max(l,r),wasm_u8x16_max(u,d));
      v128_t lo=wasm_u8x16_min(wasm_u8x16_min(l,r),wasm_u8x16_min(u,d));
      v128_t diff=wasm_u8x16_max(wasm_u8x16_sub_sat(hi,c),wasm_u8x16_sub_sat(c,lo));
      u32 mask=wasm_i8x16_bitmask(wasm_u8x16_gt(diff,wasm_i8x16_splat(13)));
      while(mask){
        int k=__builtin_ctz(mask)>>2;
        out[i+k]=resolveEdge(i+k,x+k,y,reach);
        mask&=~(15u<<(4*k));
      }
    }
    for(;x<W-1;x++)out[y*W+x]=resolveEdge(y*W+x,x,y,reach);
  }
}
