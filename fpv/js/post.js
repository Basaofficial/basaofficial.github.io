// Obrada slike: zaklonjenost, kontaktne sjene, zraci kroz izmaglicu, vremensko glačanje, sjaj, ekspozicija i objektiv
import * as T from 'three';
import {G,U,SHLIB,sunDir} from './env.js?v=3';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',V2=T.Vector2,V3=T.Vector3,V4=T.Vector4,M4=T.Matrix4;
const COM=`varying vec2 v;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
const DEP=`uniform highp sampler2D tD;uniform vec4 uP;uniform vec2 uZ;
float lz(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
vec3 vp(vec2 u){float z=lz(textureLod(tD,u,0.).r);return vec3((u*2.-1.+uP.zw)/uP.xy*z,-z);}`;
const hal=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
const mk=(u,f,o)=>new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:f,depthTest:false,depthWrite:false,...o});
const rt=(w,h,o)=>new T.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type:T.HalfFloatType,depthBuffer:false,...o});
const val=v=>({value:v});

export class Post{
 constructor(R,q){this.R=R;this.q=q;this.sc=new T.Scene();this.sc.matrixWorldAutoUpdate=false;this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new T.Mesh(new T.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.sc.add(this.quad);this.mips=[];this.f=0;this.cut=2;this.fx=new T.Scene();this.fxOn=false;
  this.uP=val(new V4());this.uZ=val(new V2());this.tD=val(null);this.uR=val(new V2());this.uF=val(0);const D={tD:this.tD,uP:this.uP,uZ:this.uZ};
  if(q.ao){this.mAO=mk({...D,uR:this.uR,uF:this.uF,uS:val(new V3()),uRad:val(1.9)},`#define NS ${q.ao}\n#define NT ${q.ao>2?5:4}\n#define PI 3.14159265\n${COM}${DEP}uniform vec2 uR;uniform float uF,uRad;uniform vec3 uS;
   // položaj se računa tačno za sredinu piksela iz kojeg je dubina, inače ravno tlo dobije lažne pruge
   vec3 vq(vec2 u){return vp((floor(u/uR)+.5)*uR);}
   void main(){vec2 c0=(floor(v/uR-.25)+.5)*uR;float d=textureLod(tD,c0,0.).r;if(d>=1.){gl_FragColor=vec4(1.,1.,uZ.y,1.);return;}vec3 p=vp(c0);float z=-p.z;
    vec3 l=p-vp(c0-vec2(uR.x,0.)),r=vp(c0+vec2(uR.x,0.))-p,b=p-vp(c0-vec2(0.,uR.y)),t=vp(c0+vec2(0.,uR.y))-p;vec3 ex=abs(l.z)<abs(r.z)?l:r,ey=abs(b.z)<abs(t.z)?b:t,n=normalize(cross(ex,ey)),V=normalize(-p);
    float ph=ign(gl_FragCoord.xy+uF*5.588238),ph2=fract(ph*7.31+uF*.618);float R=uRad*min(1.,.25+z*.12),rs=min(R*uP.y*.5/z,.17),vis=0.;vec2 as=vec2(uP.x/uP.y,1.);
    if(rs>uR.y*2.){for(int s=0;s<NS;s++){float a=(float(s)+ph)*PI/float(NS);vec3 sd=vec3(cos(a),sin(a),0.);vec2 du=sd.xy*as;vec3 ax=normalize(cross(sd,V)),np=n-ax*dot(n,ax);float nl=max(length(np),1e-4);vec3 tg=sd-V*dot(sd,V);float g=sign(dot(np,tg))*acos(clamp(dot(np,V)/nl,-1.,1.)),h1=-1.,h2=-1.;
      for(int i=0;i<NT;i++){float f=(float(i)+ph2)/float(NT);f=f*f*rs+uR.y*1.5;vec2 u1=c0+du*f,u2=c0-du*f;vec3 a1=vq(u1)-p,a2=vq(u2)-p;/* uzorak izvan kadra ne govori ništa */float o1=step(max(abs(u1.x-.5),abs(u1.y-.5)),.499),o2=step(max(abs(u2.x-.5),abs(u2.y-.5)),.499);float l1=dot(a1,a1),l2=dot(a2,a2);float c1=dot(a1,V)*inversesqrt(l1),c2=dot(a2,V)*inversesqrt(l2);h1=max(h1,mix(-1.,c1,o1*clamp(1.6*(1.-l1/(R*R)),0.,1.)));h2=max(h2,mix(-1.,c2,o2*clamp(1.6*(1.-l2/(R*R)),0.,1.)));}
      float t1=acos(clamp(h1,-1.,1.)),t2=-acos(clamp(h2,-1.,1.));t1=g+min(t1-g,PI*.5);t2=g+max(t2-g,-PI*.5);float sg=sin(g),cg=cos(g);vis+=nl*.25*(2.*cg-cos(2.*t1-g)-cos(2.*t2-g)+2.*(t1+t2)*sg);}
     vis=clamp(vis/float(NS),0.,1.);}else vis=1.;
    // kratka sjena prema suncu: hvata vlati, listove i dodir predmeta s tlom
    float co=1.;if(z<140.){float L=clamp(z*.05,.05,1.5),bi=.0022*z+(abs(ex.z)+abs(ey.z))*1.3;vec3 st=uS*L/12.,q=p+n*z*.0016+st*(.2+ph);for(int i=0;i<12;i++){vec2 u=(q.xy/(-q.z)*uP.xy-uP.zw)*.5+.5;if(max(abs(u.x-.5),abs(u.y-.5))>.5)break;float df=-q.z-lz(textureLod(tD,u,0.).r);if(df>bi&&df<L*.42+.02+bi){co=float(i)/12.*.35;break;}q+=st;}co=mix(co,1.,smoothstep(70.,140.,z));}
    gl_FragColor=vec4(vis,co,z,1.);}`);
   this.mBl=mk({t:val(null)},`${COM}uniform highp sampler2D t;void main(){ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(t,0)-1;vec4 c=texelFetch(t,i,0);vec3 s=vec3(c.xy,1.);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(abs(x)+abs(y)>3||(x==0&&y==0))continue;vec4 a=texelFetch(t,clamp(i+ivec2(x,y),ivec2(0),m),0);float w=max(0.,1.-abs(a.z-c.z)/(c.z*.03+.01));s+=vec3(a.xy,1.)*w;}gl_FragColor=vec4(s.xy/s.z,c.z,1.);}`)}
  if(q.vol){this.mV=mk({...D,...G,uFr:this.uF,uVR:val(new T.Matrix3()),uC:val(new V3()),uM:val(new V4()),uSu:val(new V3()),uAm:val(new V3())},`#define NV ${q.vol}\n${SHLIB(q)}${COM}${DEP}uniform float uFr;uniform mat3 uVR;uniform vec3 uC,uSu,uAm;uniform vec4 uM;
   float vS(vec3 P){vec2 q=P.xz-uShK.xy*P.y;float y=P.y,s=terrSh(q,y)*cloudSh(q);if(s<.01)return 0.;vec2 b=(q-uCa[1].xy)*uCa[1].z,c=(q-uCa[2].xy)*uCa[2].z,k=(q-uCs.xy)*uCs.z+.5;
    if(max(abs(b.x),abs(b.y))<.485)return s*step(SHH(tShD,(b+.5+vec2(1.,0.))*.5),y+.05);if(max(abs(c.x),abs(c.y))<.485)return s*step(SHH(tShD,(c+.5+vec2(0.,1.))*.5),y+.1);if(max(abs(k.x-.5),abs(k.y-.5))<.498)return s*step(SHH(tShS,k),y+.2);return s;}
   void main(){float z=lz(textureLod(tD,v,0.).r);vec3 r=vec3((v*2.-1.+uP.zw)/uP.xy,-1.);float rl=length(r);vec3 w=uVR*(r/rl);float L=min(z*rl,uM.z),j=ign(gl_FragCoord.xy+uFr*5.588238),c=dot(w,uSunV),g=.76,ph=mix(.0796,(1.-g*g)/(12.566*pow(1.+g*g-2.*g*c,1.5)),.62),t0=0.,Tr=1.;vec3 a=vec3(0.);
    for(int i=0;i<NV;i++){float f=(float(i)+1.)/float(NV),t1=L*mix(f,f*f,.75),dt=t1-t0,t=t0+dt*j;vec3 P=uC+w*t;float de=uM.x*exp(-uM.y*max(P.y,0.));if(P.y<60.){de*=.45+1.1*textureLod(tNz,P.xz*.0045+uCl*3.,1.).g;}float e=exp(-de*dt);a+=Tr*(1.-e)*(uSu*ph*vS(P)+uAm);Tr*=e;t0=t1;}
    gl_FragColor=vec4(a,Tr);}`);
   this.mC=mk({...D,t:val(null),tV:val(null)},`${COM}${DEP}uniform highp sampler2D t,tV;void main(){vec3 c=texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb;float z=lz(textureLod(tD,v,0.).r);ivec2 m=textureSize(tV,0);vec2 q=v*vec2(m)-.5,f=fract(q);ivec2 i=ivec2(floor(q));vec4 s=vec4(0.);float k=0.;
    for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ivec2 p=clamp(i+ivec2(x,y),ivec2(0),m-1);vec2 d=vec2(float(x),float(y))-f;float zz=lz(textureLod(tD,(vec2(p)+.5)/vec2(m),0.).r);float w=max(0.,2.-abs(d.x))*max(0.,2.-abs(d.y))/(.02+abs(zz-z)/z*6.);s+=texelFetch(tV,p,0)*w;k+=w;}s/=k;gl_FragColor=vec4(min(c,vec3(900.))*s.a+s.rgb,1.);}`)}
  if(q.taa){this.mT=mk({t:val(null),h:val(null),tD:this.tD,uI:val(new M4()),uPv:val(new M4()),uDr:val(new V4()),uDM:val(new M4()),uJ:val(new V2()),uB:val(.08)},`${COM}uniform highp sampler2D t,h,tD;uniform mat4 uI,uPv,uDM;uniform vec4 uDr;uniform vec2 uJ;uniform float uB;
   vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),c.r*.5-c.b*.5,dot(c,vec3(-.25,.5,-.25)));}vec3 rg(vec3 c){float a=c.x-c.z;return vec3(a+c.y,c.x+c.z,a-c.y);}vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),1e-4);}
   vec3 cat(vec2 u){vec2 S=vec2(textureSize(h,0)),p=u*S,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f,w0=f2-.5*(f3+f),w1=1.5*f3-2.5*f2+1.,w3=.5*(f3-f2),w2=1.-w0-w1-w3,wb=w1+w2,b=(c+w2/wb)/S,a=(c-1.)/S,d=(c+2.)/S;vec4 r=vec4(textureLod(h,vec2(b.x,a.y),0.).rgb,1.)*(wb.x*w0.y)+vec4(textureLod(h,vec2(a.x,b.y),0.).rgb,1.)*(w0.x*wb.y)+vec4(textureLod(h,b,0.).rgb,1.)*(wb.x*wb.y)+vec4(textureLod(h,vec2(d.x,b.y),0.).rgb,1.)*(w3.x*wb.y)+vec4(textureLod(h,vec2(b.x,d.y),0.).rgb,1.)*(wb.x*w3.y);return max(r.rgb/r.a,0.);}
   void main(){ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(t,0)-1;vec3 a=vec3(0.),b=vec3(0.),s=vec3(0.),lo=vec3(1e9),hi=vec3(-1e9);float W=0.,zd=1.;ivec2 zi=i;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 p=clamp(i+ivec2(x,y),ivec2(0),m);vec3 c=yc(tm(texelFetch(t,p,0).rgb));float d=texelFetch(tD,p,0).r;if(d<zd){zd=d;zi=p;}vec2 o=vec2(float(x),float(y))+uJ;float w=exp(-1.9*dot(o,o));s+=c*w;W+=w;a+=c;b+=c*c;lo=min(lo,c);hi=max(hi,c);}
    // rub lista je djelimično providan, a dubina mu je već nebo: traži prednji plan i dva piksela dalje
    for(int k=0;k<8;k++){float an=float(k)*.785398;ivec2 p=clamp(i+ivec2(round(vec2(cos(an),sin(an))*2.2)),ivec2(0),m);float d=texelFetch(tD,p,0).r;if(d<zd){zd=d;zi=p;}}
    s/=W;vec2 S=vec2(m+1);vec4 P=uI*vec4((vec2(zi)+.5)/S*2.-1.,zd*2.-1.,1.);P/=P.w;if(length(P.xyz-uDr.xyz)<uDr.w)P=uDM*P;vec4 q=uPv*P;vec2 pu=q.xy/q.w*.5+.5+(v-(vec2(zi)+.5)/S);float bl=uB;if(q.w<=0.||max(abs(pu.x-.5),abs(pu.y-.5))>.5)bl=1.;
    if(bl>=1.){gl_FragColor=vec4(it(rg(s)),1.);return;}float mv=length((pu-v)*S),nw=9.;
    // kad se slika malo pomjera, okolina se gleda šire: šum mekih sjena se tako smiri umjesto da titra
    float wd=clamp(1.3-mv*1.4,0.,1.);if(wd>0.)for(int k=0;k<8;k++){float an=float(k)*.785398;ivec2 p=clamp(i+ivec2(round(vec2(cos(an),sin(an))*3.)),ivec2(0),m);vec3 c=yc(tm(texelFetch(t,p,0).rgb));a+=c*wd;b+=c*c*wd;nw+=wd;lo=min(lo,c);hi=max(hi,c);}
    a/=nw;b=sqrt(max(b/nw-a*a,0.));vec3 hc=yc(tm(cat(pu)));vec3 e=b*mix(1.1,1.6,wd)+.0015,mn=max(a-e,lo),mx=min(a+e,hi);vec3 ce=(mn+mx)*.5,ex=(mx-mn)*.5+1e-5,dv=hc-ce;float k=max(abs(dv.x/ex.x),max(abs(dv.y/ex.y),abs(dv.z/ex.z)));float out1=k;if(k>1.)hc=ce+dv/k;
    // brz pokret: manje istorije, da se slika ne razmazuje
    bl=mix(bl,.16,clamp(mv*.03,0.,1.));bl=mix(bl,bl*.55,clamp(1.-out1,0.,1.)*step(mv,.6));vec3 r=mix(hc,s,bl);gl_FragColor=vec4(max(it(rg(r)),0.),1.);}`)}
  this.dn=mk({t:val(null),p:val(new V2()),f:val(0)},`varying vec2 v;uniform highp sampler2D t;uniform vec2 p;uniform float f;vec3 s(float x,float y){vec3 c=min(textureLod(t,v+p*vec2(x,y),0.).rgb,vec3(120.));if(f>.5)c/=1.+dot(c,vec3(.3,.5,.2))*.045;return c;}
   void main(){vec3 c=s(0.,0.)*.125+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125;gl_FragColor=vec4(c,1.);}`);
  this.up=mk({t:val(null),p:val(new V2()),w:val(.8)},`varying vec2 v;uniform highp sampler2D t;uniform vec2 p;uniform float w;
   #define s(x,y) textureLod(t,v+p*vec2(x,y),0.).rgb
   void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.*w,1.);}`,{blending:T.AdditiveBlending,transparent:true});
  this.mE=mk({t:val(null),p:val(null),uK:val(new V4(.18,.72,1.45,1))},`varying vec2 v;uniform highp sampler2D t,p;uniform vec4 uK;void main(){float s=0.,w=0.;for(int j=0;j<7;j++)for(int i=0;i<10;i++){vec2 u=(vec2(float(i),float(j))+.5)/vec2(10.,7.);float k=1.-.9*length(u-vec2(.5,.45));s+=log(dot(textureLod(t,u,0.).rgb,vec3(.25,.6,.15))+.004)*k;w+=k;}float e=clamp(pow(uK.x/exp(s/w),.45),uK.y,uK.z);gl_FragColor=vec4(mix(texelFetch(p,ivec2(0),0).r,e,uK.w),0.,0.,1.);}`);
  this.mDf=mk({...D,t:val(null),uFo:val(new V4(1,.02,12,1))},`${COM}${DEP}uniform highp sampler2D t;uniform vec4 uFo;float coc(vec2 u){float z=lz(textureLod(tD,u,0.).r);return clamp((z-uFo.x)/z*uFo.y,-uFo.w,uFo.w)*uFo.z;}
   void main(){float c0=coc(v);vec2 px=1./vec2(textureSize(t,0));vec3 s=textureLod(t,v,0.).rgb;float W=1.,a=ign(gl_FragCoord.xy)*6.2832;for(int i=0;i<40;i++){a+=2.39996323;float r=sqrt((float(i)+.5)/40.)*uFo.z*uFo.w;vec2 u=v+vec2(cos(a),sin(a))*r*px;float c=coc(u);if(c>c0)c=clamp(c,0.,max(c0,0.)*1.6);float w=smoothstep(r-1.2,r+1.2,abs(c)+.01);vec3 q=min(textureLod(t,u,0.).rgb,vec3(30.));w*=1.+dot(q,vec3(.04));s+=q*w;W+=w;}gl_FragColor=vec4(s/W,1.);}`);
  this.fin=mk({t:val(null),b:val(null),e:val(null),fx:val(null),tD:this.tD,uI:val(new M4()),uPv:val(new M4()),uB:val(0),uE:val(1),uSat:val(1),uK:val(0),uV:val(.3),uA:val(1),uMB:val(0),uDz:val(new V4(0,0,1,1)),uSh:val(.25),uFx:val(0),uWb:val(new V3(1,1,1)),uTn:val(0),uT:U.uT},`${COM}uniform highp sampler2D t,b,e,fx,tD;uniform mat4 uI,uPv;uniform float uB,uE,uSat,uK,uV,uA,uT,uMB,uSh,uFx,uTn;uniform vec3 uWb;uniform vec4 uDz;
   // dron putuje s kamerom, pa se ne razmazuje niti ostavlja trag na pozadini
   bool own(vec2 u){float z=uDz.z*uDz.w/(uDz.w-textureLod(tD,u,0.).r*(uDz.w-uDz.z));return z>uDz.x&&z<uDz.y;}
   vec3 aces(vec3 x){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(o*x,0.,1.);}
   vec3 S(vec2 u){return textureLod(t,u,0.).rgb;}
   void main(){vec2 c=v*2.-1.,q=c*vec2(uA,1.);float r2=dot(q,q)/(uA*uA+1.);vec2 u=c*(1.+uK*(r2-1.))*.5+.5,px=1./vec2(textureSize(t,0));vec3 x=S(u);
    if(uSh>0.){vec3 n=S(u+vec2(0.,px.y)),s=S(u-vec2(0.,px.y)),w=S(u-vec2(px.x,0.)),k=S(u+vec2(px.x,0.));vec3 mn=min(x,min(min(n,s),min(w,k))),mx=max(x,max(max(n,s),max(w,k)));vec3 a=sqrt(clamp(min(mn,.0+1.*mx)/max(mx,1e-4),0.,1.))*(-.2*uSh);x=max((x+(n+s+w+k)*a)/(1.+4.*a),mn*.8);}
    if(uMB>0.&&!own(u)){vec4 P=uI*vec4(u*2.-1.,textureLod(tD,u,0.).r*2.-1.,1.);P/=P.w;vec4 h=uPv*P;vec2 d=(u-(h.xy/h.w*.5+.5))*uMB;float l=length(d*vec2(uA,1.));d*=min(1.,.045/max(l,1e-5));if(l>.0015){float j=ign(gl_FragCoord.xy+fract(uT)*91.);vec3 s=x;float W=1.;for(int i=0;i<7;i++){vec2 k=u+d*((float(i)+j)/7.-.5);if(own(k))continue;s+=S(k);W+=1.;}x=s/W;}}
    if(uK>0.){vec2 d=c*r2*.0008;vec3 y=S(u);x.r=max(x.r+(S(u+d).r-y.r)*.85,0.);x.b=max(x.b+(S(u-d).b-y.b)*.85,0.);}
    if(uFx>.5){vec4 f=textureLod(fx,u,0.);x=x*(1.-f.a)+f.rgb;}
    if(uB>0.)x=mix(x,textureLod(b,u,0.).rgb,uB);x*=uE*texelFetch(e,ivec2(0),0).r*(1.-uV*r2*r2*(1.4-.4*r2));x*=uWb;x*=1.+.60*exp2(-9.*dot(x,vec3(.25,.6,.15)));x=aces(x*1.60);
    x=mix(x,x*x*(3.-2.*x),.16);float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,uSat);x=mix(x*mix(vec3(1.),vec3(.93,1.,1.08),uTn),x*mix(vec3(1.),vec3(1.025,1.,.965),uTn),smoothstep(.08,.55,l));x=max(x,0.);
    x=mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));x+=(ign(gl_FragCoord.xy+fract(uT)*113.)-.5)*(1.3/255.)+(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.010*(1.-l);gl_FragColor=vec4(x,1.);}`);
  const one=v=>{const d=new T.DataTexture(new Uint16Array([T.DataUtils.toHalfFloat(v),0,0,T.DataUtils.toHalfFloat(1)]),1,1,T.RGBAFormat,T.HalfFloatType);d.needsUpdate=true;return d};this.one=one(1);this.ex=[rt(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter}),rt(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})];this.exI=0;this.exNew=true;
  this.pv={P:new M4(),V:new M4(),c:new V3(),ok:false};this.m=[new M4(),new M4(),new M4(),new M4()];this.set={ph:0}}
 // w,h = rezolucija crtanja; platno može biti veće pa zadnji prolaz sliku podigne i izoštri
 size(w,h){const q=this.q;w=Math.max(2,w|0);h=Math.max(2,h|0);if(this.w===w&&this.h===h)return;this.w=w;this.h=h;for(const k of['main','ao','ao2','v','c','h0','h1','df','fxr']){this[k]&&this[k].dispose();this[k]=null}this.mips.forEach(m=>m.dispose());
  const dt=new T.DepthTexture(w,h,T.UnsignedIntType);dt.minFilter=dt.magFilter=T.NearestFilter;this.main=rt(w,h,{samples:q.ms,depthBuffer:true,depthTexture:dt});this.tD.value=dt;this.uR.value.set(1/w,1/h);
  const N={minFilter:T.NearestFilter,magFilter:T.NearestFilter};if(q.ao){this.ao=rt(w/2,h/2,N);this.ao2=rt(w/2,h/2,N);G.tAO.value=this.ao2.texture;this.aoCold=true}if(q.vol){this.v=rt(w/4,h/4,N);this.c=rt(w,h)}if(q.taa){this.h0=rt(w,h);this.h1=rt(w,h)}
  this.mips=[];if(q.bloom)for(let i=1;i<=7&&(h>>i)>4;i++)this.mips.push(rt(w>>i,h>>i));this.fin.uniforms.uA.value=w/h;this.cut=2}
 pass(m,to){this.quad.material=m;this.R.setRenderTarget(to);this.R.render(this.sc,this.cam)}
 // o: dt, menu, focus, drone(vec4), drM, mist, sun, amb, mb
 render(S,cam,o){const R=this.R,q=this.q,ac=R.autoClear,pm=cam.projectionMatrix,e=pm.elements,w=this.w,h=this.h,[iv,pv,a,b]=this.m,p=this.pv;this.f++;const j8=e[8],j9=e[9];
  // matrice bez podrhtavanja, u odnosu na kameru (tačnije daleko od ishodišta)
  a.copy(cam.matrixWorldInverse);a.elements[12]=a.elements[13]=a.elements[14]=0;iv.multiplyMatrices(pm,a).invert();const c=cam.position;if(!p.ok){p.P.copy(pm);p.V.copy(a);p.c.copy(c);p.ok=true}
  b.makeTranslation(c.x-p.c.x,c.y-p.c.y,c.z-p.c.z);pv.multiplyMatrices(p.P,p.V).multiply(b);p.P.copy(pm);p.V.copy(a);p.c.copy(c);
  let jx=0,jy=0;if(q.taa){const k=this.f%16+1;jx=hal(k,2)-.5;jy=hal(k,3)-.5;e[8]+=2*jx/w;e[9]+=2*jy/h;G.uShP.value.x=(this.f%64)*.61803399%1;this.uF.value=this.f%64}
  R.setRenderTarget(this.main);R.render(S,cam);R.autoClear=false;this.uP.value.set(e[0],e[5],e[8],e[9]);this.uZ.value.set(cam.near,cam.far);let src=this.main;
  if(q.ao){const u=this.mAO.uniforms;u.uS.value.copy(sunDir).transformDirection(cam.matrixWorldInverse);u.uRad.value=o.menu?.16:1.9;this.pass(this.mAO,this.ao);this.mBl.uniforms.t.value=this.ao.texture;this.pass(this.mBl,this.ao2);G.uAOM.value.multiplyMatrices(pm,cam.matrixWorldInverse)}
  if(q.vol){const u=this.mV.uniforms;if(o.mist>0){u.uVR.value.setFromMatrix4(cam.matrixWorld);u.uC.value.copy(c);u.uM.value.set(o.mist,o.mh,320,0);u.uSu.value.copy(o.sun);u.uAm.value.copy(o.amb);this.pass(this.mV,this.v);const k=this.mC.uniforms;k.t.value=src.texture;k.tV.value=this.v.texture;this.pass(this.mC,this.c);src=this.c}}
  if(q.taa){const u=this.mT.uniforms,[A,B]=this.f&1?[this.h0,this.h1]:[this.h1,this.h0];u.t.value=src.texture;u.h.value=A.texture;u.uI.value.copy(iv);u.uPv.value.copy(pv);u.uJ.value.set(jx,jy);this.age=this.cut>0?0:this.age+1;u.uB.value=this.cut>0?1:Math.max(.07,1/(this.age+1));u.uDr.value.copy(o.drone);u.uDr.value.x-=c.x;u.uDr.value.y-=c.y;u.uDr.value.z-=c.z;
   // kretanje drona između dva kadra, u istom prostoru vezanom za kameru
   b.makeTranslation(-c.x,-c.y,-c.z).multiply(o.drM).multiply(a.makeTranslation(c.x,c.y,c.z));u.uDM.value.copy(b);this.pass(this.mT,B);src=B;if(this.cut>0)this.cut--}
  e[8]=j8;e[9]=j9;const F=this.fin.uniforms;
  if(o.focus&&q.taa){this.df||(this.df=rt(w,h));const u=this.mDf.uniforms;u.t.value=src.texture;u.uFo.value.set(o.focus,1,Math.min(30,h*.021),1);this.pass(this.mDf,this.df);src=this.df}
  if(q.bloom){let s=src;this.mips.forEach((m,i)=>{const u=this.dn.uniforms;u.t.value=s.texture;u.p.value.set(1/s.width,1/s.height);u.f.value=i?0:1;this.pass(this.dn,m);s=m});
   const u=this.mE.uniforms,A=this.ex[this.exI],B=this.ex[1-this.exI];u.t.value=s.texture;u.p.value=A.texture;u.uK.value.w=this.exNew?1:1-Math.exp(-Math.max(o.dt,.004)*1.7);this.pass(this.mE,B);this.exI=1-this.exI;this.exNew=false;F.e.value=B.texture;
   for(let i=this.mips.length-1;i>0;i--){const m=this.mips[i],k=this.up.uniforms;k.t.value=m.texture;k.p.value.set(1/m.width,1/m.height);k.w.value=.82;this.pass(this.up,this.mips[i-1])}F.b.value=this.mips[0].texture;F.uB.value=.055}else{F.b.value=src.texture;F.uB.value=0;F.e.value=this.one}
  F.uFx.value=0;if(this.fxOn&&q.taa){this.fxr||(this.fxr=rt(w,h));const cc=R.getClearColor(new T.Color()),ca=R.getClearAlpha();R.setClearColor(0,0);R.setRenderTarget(this.fxr);R.clear(true,false,false);R.render(this.fx,cam);R.setClearColor(cc,ca);F.fx.value=this.fxr.texture;F.uFx.value=1}
  {const D=o.drone,z=D.w>0&&D.y>-1e3?-(cam.matrixWorldInverse.elements[2]*D.x+cam.matrixWorldInverse.elements[6]*D.y+cam.matrixWorldInverse.elements[10]*D.z+cam.matrixWorldInverse.elements[14]):-9;F.uDz.value.set(z>0?z-D.w*.8:0,z>0?z+D.w*.8:-1,cam.near,cam.far)}F.t.value=src.texture;F.uI.value.copy(iv);F.uPv.value.copy(pv);F.uMB.value=q.taa&&!o.menu?Math.min(1,.0095/Math.max(o.dt,.004))*(o.mb||0):0;F.uSh.value=q.taa?1:.4;this.pass(this.fin,null);R.autoClear=ac;return iv}
}
