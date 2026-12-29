// Svjetlo: kvalitet, sezone, atmosfera, sjene, ambijent, magla i nebo
import * as T from 'three';
import {atmosphere} from './atmo.js?v=3';
export const DEG=Math.PI/180;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// sc = ploča sjene uz kameru, ss = sjena cijele doline, shq 2 = meke sjene, vis = mreža vidljivosti neba, gd = gustina trave
export const QUAL={
 niska:  {n:'Niska',  pr:1,   ms:0,taa:0,bloom:0,ao:0,vol:0, sc:1024,ss:2048,shq:1,vis:[160,4,20],gd:0,  gR:0, l0:14,l1:50, trees:3000,far:5000, tile:128,refl:0,aniso:2,ga:512, det:0},
 srednja:{n:'Srednja',pr:1.5, ms:2,taa:0,bloom:1,ao:0,vol:0, sc:1536,ss:3072,shq:1,vis:[256,5,28],gd:.45,gR:34,l0:24,l1:85, trees:5200,far:12000,tile:192,refl:0,aniso:4,ga:512, det:1},
 visoka: {n:'Visoka', pr:1.5, ms:2,taa:1,bloom:1,ao:2,vol:24,sc:2048,ss:4096,shq:2,vis:[448,6,44],gd:1,  gR:72,l0:40,l1:135,trees:7600,far:26000,tile:256,refl:1,aniso:8,ga:1024,det:2},
 ultra:  {n:'Ultra',  pr:2,   ms:4,taa:1,bloom:1,ao:3,vol:40,sc:3072,ss:6144,shq:2,vis:[512,6,60],gd:1.6,gR:96,l0:60,l1:200,trees:9000,far:38000,tile:256,refl:1,aniso:16,ga:1024,det:2}};

// az/el = položaj sunca; boje neba i svjetla dolaze iz proračuna atmosfere
export const SEASONS={
 ljeto:{n:'Ljeto',snow:0,aut:0,az:58,el:40,E:9.6,haze:1.5,fog:8.5e-5,fh:.0022,mist:.0005,mh:.030,exp:.92,cl:.80,cs:.62,wb:[.985,1,1.06],sat:1.12,key:.22,tn:.5,sky:'sky_l',gnd:[.100,.110,.055]},
 jesen:{n:'Jesen',snow:0,aut:1,az:78,el:14,E:12.5,haze:2.6,fog:1.15e-4,fh:.0035,mist:.0020,mh:.045,exp:1.04,cl:.85,cs:.35,wb:[1.0,1,1.10],sat:1.07,key:.22,tn:.6,sky:'sky_j',gnd:[.140,.110,.060]},
 zima: {n:'Zima', snow:1,aut:0,az:62,el:23,E:9.2,haze:1.4,fog:9.0e-5,fh:.0026,mist:.0011,mh:.040,exp:.50,cl:.85,cs:.45,wb:[.965,1,1.05],sat:1.04,key:.45,tn:.7,sky:'sky_z',gnd:[.62,.66,.72]}};

const v4=()=>new T.Vector4(),v3=()=>new T.Vector3();
export const U={uT:{value:0},uSnow:{value:0},uAut:{value:0},uWind:{value:new T.Vector2(1,0)},uSunV:{value:new T.Vector3(0,1,0)},uImp:{value:100}};
export const sunDir=U.uSunV.value;
const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);white.needsUpdate=true;
// uniformi koje dijele svi osvijetljeni materijali
export const G={uT:U.uT,uSnow:U.uSnow,uAut:U.uAut,uSunV:U.uSunV,tShD:{value:null},tShS:{value:null},tNz:{value:null},tHf:{value:null},tAO:{value:white},tVis:{value:null},
 uCa:{value:[v4(),v4(),v4()]},uCs:{value:v4()},uCt:{value:v4()},uShK:{value:v4()},uShP:{value:v4()},uFP:{value:v4()},uF:{value:[v3(),v3(),v3(),v3()]},uCl:{value:new T.Vector2()},uSunA:{value:new T.Vector2(1,0)},uAOM:{value:new T.Matrix4()},uDrM:{value:new T.Matrix4()},uVs:{value:v4()},uBn:{value:v3()}};

