// Teren, jezero, trava
import * as T from 'three';
import {U,clamp,lerp,smooth,sunDir} from './env.js';
export const L=1800,N=450,SP=L/N,NV=N+1;export const HG=new Float32Array(NV*NV);
const hs=(i,j)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export function vn(x,y){const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);const a=hs(i,j),b=hs(i+1,j),c=hs(i,j+1),d=hs(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
export const fbm=(x,y,o)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*(vn(x,y)*2-1);const t=x*1.62+y*1.18+13;y=-x*1.18+y*1.62+7;x=t;a*=.5}return s};
const ridge=(x,y,o)=>{let s=0,a=.5,p=1;for(let i=0;i<o;i++){let n=1-Math.abs(vn(x,y)*2-1);n*=n;s+=a*n*p;p=clamp(n*1.6,0,1);const t=x*1.62+y*1.18+31;y=-x*1.18+y*1.62+17;x=t;a*=.5}return s};
function raw(x,z){let h=22+16*Math.sin(x*.0042+1.3)*Math.cos(z*.0037+.4)+8*Math.sin(x*.011+z*.008);
 h+=fbm(x*.012,z*.012,5)*9;const r=Math.hypot(x,z),m=smooth(430,1500,r);
 if(r>400){h+=330*Math.pow(m,1.15)*(.75+.5*vn(x*.0016+9,z*.0016))+m*(ridge(x*.00115+3,z*.00115+8,7)-.28)*820*(.35+.65*m)}
 const ld=Math.hypot(x-190,(z+140)*1.25)+fbm(x*.02+50,z*.02,3)*16;if(ld<185)h=lerp(h,-7-5*Math.max(0,1-ld/70),1-smooth(72,185,ld));return h}
export const FLATS=[[0,0,30,85],[-190,90,78,135],[-110,-165,34,80]].map(([x,z,a,b])=>({x,z,a,b,t:raw(x,z)}));
export function hgt(x,z){let h=raw(x,z);for(const f of FLATS){const d=Math.hypot(x-f.x,z-f.z);if(d<f.b){let t=clamp((d-f.a)/(f.b-f.a),0,1);t=t*t*(3-2*t);h=lerp(f.t+(h-f.t)*.06,h,t)}}return h}
for(let j=0;j<NV;j++)for(let i=0;i<NV;i++)HG[j*NV+i]=hgt(-L/2+i*SP,-L/2+j*SP);
export function ground(x,z){const fx=clamp((x+L/2)/SP,0,N-1e-4),fz=clamp((z+L/2)/SP,0,N-1e-4),i=fx|0,j=fz|0,u=fx-i,v=fz-j;
 const a=HG[j*NV+i],b=HG[j*NV+i+1],c=HG[(j+1)*NV+i],d=HG[(j+1)*NV+i+1];return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)}
export const slope=(x,z)=>Math.hypot(ground(x+3,z)-ground(x-3,z),ground(x,z+3)-ground(x,z-3))/6;
export const forest=(x,z)=>Math.sin(x*.012+1)*Math.cos(z*.01)+Math.sin((x+z)*.007)*.8+fbm(x*.03+4,z*.03,2)*.7;

// putevi: kućna tačka -> selo -> napušteni objekat -> jezero
export const ROADS=[[[4,3],[-28,14],[-70,30],[-112,58],[-150,86],[-190,102],[-232,92],[-280,70],[-350,66]],[[-190,102],[-196,140],[-184,185],[-150,240]],[[-28,14],[-52,-36],[-76,-92],[-92,-128],[-104,-140]],[[4,3],[40,-20],[78,-54],[103,-81]],[[-190,102],[-206,58],[-240,20]]]
 .map(p=>new T.CatmullRomCurve3(p.map(a=>new T.Vector3(a[0],0,a[1]))).getSpacedPoints(90));
export function roadDist(x,z){let m=1e9;for(const r of ROADS)for(const p of r){const d=(p.x-x)**2+(p.z-z)**2;if(d<m)m=d}return Math.sqrt(m)}

