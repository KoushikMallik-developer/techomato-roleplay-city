// Small geometry helpers for the character tools: rays, nearest points and a cloth that falls over a body.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <float.h>
typedef struct { float lo[3], hi[3]; int l, r, s, n; } Node;
typedef struct { Node *nodes; int nn; int *idx; const float *v; const int *t; int nt; float *c; } BVH;
#define P(b,k,j) ((b)->v + 3*(b)->t[3*(k)+(j)])
static int build(BVH *b, int s, int n){ int me=b->nn++; Node *q=&b->nodes[me]; for(int a=0;a<3;a++){q->lo[a]=FLT_MAX;q->hi[a]=-FLT_MAX;} float cl[3]={FLT_MAX,FLT_MAX,FLT_MAX},ch[3]={-FLT_MAX,-FLT_MAX,-FLT_MAX};
 for(int i=s;i<s+n;i++){int k=b->idx[i];for(int j=0;j<3;j++){const float*p=P(b,k,j);for(int a=0;a<3;a++){if(p[a]<q->lo[a])q->lo[a]=p[a];if(p[a]>q->hi[a])q->hi[a]=p[a];}}for(int a=0;a<3;a++){float c=b->c[3*k+a];if(c<cl[a])cl[a]=c;if(c>ch[a])ch[a]=c;}}
 q->s=s;q->n=n;q->l=q->r=-1; if(n<=4)return me; int ax=0;for(int a=1;a<3;a++)if(ch[a]-cl[a]>ch[ax]-cl[ax])ax=a; float m=(cl[ax]+ch[ax])/2;int i=s,j=s+n-1;while(i<=j){if(b->c[3*b->idx[i]+ax]<m)i++;else{int t=b->idx[i];b->idx[i]=b->idx[j];b->idx[j]=t;j--;}} int nl=i-s; if(nl==0||nl==n)nl=n/2;
 int L=build(b,s,nl),R=build(b,s+nl,n-nl);b->nodes[me].l=L;b->nodes[me].r=R;return me;}