// ---------- zajednička GLSL biblioteka ----------
// Sjene su u "visinskom" prostoru: tačka se po sunčevoj zraci spušta na ravan y=0, a dubina je prava visina zaklona.
// Zato na ravnom tlu nema ni treperenja ni odvajanja sjene od predmeta.
export const SHLIB=q=>`
#define SHQ ${q.shq}
#define SCF ${q.sc}.
// krošnje: sjenu im bacaju kartice okrenute suncu, pa prelaz ide kroz dubinu krošnje
#ifdef SHTREE
#define SOFT 1.
#else
#define SOFT 0.
#endif
#define SHH(t,u) (uShK.z+(1.-textureLod(t,u,0.).r)*uShK.w)
uniform highp sampler2D tShD,tShS;uniform vec4 uCa[3],uCs,uCt,uShK,uShP;uniform vec3 uSunV;uniform vec2 uCl,uSunA;uniform sampler2D tNz;
float ignN(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float cloudSh(vec2 q){float n=textureLod(tNz,q*.00042+uCl,1.).r*.60+textureLod(tNz,q*.00131+uCl*2.3,1.).g*.40;return 1.-uShP.w*smoothstep(.485,.60,n);}
float terrSh(vec2 q,float y){vec2 u=(q-uCt.xy)*uCt.z+.5;if(max(abs(u.x-.5),abs(u.y-.5))>.497)return 1.;vec2 t=u*SCF-.5,f=fract(t);t=(floor(t)+.5)/SCF+1.;float e=1./SCF;
 vec4 h=vec4(SHH(tShD,t*.5),SHH(tShD,(t+vec2(e,0.))*.5),SHH(tShD,(t+vec2(0.,e))*.5),SHH(tShD,(t+vec2(e,e))*.5));vec4 v=1.-clamp((h-y-2.2)*.14,0.,1.);return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);}
float statSh(vec2 q,float y){vec2 u=(q-uCs.xy)*uCs.z+.5;if(max(abs(u.x-.5),abs(u.y-.5))>.499)return 1.;vec2 t=u*uCs.w-.5,f=fract(t);t=(floor(t)+.5)/uCs.w;float e=1./uCs.w;
 vec4 h=vec4(SHH(tShS,t),SHH(tShS,t+vec2(e,0.)),SHH(tShS,t+vec2(0.,e)),SHH(tShS,t+vec2(e,e)));vec4 v=1.-clamp(mix((h-y-.45)*.9,(h-y-1.2)*.24,SOFT),0.,1.);return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);}
#define GR(d) d=mat2(-.7373688,.6754903,-.6754903,-.7373688)*d
float casSh(vec2 u,vec2 tl,vec4 C,float y,vec2 g,float ph,float so){
#if defined(SHLEAF)
 float l=0.,a=ph*6.2831853;vec2 d=vec2(cos(a),sin(a));float R=C.w*2.2+.05;for(int i=0;i<4;i++){GR(d);vec2 o=d*sqrt((float(i)+.5)*.25)*R;float k=SHH(tShD,(u+o*C.z+.5+tl)*.5)-y;l+=1.-clamp(so>.5?(k-.9)*.26:(k-.06-C.w)*14.,0.,1.);}return l*.25;
#elif SHQ==2
 float st=min(1./uSunV.y,2.6),a=ph*6.2831853,R=C.w*8.5,bi=C.w*.8+.004,oc=0.,n=0.;vec2 d=vec2(cos(a),sin(a)),px=vec2(-uSunA.y,uSunA.x);
 float rj=fract(ph*7.31);for(int i=0;i<10;i++){GR(d);vec2 p=d*sqrt((float(i)+rj)*.1)*R,o=uSunA*(p.x*st)+px*p.y;float h=SHH(tShD,(u+o*C.z+.5+tl)*.5);if(h>y+dot(o,g)+bi){oc+=h;n+=1.;}}
 if(n<.5)return 1.;float w=clamp((oc/n-y)*uShP.z,C.w*.8,R),l=0.;
 for(int i=0;i<16;i++){GR(d);vec2 p=d*sqrt((float(i)+rj)*.0625)*w,o=uSunA*(p.x*st)+px*p.y;l+=step(SHH(tShD,(u+o*C.z+.5+tl)*.5),y+dot(o,g)+bi);}
 return l*.0625;
#else
 vec2 t=(u+.5)*SCF-.5,f=fract(t);t=(floor(t)+.5)/SCF+tl;float e=1./SCF,bi=C.w*1.3+.01,s=0.;vec3 wx=vec3(1.-f.x,1.,f.x),wy=vec3(1.-f.y,1.,f.y);
 for(int j=0;j<3;j++)for(int i=0;i<3;i++){vec2 o=vec2(float(i)-1.,float(j)-1.);s+=wx[i]*wy[j]*step(SHH(tShD,(t+o*e)*.5),y+dot((o+.5-f)*C.w,g)+bi);}return s*.25;
#endif
}
float sunVis(vec3 P,vec3 N,float ph){vec2 q=P.xz-uShK.xy*P.y;float y=P.y,v=terrSh(q,y);if(v<.004)return 0.;v*=cloudSh(q);
 vec2 g=vec2(0.);
#ifndef SHLEAF
 g=clamp(-N.xz*uSunV.y/max(dot(N,uSunV),.10),-2.6,2.6);
#endif
 vec2 a=(q-uCa[0].xy)*uCa[0].z,b=(q-uCa[1].xy)*uCa[1].z,c=(q-uCa[2].xy)*uCa[2].z;float dz=ph*.035;
 if(max(abs(a.x),abs(a.y))<.462-dz)return v*casSh(a,vec2(0.),uCa[0],y,g,ph,0.);
 if(max(abs(b.x),abs(b.y))<.470-dz)return v*casSh(b,vec2(1.,0.),uCa[1],y,g,ph,SOFT*step(float(SHQ),1.5));
 if(max(abs(c.x),abs(c.y))<.480-dz)return v*casSh(c,vec2(0.,1.),uCa[2],y,g,ph,SOFT);
 return v*statSh(q,y);}`;