// R = put, G = šumsko tlo, B = pečena sjena (drveće i objekti dalje od prave sjene)
const SM=2048,sc=document.createElement('canvas');sc.width=sc.height=SM;const cx=sc.getContext('2d');
export const splat=new T.CanvasTexture(sc);splat.colorSpace=T.NoColorSpace;splat.generateMipmaps=true;splat.minFilter=T.LinearMipmapLinearFilter;splat.flipY=false;splat.anisotropy=8;
export function paintSplat(trees,boxes){const k=SM/L,X=x=>(x+L/2)*k;cx.globalCompositeOperation='source-over';cx.fillStyle='#000';cx.fillRect(0,0,SM,SM);cx.globalCompositeOperation='lighter';
 cx.lineCap=cx.lineJoin='round';for(const r of ROADS)for(const[w,a]of[[6.5,40],[4.6,90],[3.4,120]]){cx.strokeStyle=`rgb(${a},0,0)`;cx.lineWidth=w*k;cx.beginPath();r.forEach((p,i)=>i?cx.lineTo(X(p.x),X(p.z)):cx.moveTo(X(p.x),X(p.z)));cx.stroke()}
 const yard=(x,z,w,d,a)=>{cx.fillStyle=`rgb(${a},0,0)`;cx.save();cx.filter='blur(3px)';cx.fillRect(X(x-w/2),X(z-d/2),w*k,d*k);cx.restore()};yard(-110,-165,44,34,170);yard(-190,102,26,18,150);yard(0,0,9,9,110);
 const sp=document.createElement('canvas');sp.width=sp.height=64;const s=sp.getContext('2d');const g=s.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(0,70,0,1)');g.addColorStop(1,'rgba(0,0,0,1)');s.fillStyle=g;s.fillRect(0,0,64,64);
 const sb=document.createElement('canvas');sb.width=sb.height=64;const b=sb.getContext('2d');const g2=b.createRadialGradient(32,32,2,32,32,32);g2.addColorStop(0,'rgba(0,0,170,1)');g2.addColorStop(.55,'rgba(0,0,130,1)');g2.addColorStop(1,'rgba(0,0,0,1)');b.fillStyle=g2;b.fillRect(0,0,64,64);
 const hx=-sunDir.x,hz=-sunDir.z,hl=Math.hypot(hx,hz)||1,cot=Math.min(3.2,hl/Math.max(.1,sunDir.y)),ang=Math.atan2(hz,hx);
 for(const t of trees){if(Math.abs(t.x)>L/2||Math.abs(t.z)>L/2)continue;const r=t.h*.55*k;cx.drawImage(sp,X(t.x)-r,X(t.z)-r,2*r,2*r);
  const len=t.h*cot*k*.92,w=t.r*2.1*k;cx.save();cx.translate(X(t.x),X(t.z));cx.rotate(ang);cx.drawImage(sb,-w*.3,-w/2,len+w*.5,w);cx.restore()}
 for(const o of boxes||[]){if(o.y1-o.gy<1.5)continue;const n=5,h=(o.y1-o.gy)*cot;cx.fillStyle='rgb(0,0,70)';for(let i=0;i<n;i++){cx.save();cx.translate(X(o.x+hx/hl*h*i/n),X(o.z+hz/hl*h*i/n));cx.rotate(-o.a);cx.fillRect(-o.w*k,-o.d*k,o.w*2*k,o.d*2*k);cx.restore()}}
 splat.needsUpdate=true}

