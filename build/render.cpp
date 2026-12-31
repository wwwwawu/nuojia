#include <thread>
#include <cmath>
#include <cstdio>
#include <iostream>
#include <fstream>
#include <vector>
#include <algorithm>
#include <string>
#include <cstdint>
using namespace std;
constexpr double pi=3.14159265359;
struct V{
 double x,y,z;
 double operator[](int i)const{return (&x)[i];} double& operator[](int i){return (&x)[i];}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(double a)const{return {x*a,y*a,z*a};}
 V operator*(V a)const{return {x*a.x,y*a.y,z*a.z};}
 V abs3()const{return {abs(x),abs(y),abs(z)};}
 V max3(double a)const{return {max(a,x),max(a,y),max(a,z)};}
 double dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 double l2()const{return dot(*this);}
 V unit()const{return *this*(1/sqrt(l2()+1e-18));}
 V rot(double angle,int i,int j){
  V a=*this;angle*=pi/180;double c=cos(angle),s=sin(angle);
  a[i]=c*(*this)[i]-s*(*this)[j];a[j]=s*(*this)[i]+c*(*this)[j];return a;
 }
};
const V one={1,1,1};
thread_local uint32_t seed=18;
inline double rnd(){ seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return seed*(1.0/4294967296.);}
V randomDir(){V d;do{d={2*rnd()-1,2*rnd()-1,2*rnd()-1};}while(d.l2()>1);return d.unit();}
struct Obj{
 V pos,sz,color,b[3],inv;
 int mat;
 double r;
 V local(V d)const{return {d.dot(b[0]),d.dot(b[1]),d.dot(b[2])};}
 V global(V d)const{return b[0]*d.x+b[1]*d.y+b[2]*d.z;}
 double hit(V ro,V rd,double lim,V* norm)const{
  V p=local(ro-pos),d=local(rd);
  if(r<0){
   V a=p*inv,v=d*inv;
   double A=v.l2(),B=a.dot(v),C=a.l2()-1,D=B*B-A*C;
   if(D<=0||B>=0)return lim;
   double t=(-B-sqrt(D))/A;
   if(t<=0||t>=lim)return lim;
   if(norm)*norm=global(((a+v*t)*inv).unit());
   return t;
  }
  double near=0,far=lim;
  for(int k=0;k<3;k++){
   if(abs(d[k])<1e-10){if(abs(p[k])>sz[k])return lim;continue;}
   double a=(-sz[k]-p[k])/d[k],b=(sz[k]-p[k])/d[k];
   if(a>b)swap(a,b);near=max(near,a);far=min(far,b);if(far<=near)return lim;
  }
  V bound=sz-one*r;
  for(int i=0;i<13;i++){
   V x=p+d*near;
   V q=x.abs3()-bound;
   V n=q.max3(0)*V{x.x<0?-1.:1.,x.y<0?-1.:1.,x.z<0?-1.:1.};
   double s=sqrt(n.l2());
   if(s<r+.002){
    if(norm)*norm=global(n*(1./max(s,1e-10)));
    return near;
   }
   double speed=-n.dot(d);
   if(speed<=0)return lim;
   near+=(s-r)*s/speed;
   if(near>=far)return lim;
  }
  return lim;
 }
};
vector<Obj> objs;
int ray(V p,V d,double &t,V* norm=nullptr){
 int id=-1;
 for(int k=0;k<(int)objs.size();k++){
  double h=objs[k].hit(p,d,t,norm);
  if(h<t){t=h;id=k;}
 }
 return id;
}
double shade(V p,V n,int samples){
 double sum=0;
 for(int i=0;i<samples;i++){
  V v=(randomDir()+n).unit();
  double t=58;
  ray(p,v,t);
  sum+=.47+.53*min(1.,sqrt(t/58.));
  V l=(V{-.72,.24,1.1}+randomDir()*.68).unit();
  if(n.dot(l)>0){
   double m=300;
   if(ray(p,l,m)<0)sum+=n.dot(l)*.39;
  }
 }
 return sum/samples;
}
V paint(V p,V n,int id,int samples){
 const Obj &o=objs[id];
 V v=o.local(p-o.pos);
 double f=shade(p+n*.02,n,samples)*(.805+.057*n.z+.035*n.y);
 double noise=rnd()-.5;
 if(o.mat==1){
   double y=v.y+v.z+sin(v.x*.062)*.26+sin(v.x*.41)*.044;
   f*=1+.025*sin(y*3)+.024*sin(.65*y)+.014*sin(11*y+sin(v.x*.12))+.03*noise;
 }else if(o.mat==2) f*=1+noise*.095+.014*sin(v.x*12)*cos(v.y*17);
 else if(o.mat==3) f*=1+noise*.14+.05*sin(v.x*2.8)*cos(v.y*2.8);
 else if(o.mat==4) f*=1+.06*sin(2*v.y+abs(v.x)*.7);
 return o.color*f+one*(max(0.,f-.85)*.06);
}
void render(string name,int W,int H,bool plan,double width,double depth,int samples){
 double theta=plan?0:pi*.155, elev=plan?pi*.5:pi*.158;
 V dir={sin(theta)*cos(elev),cos(theta)*cos(elev),sin(elev)};
 V right={cos(theta),-sin(theta),0},down={sin(theta)*sin(elev),cos(theta)*sin(elev),-cos(elev)};
 double xmin=1e4,xmax=-1e4,ymin=1e4,ymax=-1e4;
 for(auto&o:objs)for(int i=0;i<8;i++){
  V p=o.pos+o.global(o.sz*V{(i&1)?1.:-1.,(i&2)?1.:-1.,(i&4)?1.:-1.});
  double x=p.dot(right),y=p.dot(down);
  xmin=min(xmin,x);xmax=max(xmax,x);ymin=min(ymin,y);ymax=max(ymax,y);
 }
 double step=max((xmax-xmin)/(W*.9),(ymax-ymin)/(H*.86));
 V start=right*((xmin+xmax-W*step)*.5)+down*((ymin+ymax-H*step)*.5)+dir*800;
 if(plan){
   W=round(width*2);H=round(depth*2);step=.5;start={-width*.5,-depth*.5,800};
 }
 vector<uint8_t> buf(W*H*4);
 vector<thread> workers; for(int u=0;u<10;u++)workers.emplace_back([&,u](){
 for(int j=u;j<H;j+=10){
  seed=(j+101)*2137;
  for(int i=0;i<W;i++){
   V col={}; double alpha=0;
   int aa=plan?1:2;
   for(int s=0;s<aa;s++)for(int a=0;a<aa;a++){
    V p=start+right*((i+(s+.5)/aa)*step)+down*((j+(a+.5)/aa)*step);
    double t=1600;V n;
    int id=ray(p,dir*-1,t,&n);
    if(id>=0){
     col=col+paint(p-dir*t,n,id,samples);alpha++;
    }else if(!plan){
     V ground=p-dir*(p.z/dir.z);
     double val=0;
     for(int b=0;b<6;b++){
      V l=(V{-.25,.12,1.18}+randomDir()).unit();
      double dist=100;
      if(ray(ground,l,dist)>=0)val+=.34*exp(-dist*.04);
     }
     alpha+=val/6;col=col+V{.29,.22,.16}*(val/6);
    }
   }
   int index=4*(j*W+i);
   for(int k=0;k<3;k++)buf[index+k]=clamp(col[k]/max(alpha,1e-6)*255+.5,0.,255.);
   buf[index+3]=255*alpha/(aa*aa)+.5;
  }
 }
 }); for(auto& th:workers)th.join(); ofstream file("build/"+name+(plan?"-top":"-icon")+".raw",ios::binary);
 file.write((char*)&W,4);file.write((char*)&H,4);file.write((char*)buf.data(),buf.size());
}
int main(int argc,char**argv){
 ifstream data("build/models.txt");
 string name;
 int count;
 double w,h;
 while(data>>name>>w>>h>>count){
  objs.clear();
  for(int i=0;i<count;i++){
   Obj o;
   double ax,ay,az;
   string c;
   data>>o.pos.x>>o.pos.y>>o.pos.z>>o.sz.x>>o.sz.y>>o.sz.z>>o.r>>c>>o.mat>>az>>ax>>ay;
   o.sz=o.sz*.5;
   if(o.r>=0)o.r=max(.015,min({o.r,o.sz.x,o.sz.y,o.sz.z}));
   o.inv={1/o.sz.x,1/o.sz.y,1/o.sz.z};
   for(int j=0;j<3;j++){
    V a={};a[j]=1;
    o.b[j]=a.rot(ax,1,2).rot(ay,2,0).rot(az,0,1);
    o.color[j]=stoi(c.substr(j*2,2),nullptr,16)/255.;
   }
   objs.push_back(o);
  }
  if(argc>1&&string(argv[1]).find(name+",")==string::npos)continue;
  cerr<<name<<" "<<count<<endl;
  render(name,300,206,false,w,h,10);
  render(name,0,0,true,w,h,26);
 }
}