BVH* bvh_new(const float*v,const int*t,int nt){BVH*b=malloc(sizeof(BVH));b->v=v;b->t=t;b->nt=nt;b->nn=0;b->nodes=malloc(sizeof(Node)*(2*nt+2));b->idx=malloc(4*nt);b->c=malloc(12*nt);for(int k=0;k<nt;k++){b->idx[k]=k;for(int a=0;a<3;a++)b->c[3*k+a]=(P(b,k,0)[a]+P(b,k,1)[a]+P(b,k,2)[a])/3;}build(b,0,nt);return b;}
void bvh_free(BVH*b){free(b->nodes);free(b->idx);free(b->c);free(b);}
static float tri(const float*o,const float*d,const float*a,const float*b,const float*c){float e1[3],e2[3],p[3],s[3],q[3];for(int i=0;i<3;i++){e1[i]=b[i]-a[i];e2[i]=c[i]-a[i];s[i]=o[i]-a[i];}p[0]=d[1]*e2[2]-d[2]*e2[1];p[1]=d[2]*e2[0]-d[0]*e2[2];p[2]=d[0]*e2[1]-d[1]*e2[0];float D=e1[0]*p[0]+e1[1]*p[1]+e1[2]*p[2];if(fabsf(D)<1e-14f)return -1;float f=1/D,u=f*(s[0]*p[0]+s[1]*p[1]+s[2]*p[2]);if(u<0||u>1)return -1;q[0]=s[1]*e1[2]-s[2]*e1[1];q[1]=s[2]*e1[0]-s[0]*e1[2];q[2]=s[0]*e1[1]-s[1]*e1[0];float v=f*(d[0]*q[0]+d[1]*q[1]+d[2]*q[2]);if(v<0||u+v>1)return -1;return f*(e2[0]*q[0]+e2[1]*q[1]+e2[2]*q[2]);}
// for each ray: distance to the first hit or -1, and which triangle
void rays(BVH*b,const float*o,const float*d,int n,float tmin,float tmax,float*out,int*who){
 #pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++){const float*O=o+3*i,*D=d+3*i;float best=tmax,inv[3];int w=-1;for(int a=0;a<3;a++)inv[a]=1/(fabsf(D[a])<1e-12f?1e-12f:D[a]);int st[64],sp=0;st[sp++]=0;while(sp){Node*q=&b->nodes[st[--sp]];float t0=0,t1=best;int miss=0;for(int a=0;a<3;a++){float x=(q->lo[a]-O[a])*inv[a],y=(q->hi[a]-O[a])*inv[a];if(x>y){float z=x;x=y;y=z;}if(x>t0)t0=x;if(y<t1)t1=y;if(t0>t1){miss=1;break;}}if(miss)continue;if(q->l<0){for(int k=q->s;k<q->s+q->n;k++){int T=b->idx[k];float t=tri(O,D,P(b,T,0),P(b,T,1),P(b,T,2));if(t>tmin&&t<best){best=t;w=T;}}}else{st[sp++]=q->l;st[sp++]=q->r;}}out[i]=w<0?-1:best;if(who)who[i]=w;}}
static float near_tri(const float*p,const float*a,const float*b,const float*c,float*w){float ab[3],ac[3],ap[3];for(int i=0;i<3;i++){ab[i]=b[i]-a[i];ac[i]=c[i]-a[i];ap[i]=p[i]-a[i];}
#define DT(x,y) (x[0]*y[0]+x[1]*y[1]+x[2]*y[2])
 float d1=DT(ab,ap),d2=DT(ac,ap);float bp[3],cp[3];float u,v;if(d1<=0&&d2<=0){u=0;v=0;goto end;}for(int i=0;i<3;i++)bp[i]=p[i]-b[i];float d3=DT(ab,bp),d4=DT(ac,bp);if(d3>=0&&d4<=d3){u=1;v=0;goto end;}float vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){u=d1/(d1-d3);v=0;goto end;}for(int i=0;i<3;i++)cp[i]=p[i]-c[i];float d5=DT(ab,cp),d6=DT(ac,cp);if(d6>=0&&d5<=d6){u=0;v=1;goto end;}float vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){u=0;v=d2/(d2-d6);goto end;}float va=d3*d6-d5*d4;if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){v=(d4-d3)/((d4-d3)+(d5-d6));u=1-v;goto end;}{float D=1/(va+vb+vc);u=vb*D;v=vc*D;}
 end:w[0]=1-u-v;w[1]=u;w[2]=v;float s=0;for(int i=0;i<3;i++){float x=a[i]+u*ab[i]+v*ac[i]-p[i];s+=x*x;}return s;}
static float nearest1(BVH*b,const float*p,int*w,float*bw,float lim){float best=lim;int st[64],sp=0;st[sp++]=0;*w=-1;while(sp){Node*q=&b->nodes[st[--sp]];float s=0;for(int a=0;a<3;a++){float x=p[a]<q->lo[a]?q->lo[a]-p[a]:p[a]>q->hi[a]?p[a]-q->hi[a]:0;s+=x*x;}if(s>=best)continue;if(q->l<0){for(int k=q->s;k<q->s+q->n;k++){int T=b->idx[k];float c[3],d=near_tri(p,P(b,T,0),P(b,T,1),P(b,T,2),c);if(d<best){best=d;*w=T;memcpy(bw,c,12);}}}else{Node*L=&b->nodes[q->l];float dl=0,dr=0;Node*R=&b->nodes[q->r];for(int a=0;a<3;a++){float x=p[a]-(L->lo[a]+L->hi[a])/2;dl+=x*x;x=p[a]-(R->lo[a]+R->hi[a])/2;dr+=x*x;}if(dl<dr){st[sp++]=q->r;st[sp++]=q->l;}else{st[sp++]=q->l;st[sp++]=q->r;}}}return best;}
void nearest(BVH*b,const float*p,int n,int*w,float*bw,float*dist){
 #pragma omp parallel for schedule(dynamic,256)
 for(int i=0;i<n;i++)dist[i]=sqrtf(nearest1(b,p+3*i,w+i,bw+3*i,FLT_MAX));}