export const hTex=new T.DataTexture(HG,NV,NV,T.RedFormat,T.FloatType);hTex.needsUpdate=true;
export const HGLSL=`uniform sampler2D tH;float hT(ivec2 i){return texelFetch(tH,clamp(i,ivec2(0),ivec2(${N})),0).r;}
float gH(vec2 p){vec2 f=clamp((p+${L/2}.)/${SP.toFixed(4)},vec2(0.),vec2(${N}.-.001));ivec2 i=ivec2(floor(f));f=fract(f);float a=hT(i),b=hT(i+ivec2(1,0)),c=hT(i+ivec2(0,1)),d=hT(i+ivec2(1,1));return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;
// boja livade i polja: ista funkcija za tlo i vlati trave
export const MEADOW=`uniform sampler2D tNz;uniform float uSnow,uAut;
float fieldId(vec2 P){vec2 q=P-vec2(-190.,90.);float d=length(q);if(d<92.||d>300.)return 0.;vec2 r=vec2(dot(P,vec2(.8,.6)),dot(P,vec2(-.6,.8)));vec2 c=floor(r/vec2(38.,74.));vec2 e=abs(fract(r/vec2(38.,74.))-.5)*vec2(38.,74.);if(e.x>17.6||e.y>35.5)return 0.;float h=fract(c.x*.7548+c.y*.5698+c.x*c.y*.2137);return h<.32?0.:h<.60?1.:h<.80?2.:3.;}
vec3 meadow(vec2 P,out float dry){vec3 a=texture2D(tNz,P*.0017).rgb,b=texture2D(tNz,P*.013).rgb;dry=clamp((a.g-.5)*2.4+(b.r-.5)*1.5+.42,0.,1.);
 vec3 c=mix(vec3(.046,.083,.017),vec3(.150,.168,.056),dry);c=mix(c,mix(vec3(.13,.12,.03),vec3(.26,.19,.07),dry),uAut*.75);c*=.82+.36*b.g;return c;}`;

export function makeTerrain(S,tex,q){
 const uni={tG:{value:tex.g_grass},tM:{value:tex.g_moss},tMn:{value:tex.g_moss_n},tD:{value:tex.g_dirt},tR:{value:tex.g_rock},tRn:{value:tex.g_rock_n},tGv:{value:tex.gravel},tSn:{value:tex.snow_n},tNz:{value:tex.noise},tSp:{value:splat},uSnow:U.uSnow,uAut:U.uAut,uShC:U.uShC,uShR:U.uShR};
 const m=new T.MeshStandardMaterial({roughness:1,envMapIntensity:1});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW,vN2;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vN2=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW,vN2;uniform sampler2D tG,tM,tMn,tD,tR,tRn,tGv,tSn,tSp;uniform vec3 uShC;uniform float uShR;${MEADOW}
vec3 dt(sampler2D t,vec2 u,float mx){vec3 a=texture2D(t,u).rgb,m=textureLod(t,u,9.).rgb;return mix(vec3(1.),a/max(m,vec3(.004)),mx);}
vec2 nx(sampler2D t,vec2 u){return texture2D(t,u).xy*2.-1.;}`)
  .replace('#include <map_fragment>',`
 vec2 P=vW.xz;float D=length(vViewPosition),nr=1.-smoothstep(12.,70.,D),md=1.-smoothstep(90.,420.,D);vec3 gn=normalize(vN2);
 vec4 sp=texture2D(tSp,P/${L}.+.5);float inn=step(max(abs(P.x),abs(P.y)),${L/2-2}.);sp*=inn;
 vec3 nA=texture2D(tNz,P*.0031).rgb,nB=texture2D(tNz,P*.047).rgb,nC=texture2D(tNz,P*.31).rgb;nB=mix(texture2D(tNz,P.yx*vec2(.0083,-.0071)+.3).rgb,nB,md);
 float dry;vec3 md0=meadow(P,dry);
 vec3 gt=mix(dt(tG,P*.33,1.),dt(tM,P*.21,1.),.55)*mix(vec3(1.),dt(tM,P*.043,1.),.45*md);vec3 col=md0*gt;float rg=.93;vec2 n2=nx(tMn,P*.21)*.8*nr+nx(tMn,P*.031)*.5*md;
 // polja
 float fi=fieldId(P)*inn*(1.-smoothstep(.15,.3,abs(1.-gn.y)));if(fi>.5){float rw=dot(P,vec2(.8,.6));float ln=.5+.5*sin(rw*(fi>2.5?5.2:9.));ln=mix(.5,ln,1.-smoothstep(30.,170.,D));vec3 fc=fi<1.5?vec3(.40,.285,.095):fi<2.5?vec3(.095,.135,.032):vec3(.115,.072,.043);if(fi>2.5)n2.x+=cos(rw*5.2)*.5*(1.-smoothstep(30.,170.,D));fc=mix(fc,vec3(.13,.085,.05),uAut*(fi<2.5?.75:0.));
  col=fc*(.72+.5*ln)*(.8+.4*nB.g)*(fi>2.5?dt(tD,P*.3,.8):mix(vec3(1.),gt,.6));}
 // šumsko tlo
 vec3 fl=mix(vec3(.052,.036,.022)*dt(tD,P*.4,1.),vec3(.045,.062,.014)*dt(tM,P*.3,1.),smoothstep(.45,.62,nB.r));fl=mix(fl,vec3(.17,.075,.022)*dt(tD,P*.4,1.),uAut*.5*nC.g);
 float ff=smoothstep(.12,.5,sp.g*(.7+.6*nB.g));ff=max(ff,(1.-inn)*smoothstep(.44,.5,nA.g)*.7);col=mix(col,fl,ff);
 // put
 float rd=smoothstep(.22,.5,sp.r+(nB.g-.5)*.35+(nC.b-.5)*.2);vec3 rc=vec3(.21,.18,.145)*dt(tGv,P*.42,1.)*(.8+.4*nB.r);col=mix(col,rc,rd);n2=mix(n2,vec2(nC.b-.5,nC.g-.5)*.8*nr,rd);
 // obala
 float sh=1.-smoothstep(.5,2.6,vW.y+(nB.g-.5)*2.4);col=mix(col,vec3(.30,.255,.18)*dt(tGv,P*.3,.8),sh);col*=mix(1.,.5,smoothstep(.45,.05,vW.y)*step(-.5,vW.y));if(vW.y<0.)col=mix(col,vec3(.03,.055,.045),clamp(-vW.y/5.,0.,1.));
 // stijena
 float st=1.-gn.y;float rk=smoothstep(.20,.34,st+(nB.r-.5)*.26+(nA.r-.5)*.10+clamp((vW.y-230.)/900.,0.,.2));
 vec3 w3=pow(abs(gn),vec3(5.));w3/=w3.x+w3.y+w3.z;float rs=.085,rs2=.013;
 vec3 r1=texture2D(tR,vW.zy*rs).rgb*w3.x+texture2D(tR,vW.xy*rs).rgb*w3.z+texture2D(tR,P*rs).rgb*w3.y;vec3 r2=texture2D(tR,vW.zy*rs2).rgb*w3.x+texture2D(tR,vW.xy*rs2).rgb*w3.z+texture2D(tR,P*rs2).rgb*w3.y;float fr2=smoothstep(250.,900.,D);{float r3=.0031;vec3 q3=texture2D(tR,vW.zy*r3).rgb*w3.x+texture2D(tR,vW.xy*r3+.4).rgb*w3.z+texture2D(tR,P*r3).rgb*w3.y;r2=mix(r2,q3*(.7+.6*nB.r),fr2*.85);}
 vec3 rcol=mix(r2,r1*r2*3.6,.6*md+.15)*mix(vec3(1.05,.98,.88),vec3(.85,.88,.92),nA.b)*1.05;rcol=mix(rcol,rcol*vec3(.55,.62,.35),smoothstep(.55,.7,nB.g)*.5*(1.-smoothstep(200.,420.,vW.y)));
 vec2 rn=(nx(tRn,vW.zy*rs2)*w3.x+nx(tRn,vW.xy*rs2)*w3.z+nx(tRn,P*rs2)*w3.y)*1.1*(1.-fr2*.85)+(nx(tRn,vW.zy*rs)*w3.x+nx(tRn,vW.xy*rs)*w3.z+nx(tRn,P*rs)*w3.y)*.8*md;
 col=mix(col,rcol,rk);n2=mix(n2,rn,rk);
 // snijeg
 float hs=smoothstep(330.,470.,vW.y+(nA.g-.5)*260.+(nB.g-.5)*60.);float sw=max(hs*smoothstep(.55,.32,st+(nB.r-.5)*.25),uSnow*smoothstep(.52,.26,st+(nB.r-.5)*.3)*smoothstep(-.2,.6,vW.y));
 sw*=1.-uSnow*(rd*.72*smoothstep(.35,.6,nB.g+nC.g*.3)+ff*.30*smoothstep(.45,.6,nC.g))*(1.-hs);if(fi>2.5)sw*=.62+.38*smoothstep(-.6,.5,sin(dot(P,vec2(.8,.6))*5.2)+(nB.g-.5)*2.);
 vec3 sc=vec3(.80,.845,.91)*(.93+.12*nB.g);col=mix(col,sc,sw);rg=mix(rg,.72,sw);n2=mix(n2,nx(tSn,P*.16)*.55*nr+nx(tSn,P*.023)*.75*md,sw);
 // pečena sjena izvan dometa prave
 float fs=smoothstep(uShR*.72,uShR*.95,length(vW-uShC));float bs=smoothstep(.12,.55,sp.b);col*=1.-bs*fs*.66;col*=1.-ff*.22*(1.-uSnow*.6);
 diffuseColor=vec4(col,1.);`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=rg;')
  .replace('#include <normal_fragment_maps>','{vec3 wn=normalize(gn+vec3(n2.x,0.,-n2.y)*mix(1.,1.,rk)+vec3(0.,n2.x*.6,0.)*rk);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}');};
 {const pos=new Float32Array(NV*NV*3);for(let j=0;j<NV;j++)for(let i=0;i<NV;i++){const k=j*NV+i;pos[k*3]=-L/2+i*SP;pos[k*3+1]=HG[k];pos[k*3+2]=-L/2+j*SP}
  // blokovi po 50x50 da kartica crta samo ono što se vidi
  const nr=new Float32Array(NV*NV*3),v=new T.Vector3(),h=(i,j)=>HG[clamp(j,0,N)*NV+clamp(i,0,N)];for(let j=0;j<NV;j++)for(let i=0;i<NV;i++){v.set(h(i-1,j)-h(i+1,j),2*SP,h(i,j-1)-h(i,j+1)).normalize();v.toArray(nr,(j*NV+i)*3)}
  const PA=new T.BufferAttribute(pos,3),NA=new T.BufferAttribute(nr,3),B=50;
  for(let bj=0;bj<N;bj+=B)for(let bi=0;bi<N;bi+=B){const ix=new Uint32Array(B*B*6);let n=0,mn=1e9,mx=-1e9;for(let j=bj;j<bj+B;j++)for(let i=bi;i<bi+B;i++){const a=j*NV+i,b=a+1,c=a+NV,d=c+1;ix.set([a,c,b,b,c,d],n);n+=6;mn=Math.min(mn,HG[a]);mx=Math.max(mx,HG[d])}
   const g=new T.BufferGeometry();g.setAttribute('position',PA);g.setAttribute('normal',NA);g.setIndex(new T.BufferAttribute(ix,1));const w=B*SP;g.boundingSphere=new T.Sphere(new T.Vector3(-L/2+(bi+B/2)*SP,(mn+mx)/2,-L/2+(bj+B/2)*SP),Math.hypot(w*.72,(mx-mn)/2+20));
   const me=new T.Mesh(g,m);me.receiveShadow=true;me.matrixAutoUpdate=false;S.add(me)}}
 {// planine oko doline
  const M=200,R=4600,V=M+1,f=t=>Math.sign(t)*(Math.abs(t)<.42?Math.abs(t)/.42*880:880+Math.pow((Math.abs(t)-.42)/.58,1.45)*(R-880)),pos=new Float32Array(V*V*3),ix=[];
  for(let j=0;j<V;j++)for(let i=0;i<V;i++){const x=f(i/M*2-1),z=f(j/M*2-1),k=j*V+i;let y=hgt(x,z);if(Math.max(Math.abs(x),Math.abs(z))<892)y-=14;pos.set([x,y,z],k*3)}
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const a=j*V+i,b=a+1,c=a+V,d=c+1,ins=k=>Math.max(Math.abs(pos[k*3]),Math.abs(pos[k*3+2]))<860;if(ins(a)&&ins(b)&&ins(c)&&ins(d))continue;ix.push(a,c,b,b,c,d)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();const me=new T.Mesh(g,m);me.frustumCulled=false;S.add(me)}
 return m}

