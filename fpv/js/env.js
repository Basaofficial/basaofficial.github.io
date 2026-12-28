// Svjetlo, sezone, nebo, magla i završna obrada slike
import * as T from 'three';
export const DEG=Math.PI/180;
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
export function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

export const QUAL={
 niska:  {n:'Niska',  pr:1,   ms:0,bloom:0,shadow:1024,shR:45,grass:0,     grassR:0, l0:16,l1:55, trees:2600,tile:128,refl:0,aniso:2},
 srednja:{n:'Srednja',pr:1.5, ms:2,bloom:1,shadow:2048,shR:60,grass:26000,grassR:32,l0:26,l1:95, trees:4200,tile:192,refl:0,aniso:4},
 visoka: {n:'Visoka', pr:1.75,ms:4,bloom:1,shadow:4096,shR:85,grass:60000,grassR:48,l0:42,l1:150,trees:6000,tile:256,refl:1,aniso:8},
 ultra:  {n:'Ultra',  pr:2,   ms:4,bloom:1,shadow:4096,shR:110,grass:130000,grassR:62,l0:65,l1:230,trees:7500,tile:256,refl:1,aniso:16}};

// boje su linearne; az/el = položaj sunca
export const SEASONS={
 ljeto:{n:'Ljeto',snow:0,aut:0,az:58,el:40,sun:[1,.93,.80],sunI:8.2,zen:[.075,.20,.56],hor:[.46,.63,.86],fog:[.50,.64,.83],fogD:.00030,env:.95,exp:.92,cloud:1,sat:1.04},
 jesen:{n:'Jesen',snow:0,aut:1,az:80,el:17,sun:[1,.70,.40],sunI:8,zen:[.085,.17,.42],hor:[.78,.60,.44],fog:[.70,.57,.46],fogD:.00062,env:.85,exp:1.0,cloud:.9,sat:1.08},
 zima: {n:'Zima', snow:1,aut:0,az:62,el:23,sun:[1,.87,.70],sunI:6,zen:[.10,.21,.48],hor:[.60,.68,.80],fog:[.62,.69,.80],fogD:.00072,env:.80,exp:.80,cloud:.95,sat:1.02}};

export const U={uT:{value:0},uSnow:{value:0},uAut:{value:0},uWind:{value:new T.Vector2(1,0)},uSunV:{value:new T.Vector3(0,1,0)},uSunC:{value:new T.Color()},uShC:{value:new T.Vector3()},uShR:{value:60},uImp:{value:100}};
export const sunDir=U.uSunV.value;

// Vazdušna perspektiva: gustina pada s visinom, a prema suncu je toplija
T.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
T.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogV;\n#endif';
T.ShaderChunk.fog_fragment=`#ifdef USE_FOG
{float fd=length(vFogV),b=.0045,k=b*dot(viewMatrix[1].xyz,vFogV);
float ig=abs(k)<.001?1.:(1.-exp(-k))/k;float od=fogDensity*fd*exp(-b*max(cameraPosition.y,0.))*ig;float ff=1.-exp(-od-pow(od,2.)*.35);vec3 fc=fogColor;
#if defined(STANDARD) && NUM_DIR_LIGHTS>0
float sa=max(dot(vFogV/fd,directionalLights[0].direction),0.);fc+=directionalLights[0].color*(.05*pow(sa,10.)+.012*sa*sa);
#endif
gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(ff,0.,1.));}
#endif`;

// Snijeg na svemu što gleda prema gore + mapa normala sa hrapavošću u plavom kanalu
export function patch(m,o={}){const prev=o.also;m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uSnow:U.uSnow,uT:U.uT});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <fog_vertex>','#include <fog_vertex>\nvWp=(modelMatrix*'+(o.inst?'instanceMatrix*':'')+'vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uSnow;uniform float uT;varying vec3 vWp;')
   .replace('#include <normal_fragment_maps>',`
#ifdef USE_NORMALMAP
 vec3 nt=texture2D(normalMap,vNormalMapUv).xyz;roughnessFactor=nt.z;nt.xy=(nt.xy*2.-1.)*normalScale;normal=normalize(tbn*vec3(nt.xy,sqrt(max(0.05,1.-dot(nt.xy,nt.xy)))));
#endif
 ${o.nosnow?'':`{vec3 wn=inverseTransformDirection(normal,viewMatrix);float sn=uSnow*smoothstep(.5,.78,wn.y+.10*sin(vWp.x*7.+vWp.z*5.)*sin(vWp.z*9.-vWp.x*3.));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90),sn);roughnessFactor=mix(roughnessFactor,.75,sn);metalnessFactor*=1.-sn;normal=normalize(mix(normal,nonPerturbedNormal,sn*.8));}`}`);
  prev&&prev(s)};m.customProgramCacheKey=()=>'p'+(o.nosnow?1:0)+(o.inst?1:0)+(o.key||'');return m}

const SKYF=`uniform vec3 uZen,uHor,uSunC,uSunV,uFogC;uniform float uCloud,uSnow;uniform sampler2D tC;varying vec3 vD;
vec3 sky(vec3 d,float disc){float h=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-h*3.6));c=mix(uFogC,c,smoothstep(-.02,.16,d.y));
 float mu=max(dot(d,uSunV),0.);c+=uSunC*(.012*mu*mu+.045*pow(mu,12.)+.12*pow(mu,90.));
 vec2 uv=vec2(atan(d.z,d.x)/6.2831853-atan(uSunV.z,uSunV.x)/6.2831853,asin(clamp(d.y,0.,1.))/1.5707963);
 vec2 dx=dFdx(uv),dy=dFdy(uv);if(abs(dx.x)>.5)dx.x-=sign(dx.x);if(abs(dy.x)>.5)dy.x-=sign(dy.x);
 vec3 cl=textureGrad(tC,uv,dx,dy).rgb;float a=clamp(cl.b*uCloud,0.,1.);
 c+=disc*uSunC*90.*smoothstep(.99990,.99996,dot(d,uSunV))*pow(1.-a,4.);
 vec3 cc=cl.r*uSunC*.62+cl.g*(uZen*.9+uHor*.42);cc=mix(cc,uFogC*cl.b,exp(-h*9.)*.75);c=c*(1.-a)+cc*uCloud;return c;}`;