const LIB=q=>SHLIB(q)+`
uniform highp sampler2D tHf,tAO;uniform highp sampler3D tVis;uniform vec4 uFP,uVs;uniform vec3 uF[4];uniform mat4 uAOM,uDrM;uniform vec3 uBn;uniform float uSnow,uAut,uT;
// vidljivost neba u okolini tačke (mreža preko cijele doline): x = prosjek, yzw = smjer
vec4 skyVis(vec3 P){float e=max(abs(P.x),abs(P.z));if(e>890.)return vec4(1.,0.,.5,0.);vec2 u=P.xz/1800.+.5;float a=clamp(P.y-texture2D(tHf,u).r,0.,26.);
 vec4 v=texture(tVis,vec3(u,(sqrt(a/26.)*(uVs.x-1.)+.5)/uVs.x));return mix(v,vec4(1.,0.,.5,0.),smoothstep(820.,890.,e));}
#ifdef USE_SAO
vec2 scrAO(vec3 P){vec4 c=uAOM*vec4(P,1.);if(c.w<=0.)return vec2(1.);vec2 u=c.xy/c.w*.5+.5;if(max(abs(u.x-.5),abs(u.y-.5))>.5)return vec2(1.);
 ivec2 z=textureSize(tAO,0);vec2 t=u*vec2(z)-.5,f=fract(t);ivec2 i=ivec2(floor(t));vec3 s=vec3(1.,1.,1.)*1e-3;for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);vec4 a=texelFetch(tAO,clamp(i+o,ivec2(0),z-1),0);float w=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)*max(0.,1.-abs(a.z-c.w)/(c.w*.045+.02));s+=vec3(a.xy,1.)*w;}return s.xy/s.z;}
#endif
vec3 hazeC(vec3 d){float c=dot(d.xz/max(length(d.xz),1e-4),uSunA);return max(uF[0]+c*(uF[1]+c*uF[2])+uF[3]*exp(8.*(c-1.)),0.);}
/*X*/`;
let LIBS='';
export function inject(s){Object.assign(s.uniforms,G);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+LIBS);return s}
export const add=(s,code)=>{s.fragmentShader=s.fragmentShader.replace('/*X*/',code+'\n/*X*/')};