export function makeWater(S,tex,q){
 const m=new T.MeshStandardMaterial({color:0x000000,roughness:.06,metalness:0,transparent:true,envMapIntensity:1});
 const uR={tRef:{value:null},uRefM:{value:new T.Matrix4()},uRefOn:{value:0}};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tH:{value:hTex},tW:{value:tex.water_n},tI:{value:tex.ice},tSn:{value:tex.snow_n},tNz:{value:tex.noise},uSnow:U.uSnow,uT:U.uT,uWind:U.uWind},uR);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec4 vRf;uniform mat4 uRefM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vRf=uRefM*vec4(position,1.);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vW;varying vec4 vRf;uniform sampler2D tW,tI,tSn,tNz,tRef;uniform float uSnow,uT,uRefOn;uniform vec2 uWind;${HGLSL}`)
  .replace('#include <map_fragment>',`vec2 P=vW.xz;float dp=-gH(P);float D=length(vViewPosition);float fr=1.-smoothstep(60.,500.,D);
 vec2 w=(texture2D(tW,P*.11+vec2(uT*.021,uT*.013)).xy+texture2D(tW,P.yx*.067+vec2(-uT*.016,uT*.019)).xy-1.)*.55*fr+(texture2D(tW,P*.013+vec2(uT*.004,-uT*.006)).xy-.5)*.5;w*=.16+.03*length(uWind);
 vec3 nz=texture2D(tNz,P*.012).rgb;float foam=smoothstep(.38,.0,dp+(texture2D(tNz,P*.21+uT*.01).g-.5)*.5)*.5;
 vec3 col=mix(vec3(.035,.10,.085),vec3(.006,.030,.038),smoothstep(0.,5.,dp));col=mix(col,vec3(.55,.6,.6),foam*.6);float al=mix(.35,.97,smoothstep(0.,2.6,dp));
 float ice=uSnow;vec3 ic=texture2D(tI,P*.035).rgb*.62;float si=smoothstep(.40,.60,nz.g*.7+texture2D(tNz,P*.05).r*.35+smoothstep(2.2,.4,dp)*.35);ic=mix(ic,vec3(.80,.845,.91),si);col=mix(col,ic,ice);al=mix(al,1.,ice);w=mix(w,(texture2D(tSn,P*.12).xy-.5)*mix(.04,.7,si),ice);
 diffuseColor=vec4(col,al);`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.05,mix(.13,.75,si),ice);')
  .replace('#include <normal_fragment_maps>','{normal=normalize((viewMatrix*vec4(normalize(vec3(w.x,1.,w.y)),0.)).xyz);}')
  .replace('#include <opaque_fragment>',`if(uRefOn>.5){vec2 ru=vRf.xy/vRf.w+w*.28;vec4 rf=texture2D(tRef,ru);float fz=.02+.98*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.);fz*=mix(1.,.5*(1.-si),ice);outgoingLight=mix(outgoingLight,totalDiffuse+rf.rgb*fz+reflectedLight.directSpecular,rf.a);diffuseColor.a=max(diffuseColor.a,fz);}