// cloth: x positions, w 1/mass (0 = pinned), links (i,j,rest,stiffness), body b with smooth normals bn, gap = distance kept from the skin
void cloth(float*x,const float*w,int n,const int*li,const float*lr,const float*lk,int m,BVH*b,const float*bn,const float*gap,int steps,int iters,float g,float damp){
 float*v=calloc(n,12),*o=malloc(12*n);float dt=1.0f/120;
 for(int s=0;s<steps;s++){memcpy(o,x,12*n);for(int i=0;i<n;i++)if(w[i]>0){v[3*i+1]-=g*dt;for(int a=0;a<3;a++)x[3*i+a]+=v[3*i+a]*dt;}
  for(int k=0;k<iters;k++){for(int e=0;e<m;e++){int i=li[2*e],j=li[2*e+1];float W=w[i]+w[j];if(W<=0)continue;float d[3],l=0;for(int a=0;a<3;a++){d[a]=x[3*j+a]-x[3*i+a];l+=d[a]*d[a];}l=sqrtf(l)+1e-9f;float c=(l-lr[e])/l*lk[e]/W;if(lk[e]<0){if(l>lr[e])continue;c=-c;}for(int a=0;a<3;a++){x[3*i+a]+=w[i]*c*d[a];x[3*j+a]-=w[j]*c*d[a];}}
   if(k==iters-1||k%4==3){
   #pragma omp parallel for schedule(dynamic,256)
   for(int i=0;i<n;i++){if(w[i]<=0)continue;int T;float c[3];float q=nearest1(b,x+3*i,&T,c,0.0036f);if(T<0)continue;float p[3]={0,0,0},N[3]={0,0,0};for(int j=0;j<3;j++){int V=b->t[3*T+j];for(int a=0;a<3;a++){p[a]+=c[j]*b->v[3*V+a];N[a]+=c[j]*bn[3*V+a];}}float l=sqrtf(DT(N,N))+1e-9f,h=0;for(int a=0;a<3;a++){N[a]/=l;h+=(x[3*i+a]-p[a])*N[a];}(void)q;if(h<gap[i])for(int a=0;a<3;a++)x[3*i+a]+=N[a]*(gap[i]-h);}}}
  for(int i=0;i<n;i++)for(int a=0;a<3;a++){float q=(x[3*i+a]-o[3*i+a])/dt*damp;if(q>3)q=3;if(q<-3)q=-3;v[3*i+a]=q;}}
 free(v);free(o);}
// fills a picture of size S with, for each pixel, the triangle that covers it in the flat layout and where in it
void raster(const float*uv,const int*t,int nt,int S,int*who,float*bw,const int*order){
 for(int q=0;q<nt;q++){int k=order?order[q]:q;const float*a=uv+2*t[3*k],*b=uv+2*t[3*k+1],*c=uv+2*t[3*k+2];float ax=a[0]*S,ay=a[1]*S,bx=b[0]*S,by=b[1]*S,cx=c[0]*S,cy=c[1]*S,D=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(fabsf(D)<1e-9f)continue;
 int x0=(int)floorf(fminf(ax,fminf(bx,cx))-1),x1=(int)ceilf(fmaxf(ax,fmaxf(bx,cx))+1),y0=(int)floorf(fminf(ay,fminf(by,cy))-1),y1=(int)ceilf(fmaxf(ay,fmaxf(by,cy))+1);if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=S)x1=S-1;if(y1>=S)y1=S-1;
 for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f,u=((px-ax)*(cy-ay)-(cx-ax)*(py-ay))/D,v=((bx-ax)*(py-ay)-(px-ax)*(by-ay))/D;if(u<-1e-4f||v<-1e-4f||u+v>1.0001f)continue;int i=y*S+x;who[i]=k;bw[3*i]=1-u-v;bw[3*i+1]=u;bw[3*i+2]=v;}}}