export function setupLighting(q){LIBS=(q.ao?'#define USE_SAO\n':'')+LIB(q);
 T.Material.prototype.onBeforeCompile=function(s){if(this.isMeshStandardMaterial)inject(s)};
 T.Material.prototype.customProgramCacheKey=function(){return'std'};
 const C=T.ShaderChunk;
 C.lights_fragment_begin=`
vec3 geometryPosition=-vViewPosition;vec3 geometryNormal=normal;vec3 geometryViewDir=(isOrthographic)?vec3(0.,0.,1.):normalize(vViewPosition);vec3 geometryClearcoatNormal=vec3(0.);
#ifdef USE_CLEARCOAT
 geometryClearcoatNormal=clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
 float dotNVi=saturate(dot(normal,geometryViewDir));if(material.iridescenceThickness==0.0){material.iridescence=0.0;}else{material.iridescence=saturate(material.iridescence);}
 if(material.iridescence>0.0){material.iridescenceFresnel=evalIridescence(1.0,material.iridescenceIOR,dotNVi,material.iridescenceThickness,material.specularColor);material.iridescenceF0=Schlick_to_F0(material.iridescenceFresnel,1.0,dotNVi);}
#endif
vec3 gP=cameraPosition+(vec4(geometryPosition,0.)*viewMatrix).xyz,gNg=normalize((vec4(nonPerturbedNormal,0.)*viewMatrix).xyz),gN=normalize((vec4(normal,0.)*viewMatrix).xyz);float gPh=fract(ignN(gl_FragCoord.xy)+uShP.x);vec2 gS=vec2(1.);
#ifdef USE_SAO
 #ifdef DRONE
 gS=scrAO((uDrM*vec4(gP,1.)).xyz);
 #else
 gS=scrAO(gP);
 #endif
#endif
IncidentLight directLight;directLight.color=vec3(0.);directLight.direction=vec3(0.,1.,0.);directLight.visible=true;float gSun=0.;
#if (NUM_DIR_LIGHTS>0)&&defined(RE_Direct)
 directLight.direction=directionalLights[0].direction;directLight.color=directionalLights[0].color;
 #ifndef SHP
 #define SHP gP
 #endif
 #ifdef SHLEAF
 gSun=sunVis(SHP,gNg,gPh);
 #else
 if(dot(nonPerturbedNormal,directLight.direction)>-.02)gSun=sunVis(SHP,gNg,gPh);
 #endif
 gSun*=gS.y;directLight.color*=gSun;
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
#if defined(RE_IndirectDiffuse)
 vec3 iblIrradiance=vec3(0.);vec3 irradiance=getAmbientLightIrradiance(ambientLightColor);
#endif
#if defined(RE_IndirectSpecular)
 vec3 radiance=vec3(0.);vec3 clearcoatRadiance=vec3(0.);
#endif`;
 // ambijent: mreža vidljivosti + zaklonjenost iz slike, s obojenim odbijanjem unutar pukotina
 C.aomap_fragment=`
#if defined(STANDARD)&&defined(RE_IndirectDiffuse)
{vec4 sv=skyVis(gP+gNg*1.1);float op=.5+.5*gN.y,av=clamp((sv.x*.5+dot(sv.yzw,gN)+.10)/(op+.10),0.,1.);
#ifdef GAO
 av*=GAO;
#endif
 float ao=av*gS.x;vec3 al=material.diffuseColor;vec3 mb=max(vec3(ao),((ao*(2.0404*al-.3324)+(-4.7951*al+.6417))*ao+(2.7552*al+.6903))*ao);
 reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*mb+al*uBn*(1.-sv.x*.85)*gS.x;float dnv=saturate(dot(geometryNormal,geometryViewDir));float so=computeSpecularOcclusion(dnv,ao,material.roughness);
 vec3 rr=reflect(-geometryViewDir,geometryNormal);float ry=dot(rr,viewMatrix[1].xyz);so*=clamp((sv.x*.5+dot(sv.yzw,(vec4(rr,0.)*viewMatrix).xyz)+.12)/(.5+.5*ry+.12),0.,1.);
 reflectedLight.indirectSpecular*=so;
 #if defined(USE_CLEARCOAT)
 clearcoatSpecularIndirect*=so;
 #endif
}
#endif`;
 // vazdušna perspektiva: plavo raspršenje + izmaglica koja s visinom rjeđa; boja je tačno boja horizonta u tom smjeru
 C.fog_pars_vertex='';C.fog_vertex='';C.fog_pars_fragment='';
 C.fog_fragment=`
#if defined(USE_FOG)&&defined(STANDARD)
{vec3 fv=(vec4(-vViewPosition,0.)*viewMatrix).xyz;float fd=length(fv);vec3 fw=fv/fd;float k=uFP.y*fv.y;float ig=abs(k)<.001?1.:(1.-exp(-k))/k;float hd=uFP.x*exp(-uFP.y*max(cameraPosition.y,0.))*ig;
 vec3 tr=exp(-(vec3(5.8e-6,13.6e-6,33.1e-6)*uFP.z+hd)*fd);gl_FragColor.rgb=gl_FragColor.rgb*tr+hazeC(fw)*(1.-tr);}
#endif`}