#include <opaque_fragment>`)};
 const w=new T.Mesh(new T.PlaneGeometry(420,360).rotateX(-Math.PI/2).translate(190,0,-140),m);w.receiveShadow=true;w.renderOrder=2;S.add(w);w.userData.ref=uR;return w}

// planarni odraz jezera (samo Visoka/Ultra i kad je jezero u kadru)
export class Mirror{constructor(R,w,h){this.R=R;this.rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:0});this.cam=new T.PerspectiveCamera()}
 render(S,cam,water,hide){const c=this.cam,u=water.userData.ref;u.uRefOn.value=0;const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  if(cam.position.y<.02||!f.intersectsObject(water)||Math.hypot(cam.position.x-190,cam.position.z+140)>620)return;
  const p=new T.Vector3().setFromMatrixPosition(cam.matrixWorld),dir=new T.Vector3(0,0,-1).transformDirection(cam.matrixWorld),up=new T.Vector3(0,1,0).transformDirection(cam.matrixWorld);p.y*=-1;dir.y*=-1;up.y*=-1;
  c.position.copy(p);c.up.copy(up);c.lookAt(p.clone().add(dir));c.projectionMatrix.copy(cam.projectionMatrix);c.near=cam.near;c.far=cam.far;c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();
  u.uRefM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  const pl=new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0,1,0),new T.Vector3(0,.05,0)).applyMatrix4(c.matrixWorldInverse),cp=new T.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant),e=c.projectionMatrix.elements,q=new T.Vector4((Math.sign(cp.x)+e[8])/e[0],(Math.sign(cp.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
  cp.multiplyScalar(2/cp.dot(q));e[2]=cp.x;e[6]=cp.y;e[10]=cp.z+1;e[14]=cp.w;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const vis=hide.map(o=>o.visible);hide.forEach(o=>o.visible=false);const au=this.R.shadowMap.autoUpdate;this.R.shadowMap.autoUpdate=false;this.R.setRenderTarget(this.rt);this.R.render(S,c);this.R.shadowMap.autoUpdate=au;hide.forEach((o,i)=>o.visible=vis[i]);u.tRef.value=this.rt.texture;u.uRefOn.value=1}}

export function makeGrass(S,tex,q){if(!q.grass)return null;const BL=7,g=new T.InstancedBufferGeometry(),v=[],n=[],ix=[],r=(()=>{let s=5;return()=>(s=(s*16807)%2147483647)/2147483647})();
 for(let b=0;b<BL;b++){const a=r()*6.283,rr=Math.sqrt(r())*.17,x=Math.cos(a)*rr,z=Math.sin(a)*rr,ya=r()*6.283,w=.010+r()*.008,h=.55+r()*.55,le=.18+r()*.4,dx=Math.cos(ya),dz=Math.sin(ya),lx=-dz,lz=dx,o=v.length/3;
  for(const[t,ww]of[[0,1],[.5,.8],[1,0]])for(const s of ww?[-1,1]:[0]){v.push(x+dx*s*w*ww+lx*le*t*t*.5,h*t,z+dz*s*w*ww+lz*le*t*t*.5);n.push(lx,b/BL,lz)}ix.push(o,o+1,o+2,o+2,o+1,o+3,o+2,o+3,o+4)}
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);
 const of=new Float32Array(q.grass*4);for(let i=0;i<q.grass;i++){of[i*4]=r();of[i*4+1]=r();of[i*4+2]=r();of[i*4+3]=r()}g.setAttribute('aO',new T.InstancedBufferAttribute(of,4));g.instanceCount=q.grass;
 const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.7,envMapIntensity:.8});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tH:{value:hTex},tNz:{value:tex.noise},tSp:{value:splat},uSnow:U.uSnow,uAut:U.uAut,uT:U.uT,uWind:U.uWind,uGr:{value:q.grassR}});
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 aO;varying vec3 vGc;varying float vGt;uniform sampler2D tSp;uniform float uT,uGr;uniform vec2 uWind;${HGLSL}${MEADOW}`)
  .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3(normal.x*.45,1.,normal.z*.45));')
  .replace('#include <begin_vertex>',`float S2=uGr*2.;vec2 g0=aO.xy*S2,p=mod(g0-cameraPosition.xz,S2)-uGr+cameraPosition.xz;float h=gH(p);float dx=gH(p+vec2(1.5,0.))-h,dz=gH(p+vec2(0.,1.5))-h;
 vec4 sp=texture2D(tSp,p/${L}.+.5);float dry;vec3 c=meadow(p,dry);float fi=fieldId(p);vec3 b2=texture2D(tNz,p*.05).rgb;float dist=length(vec3(p.x,h,p.y)-cameraPosition);
 float ht=mix(.15,.46,smoothstep(.40,.66,b2.g+(b2.r-.5)*.5))*(.7+.6*aO.z);float wd=1.;
 if(fi>.5&&fi<1.5){ht=.72+.12*aO.z;c=vec3(.42,.30,.10);wd=.8;}else if(fi>1.5&&fi<2.5){ht=.42;c=vec3(.085,.155,.022);wd=1.5;}else if(fi>2.5)ht=0.;
 ht*=1.-smoothstep(.12,.34,sp.r);ht*=1.-.75*smoothstep(.2,.5,sp.g);ht*=smoothstep(.7,2.6,h);ht*=1.-smoothstep(.42,.6,length(vec2(dx,dz))/1.5);ht*=1.-smoothstep(uGr*.62,uGr*.98,dist);
 if(uSnow>.5){ht*=aO.w<.16?.85:0.;c=vec3(.30,.22,.12);}
 if(length(p)<1.7)ht=0.;
 float a=aO.w*6.283;mat2 ro=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 q0=position;q0.xz=ro*q0.xz;vec3 transformed=vec3(q0.x*mix(1.,1.9,smoothstep(10.,40.,dist))*wd,q0.y*ht,q0.z*wd);transformed.xz*=mix(.6,1.25,smoothstep(.1,.5,ht));
 float t2=position.y*position.y;float gs=sin(uT*1.7+p.x*.35+p.y*.22)*.5+sin(uT*3.9+p.x*1.3-p.y*.9)*.22+.55;transformed.xz+=uWind*(.022*gs)*t2*ht*2.2;
 if(ht<.02)transformed=vec3(0.,-50.,0.);transformed+=vec3(p.x,h-.02,p.y);
 vGt=position.y;float hv=fract(aO.z*17.+normal.y*3.7);vGc=c*(.75+.6*hv);if(uSnow<.5&&fi<.5&&hv>.90&&aO.w>.72&&ht>.2&&uAut<.5){vec3 fl=b2.b>.52?vec3(.75,.72,.62):b2.b>.47?vec3(.72,.50,.03):vec3(.32,.16,.55);vGc=mix(vGc,fl,step(.8,position.y));}`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vGc;varying float vGt;').replace('#include <color_fragment>','diffuseColor.rgb=vGc*mix(.55,1.5,clamp(vGt,0.,1.));')
   .replace('float faceDirection','float fD0')
   .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
   .replace('#include <opaque_fragment>',`
#if NUM_DIR_LIGHTS>0
 {float tr=pow(max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.),3.);outgoingLight+=diffuseColor.rgb*directLight.color*tr*.28*clamp(vGt,0.,1.);}
#endif
#include <opaque_fragment>`)};
 const me=new T.Mesh(g,m);me.frustumCulled=false;me.receiveShadow=true;S.add(me);return me}
export function fieldIdJS(x,z){const qx=x+190,qz=z-90,d=Math.hypot(qx,qz);if(d<92||d>300)return 0;const a=(x*.8+z*.6)/38,b=(-x*.6+z*.8)/74,e=Math.abs(a-Math.floor(a)-.5)*38,f=Math.abs(b-Math.floor(b)-.5)*74;if(e>17.6||f>35.5)return 0;const A=Math.floor(a),B=Math.floor(b);let h=A*.7548+B*.5698+A*B*.2137;h-=Math.floor(h);return h<.32?0:h<.6?1:h<.8?2:3}