export function makeSky(tex){tex.wrapS=T.RepeatWrapping;tex.colorSpace=T.NoColorSpace;
 const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uZen:{value:new T.Color()},uHor:{value:new T.Color()},uFogC:{value:new T.Color()},uSunC:U.uSunC,uSunV:U.uSunV,uCloud:{value:1},uSnow:U.uSnow,tC:{value:tex},uDisc:{value:1}},
  vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;gl_Position.z*=.99999;}',
  fragmentShader:SKYF+'uniform float uDisc;void main(){vec3 d=normalize(vD);vec3 c=sky(d,uDisc);if(d.y<0.)c=mix(uFogC,uDisc>.5?uFogC*.8:mix(uFogC*.42*vec3(.8,1.,.55),uFogC*.9,uSnow),smoothstep(0.,uDisc>.5?.3:.12,-d.y));gl_FragColor=vec4(c,1.);}'});
 const s=new T.Mesh(new T.SphereGeometry(1,48,32),m);s.frustumCulled=false;s.renderOrder=-1;return s}

// ---------- završna obrada: HDR meta, sjaj, ACES, boja, FPV objektiv ----------
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post{
 constructor(R){this.R=R;this.sc=new T.Scene();this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);this.q=new T.Mesh(new T.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc.add(this.q);this.mips=[];
  const mk=(u,f)=>new T.ShaderMaterial({uniforms:u,vertexShader:VS,fragmentShader:f,depthTest:false,depthWrite:false});
  this.dn=mk({t:{value:null},p:{value:new T.Vector2()},f:{value:0}},`varying vec2 v;uniform sampler2D t;uniform vec2 p;uniform float f;
   vec3 s(float x,float y){vec3 c=min(texture2D(t,v+p*vec2(x,y)).rgb,vec3(40.));if(f>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.1,3.2,l);}return c;}
   void main(){vec3 c=s(0.,0.)*.25+(s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))*.1075+(s(2.,0.)+s(-2.,0.)+s(0.,2.)+s(0.,-2.))*.08;gl_FragColor=vec4(c,1.);}`);
  this.up=mk({t:{value:null},p:{value:new T.Vector2()}},`varying vec2 v;uniform sampler2D t;uniform vec2 p;
   #define s(x,y) texture2D(t,v+p*vec2(x,y)).rgb
   void main(){gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.*.8,1.);}`);this.up.blending=T.AdditiveBlending;this.up.transparent=true;
  this.fin=mk({t:{value:null},b:{value:null},uB:{value:0},uE:{value:1},uSat:{value:1},uK:{value:0},uV:{value:.3},uA:{value:1},uT:U.uT},`varying vec2 v;uniform sampler2D t,b;uniform float uB,uE,uSat,uK,uV,uA,uT;
   vec3 aces(vec3 x){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
    x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(o*x,0.,1.);}
   void main(){vec2 c=v*2.-1.;vec2 q=c*vec2(uA,1.);float r2=dot(q,q)/(uA*uA+1.);vec2 u=c*(1.+uK*(r2-1.))*.5+.5;
    vec3 x;if(uK>0.){vec2 d=c*r2*.0011;x=vec3(texture2D(t,u+d).r,texture2D(t,u).g,texture2D(t,u-d).b);}else x=texture2D(t,u).rgb;
    x+=texture2D(b,u).rgb*uB;x*=uE*(1.-uV*r2*r2);x=aces(x*1.55);float l=dot(x,vec3(.2126,.7152,.0722));x=max(mix(vec3(l),x,uSat),0.);
    x=mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));
    x+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(x,1.);}`)}
 size(w,h,q){this.rt&&this.rt.dispose();this.mips.forEach(m=>m.dispose());w=Math.max(2,w|0);h=Math.max(2,h|0);this.rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:q.ms,depthBuffer:true});this.mips=[];this.bloom=q.bloom;
  if(q.bloom)for(let i=1;i<=6&&(h>>i)>4;i++)this.mips.push(new T.WebGLRenderTarget(w>>i,h>>i,{type:T.HalfFloatType,depthBuffer:false}));this.fin.uniforms.uA.value=w/h}
 pass(m,to){this.q.material=m;this.R.setRenderTarget(to);this.R.render(this.sc,this.cam)}
 render(S,cam){const R=this.R;R.setRenderTarget(this.rt);R.render(S,cam);const ac=R.autoClear,F=this.fin.uniforms;R.shadowMap.autoUpdate=false;let src=this.rt;
  if(this.bloom){this.mips.forEach((m,i)=>{this.dn.uniforms.t.value=src.texture;this.dn.uniforms.p.value.set(1/src.width,1/src.height);this.dn.uniforms.f.value=i?0:1;this.pass(this.dn,m);src=m});
   R.autoClear=false;for(let i=this.mips.length-1;i>0;i--){const a=this.mips[i];this.up.uniforms.t.value=a.texture;this.up.uniforms.p.value.set(1/a.width,1/a.height);this.pass(this.up,this.mips[i-1])}R.autoClear=ac}
  F.t.value=this.rt.texture;F.b.value=this.bloom?this.mips[0].texture:this.rt.texture;F.uB.value=this.bloom?.10:0;this.pass(this.fin,null);R.shadowMap.autoUpdate=true}
}