// Predmeti: mapa normala s hrapavošću u plavom kanalu, tragovi vremena i snijeg na svemu što gleda prema gore
export function patch(m,o={}){const prev=o.also;m.onBeforeCompile=s=>{inject(s);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp,vWn;varying vec2 vWt;'+(o.wt?'attribute vec2 aW;':'')).replace('#include <fog_vertex>','#include <fog_vertex>\n{mat4 wm=modelMatrix'+(o.inst?'*instanceMatrix':'')+';vWp=(wm*vec4(transformed,1.)).xyz;vWn=mat3(wm)*objectNormal;vWt='+(o.wt?'aW':'vec2(9.,.5)')+';}');
  add(s,`varying vec3 vWp,vWn;varying vec2 vWt;
vec3 triN(vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(tNz,p.zy*s).rgb*w.x+texture2D(tNz,p.xz*s).rgb*w.y+texture2D(tNz,p.xy*s).rgb*w.z;}`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
#ifdef USE_NORMALMAP
 vec3 nt=texture2D(normalMap,vNormalMapUv).xyz;roughnessFactor=nt.z;nt.xy=(nt.xy*2.-1.)*normalScale;normal=normalize(tbn*vec3(nt.xy,sqrt(max(0.05,1.-dot(nt.xy,nt.xy)))));
#endif
 vec3 wgn=normalize(vWn)*(gl_FrontFacing?1.:-1.);
 ${o.age||''}
 ${o.nosnow?'':`{vec3 wn=inverseTransformDirection(normal,viewMatrix);vec3 sz=texture2D(tNz,vWp.xz*.23).rgb;float up=mix(wn.y,wgn.y,.75);float sn=uSnow*smoothstep(.40,.62,up+(sz.g-.5)*.34);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90),sn);roughnessFactor=mix(roughnessFactor,.80,sn);metalnessFactor*=1.-sn;normal=normalize(mix(normal,nonPerturbedNormal,sn*.92));}`}`);
  prev&&prev(s)};m.customProgramCacheKey=()=>'p'+(o.nosnow?1:0)+(o.inst?1:0)+(o.wt?1:0)+(o.key||'');return m}

// ---------- nebo ----------
const SKYF=`uniform vec3 uSunV,uZ,uSh,uAm,uGnd,uF[4],uSc;uniform vec2 uSunA;uniform float uCloud,uE;uniform sampler2D tC;uniform highp sampler2D tSky;varying vec3 vD;
vec3 hazeC(vec3 d){float c=dot(d.xz/max(length(d.xz),1e-4),uSunA);return max(uF[0]+c*(uF[1]+c*uF[2])+uF[3]*exp(8.*(c-1.)),0.);}
vec3 sky(vec3 d,float disc){float y=max(d.y,0.),e=asin(min(y,1.)),az=acos(clamp(dot(d.xz/max(length(d.xz),1e-4),uSunA),-1.,1.));
 vec3 c=texture2D(tSky,vec2(az/3.14159265*.98958+.00521,sqrt(e/1.5707963)*.984375+.0078)).rgb*uE;c=mix(hazeC(d),c,smoothstep(.0,.035,d.y));
 vec2 uv=vec2(atan(d.z,d.x)/6.2831853-atan(uSunV.z,uSunV.x)/6.2831853,e/1.5707963),dx=dFdx(uv),dy=dFdy(uv);if(abs(dx.x)>.5)dx.x-=sign(dx.x);if(abs(dy.x)>.5)dy.x-=sign(dy.x);
 vec2 tx=vec2(.65/4096.,.65/1024.);vec3 cl=(textureGrad(tC,uv+tx,dx,dy).rgb+textureGrad(tC,uv-tx,dx,dy).rgb+textureGrad(tC,uv+vec2(tx.x,-tx.y),dx,dy).rgb+textureGrad(tC,uv+vec2(-tx.x,tx.y),dx,dy).rgb)*.25;float a=clamp(cl.b*uCloud,0.,1.),dd=clamp(dot(d,uSunV),-1.,1.);
 vec3 cc=cl.r*uSh+cl.g*uAm;float t=1.6/max(y,.045);vec3 tr=exp(-t*vec3(.010,.017,.030));cc=cc*tr+c*cl.b*(1.-tr);
 c=c*(1.-a)+cc*uCloud;c+=disc*uSc*(smoothstep(.999955,.999982,dd)*2600.+pow(max(dd,0.),2600.)*14.)*pow(1.-a,3.);return c;}`;
export function makeSky(){const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uSunV:U.uSunV,uSunA:G.uSunA,uF:G.uF,uZ:{value:v3()},uSh:{value:v3()},uAm:{value:v3()},uGnd:{value:v3()},uSc:{value:v3()},uCloud:{value:1},uE:{value:1},tC:{value:null},tSky:{value:null},uDisc:{value:1}},
  vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;gl_Position.z*=.999999;}',
  fragmentShader:SKYF+`uniform float uDisc;void main(){vec3 d=normalize(vD);vec3 c=sky(d,uDisc);if(d.y<0.)c=mix(c,uDisc>.5?hazeC(d):uGnd,smoothstep(0.,uDisc>.5?.02:.10,-d.y));gl_FragColor=vec4(min(c,vec3(uDisc>.5?900.:40.)),1.);}`});
 const s=new T.Mesh(new T.SphereGeometry(1,48,32),m);s.frustumCulled=false;s.renderOrder=-1;return s}
export function applyAtmosphere(sky,sun,s){const el=s.el*DEG,az=s.az*DEG,A=atmosphere(el,s.haze,s.snow?.7:.2),E=s.E,u=sky.material.uniforms;
 sunDir.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az));G.uSunA.value.set(sunDir.x,sunDir.z).normalize();
 const h=new Uint16Array(A.lut.length);for(let i=0;i<h.length;i++)h[i]=T.DataUtils.toHalfFloat(A.lut[i]);const t=new T.DataTexture(h,A.W,A.H,T.RGBAFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;u.tSky.value&&u.tSky.value.dispose();u.tSky.value=t;
 A.fit.forEach((f,i)=>G.uF.value[i].set(f[0]*E,f[1]*E,f[2]*E));u.uE.value=E;u.uCloud.value=s.cl;u.uSc.value.fromArray(A.sun).multiplyScalar(E*.09);u.uSh.value.fromArray(A.sunHi).multiplyScalar(E*.25);{const a=A.amb,l=a[0]*.3+a[1]*.5+a[2]*.2;u.uAm.value.set(...a.map(x=>(l*.55+x*.45)*E*2.15));}
 // tlo vraća sunce i nebo prema gore
 const sy=Math.sin(el);u.uGnd.value.set(...[0,1,2].map(c=>s.gnd[c]*(A.sun[c]*E*sy*.62+A.amb[c]*E*3)/Math.PI));
 G.uBn.value.set(...[0,1,2].map(c=>u.uGnd.value.getComponent(c)*.34+(A.amb[0]+A.amb[1]+A.amb[2])/3*E*.075));
 sun.color.setRGB(...A.sun);sun.intensity=E;G.uFP.value.set(s.fog,s.fh,2.1,0);return A}
