// Teren: visine iz simulacije erozije, tlo od osam materijala, jezero i trava
import * as T from 'three';
import {U,G,clamp,lerp,smooth,sunDir,inject,add} from './env.js?v=3';
export const L=1800,N=450,SP=L/N,NV=N+1;export const HG=new Float32Array(NV*NV);
const OW=1024,OS=9,O0=-4608,OG=new Float32Array(OW*OW);
const hs=(i,j)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export function vn(x,y){const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);const a=hs(i,j),b=hs(i+1,j),c=hs(i,j+1),d=hs(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
export const fbm=(x,y,o)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*(vn(x,y)*2-1);const t=x*1.62+y*1.18+13;y=-x*1.18+y*1.62+7;x=t;a*=.5}return s};
// visine su spakovane kao razlike od susjeda: prvo svi niži bajtovi, pa viši
const dec=async(u,w,h,q,out)=>{const r=await fetch(u);if(!r.ok)throw new Error(u);const b=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),n=w*h,v=new Int32Array(n);
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){const z=b[i]|b[n+i]<<8,d=(z>>>1)^-(z&1);v[i]=d+(y&&x?v[i-1]+v[i-w]-v[i-w-1]:x?v[i-1]:y?v[i-w]:0);out[i]=v[i]*q-20}};
export const loadTerrain=()=>Promise.all([dec('tex/h_in.bin',NV,NV,.02,HG),dec('tex/h_out.bin',OW,OW,.2,OG)]).then(()=>{hTex.needsUpdate=true;const h=new Uint16Array(NV*NV);for(let i=0;i<h.length;i++)h[i]=T.DataUtils.toHalfFloat(HG[i]);const t=new T.DataTexture(h,NV,NV,T.RedFormat,T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.repeat.set(1,1);t.needsUpdate=true;G.tHf.value=t});
export function ground(x,z){const fx=clamp((x+L/2)/SP,0,N-1e-4),fz=clamp((z+L/2)/SP,0,N-1e-4),i=fx|0,j=fz|0,u=fx-i,v=fz-j;
 const a=HG[j*NV+i],b=HG[j*NV+i+1],c=HG[(j+1)*NV+i],d=HG[(j+1)*NV+i+1];return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)}
const outer=(x,z)=>{const fx=clamp((x-O0)/OS,0,OW-1.001),fz=clamp((z-O0)/OS,0,OW-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=j*OW+i;return(OG[k]*(1-u)+OG[k+1]*u)*(1-v)+(OG[k+OW]*(1-u)+OG[k+OW+1]*u)*v};
export const hgt=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<=L/2?ground(x,z):outer(x,z);
export const slope=(x,z)=>Math.hypot(ground(x+3,z)-ground(x-3,z),ground(x,z+3)-ground(x,z-3))/6;
export const forest=(x,z)=>Math.sin(x*.012+1)*Math.cos(z*.01)+Math.sin((x+z)*.007)*.8+fbm(x*.03+4,z*.03,2)*.7;
// šuma na obroncima: gušća nisko, rijetka uz stijene, čistine od šuma niske frekvencije
export function forO(x,z){const h=outer(x,z);if(h<2)return 0;const s=Math.hypot(outer(x+14,z)-outer(x-14,z),outer(x,z+14)-outer(x,z-14))/28,n=fbm(x*.0019+4,z*.0019,3)+fbm(x*.011,z*.011,2)*.28;return smooth(-.16,.12,n+.13-Math.max(0,h-360)/520)*(1-smooth(.62,1.02,s))}

// putevi: kućna tačka -> selo -> napušteni objekat -> jezero
export const ROADS=[[[4,3],[-28,14],[-70,30],[-112,58],[-150,86],[-190,102],[-232,92],[-280,70],[-350,66]],[[-190,102],[-196,140],[-184,185],[-150,240]],[[-28,14],[-52,-36],[-76,-92],[-92,-128],[-104,-140]],[[4,3],[40,-20],[78,-54],[103,-81]],[[-190,102],[-206,58],[-240,20]]]
 .map(p=>new T.CatmullRomCurve3(p.map(a=>new T.Vector3(a[0],0,a[1]))).getSpacedPoints(90));
export function roadDist(x,z){let m=1e9;for(const r of ROADS)for(const p of r){const d=(p.x-x)**2+(p.z-z)**2;if(d<m)m=d}return Math.sqrt(m)}

// karta podloge: R = blizina puta (1 u sredini, 0 na 7 m), G = šumsko tlo ispod krošnji
const SM=2048,sD=new Uint8Array(SM*SM*2);export const splat=new T.DataTexture(sD,SM,SM,T.RGFormat);splat.generateMipmaps=true;splat.minFilter=T.LinearMipmapLinearFilter;splat.magFilter=T.LinearFilter;splat.anisotropy=8;splat.unpackAlignment=1;
export function paintSplat(trees){const k=SM/L,F=new Float32Array(SM*SM).fill(7);sD.fill(0);
 const near=(x0,z0,x1,z1,f)=>{const a=Math.max(0,Math.floor((x0+L/2)*k)),b=Math.min(SM-1,Math.ceil((x1+L/2)*k)),c=Math.max(0,Math.floor((z0+L/2)*k)),d=Math.min(SM-1,Math.ceil((z1+L/2)*k));for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){const v=f((i+.5)/k-L/2,(j+.5)/k-L/2),q=j*SM+i;if(v<F[q])F[q]=v}};
 for(const r of ROADS)for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;near(Math.min(a.x,b.x)-7.5,Math.min(a.z,b.z)-7.5,Math.max(a.x,b.x)+7.5,Math.max(a.z,b.z)+7.5,(x,z)=>{const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/l2,0,1);return Math.hypot(x-a.x-dx*t,z-a.z-dz*t)})}
 // dvorišta: ravan šljunak bez kolotečina
 for(const[x,z,w,d]of[[-110,-165,17,13],[-190,102,10,6],[0,0,2.6,2.6]])near(x-w-7,z-d-7,x+w+7,z+d+7,(X,Z)=>{const e=Math.hypot(Math.max(0,Math.abs(X-x)-w),Math.max(0,Math.abs(Z-z)-d));return 1.35+e*.8});
 for(let i=0;i<F.length;i++)sD[i*2]=(1-F[i]/7)*255;
 for(const t of trees){const r=t.h*.52,cx=(t.x+L/2)*k,cz=(t.z+L/2)*k,R=r*k;for(let j=Math.max(0,Math.ceil(cz-R));j<=Math.min(SM-1,cz+R);j++)for(let i=Math.max(0,Math.ceil(cx-R));i<=Math.min(SM-1,cx+R);i++){const d=1-Math.hypot(i-cx,j-cz)/R;if(d>0){const q=(j*SM+i)*2+1;sD[q]=Math.min(255,sD[q]+d*105)}}}
 splat.needsUpdate=true}

export const hTex=new T.DataTexture(HG,NV,NV,T.RedFormat,T.FloatType);
export const HGLSL=`uniform highp sampler2D tH;float hT(ivec2 i){return texelFetch(tH,clamp(i,ivec2(0),ivec2(${N})),0).r;}
float gH(vec2 p){vec2 f=clamp((p+${L/2}.)/${SP.toFixed(4)},vec2(0.),vec2(${N}.-.001));ivec2 i=ivec2(floor(f));f=fract(f);float a=hT(i),b=hT(i+ivec2(1,0)),c=hT(i+ivec2(0,1)),d=hT(i+ivec2(1,1));return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}`;
// boja livade i polja: ista funkcija za tlo i vlati trave (tNz, uSnow i uAut dolaze iz zajedničke biblioteke)
export const MEADOW=`
float fieldId(vec2 P){vec2 q=P-vec2(-190.,90.);float d=length(q);if(d<92.||d>300.)return 0.;vec2 r=vec2(dot(P,vec2(.8,.6)),dot(P,vec2(-.6,.8)));vec2 c=floor(r/vec2(38.,74.));vec2 e=abs(fract(r/vec2(38.,74.))-.5)*vec2(38.,74.);if(e.x>17.6||e.y>35.5)return 0.;float h=fract(c.x*.7548+c.y*.5698+c.x*c.y*.2137);return h<.32?0.:h<.60?1.:h<.80?2.:3.;}
vec3 meadow(vec2 P,out float dry){vec3 a=textureLod(tNz,P*.0017,0.).rgb,b=textureLod(tNz,P*.013,0.).rgb;dry=clamp((a.g-.5)*2.6+(b.r-.5)*1.5+.40,0.,1.);
 vec3 c=mix(vec3(.040,.076,.014),vec3(.128,.146,.046),dry);c=mix(c,vec3(.055,.090,.030),smoothstep(.52,.66,b.b)*.5);c=mix(c,mix(vec3(.105,.100,.026),vec3(.235,.170,.062),dry),uAut*.75);c*=.84+.32*b.g;return c;}`;

// osam materijala tla u jednoj teksturi sa slojevima (GPU ih prebaci iz trake)
export function groundTex(R,a,n,sz){const K=8,gl=R.getContext(),out=[];const sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),m=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{t:{value:null},i:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 v;uniform sampler2D t;uniform float i;void main(){gl_FragColor=vec4(textureLod(t,vec2(v.x,(i+v.y)/${K}.),0.).rgb,1.);}`}),p=new T.Mesh(new T.PlaneGeometry(2,2),m);p.frustumCulled=false;sc.add(p);
 for(const[src,srgb]of[[a,1],[n,0]]){const rt=new T.WebGLArrayRenderTarget(sz,sz,K,{depthBuffer:false}),t=rt.texture;t.format=T.RGBAFormat;t.type=T.UnsignedByteType;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=src.anisotropy;t.generateMipmaps=false;
  m.uniforms.t.value=src;for(let k=0;k<K;k++){m.uniforms.i.value=k;R.setRenderTarget(rt,k);R.render(sc,cam)}R.setRenderTarget(null);
  const w=R.properties.get(t).__webglTexture;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,w);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.bindTexture(gl.TEXTURE_2D_ARRAY,null);R.resetState();src.dispose();out.push(t)}
 return out}

const FO=512,fD=new Uint8Array(FO*FO);
export function makeTerrain(S,tex,q){
 for(let j=0,k=0;j<FO;j++)for(let i=0;i<FO;i++,k++)fD[k]=forO(O0+(i+.5)*18,O0+(j+.5)*18)*255;const tFo=new T.DataTexture(fD,FO,FO,T.RedFormat);tFo.minFilter=T.LinearMipmapLinearFilter;tFo.magFilter=T.LinearFilter;tFo.generateMipmaps=true;tFo.needsUpdate=true;
 const uni={tGA:{value:tex.ga},tGN:{value:tex.gn},tSp:{value:splat},tMt:{value:tex.mtn},tFo:{value:tFo}};
 const mk=out=>{const m=new T.MeshStandardMaterial({roughness:1});m.defines={...m.defines,DET:q.det,GAO:'gca'};if(out)m.defines.OUTER=1;m.customProgramCacheKey=()=>'ter'+out;
 m.onBeforeCompile=s=>{inject(s);Object.assign(s.uniforms,uni);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW,vN2;').replace('#include <beginnormal_vertex>',out?'vec3 objectNormal=vec3(0.,1.,0.);':'vec3 objectNormal=normal;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vN2=objectNormal;');
  add(s,`varying vec3 vW,vN2;uniform highp sampler2DArray tGA,tGN;uniform sampler2D tSp,tMt,tFo;float gca=1.;${MEADOW}
const vec3 GM0=vec3(.247,.320,.100),GM1=vec3(.345,.322,.121),GM2=vec3(.075,.047,.035);
// jedan materijal: c = boja, n = nagib i visina; ponavljanje razbija miješanje dva pomaknuta uzorka
void smp(float i,vec2 p,vec2 dx,vec2 dy,float s,out vec3 c,out vec3 n){vec2 u=p*s;dx*=s;dy*=s;
#if DET==2
 float k=textureLod(tNz,u*.031+.13*i,0.).r*13.,a=floor(k);vec2 o=sin(vec2(3.1,7.7)*a+i)*3.,o2=sin(vec2(3.1,7.7)*(a+1.)+i)*3.;
 vec3 c1=textureGrad(tGA,vec3(u+o,i),dx,dy).rgb,c2=textureGrad(tGA,vec3(u+o2,i),dx,dy).rgb;float f=smoothstep(.28,.72,k-a-.5*dot(c1-c2,vec3(1.)));
 c=mix(c1,c2,f);n=mix(textureGrad(tGN,vec3(u+o,i),dx,dy).rgb,textureGrad(tGN,vec3(u+o2,i),dx,dy).rgb,f);
#else
 c=textureGrad(tGA,vec3(u,i),dx,dy).rgb;n=textureGrad(tGN,vec3(u,i),dx,dy).rgb;
#endif
 n.xy=n.xy*2.-1.;}
void smo(float i,vec2 u,vec2 dx,vec2 dy,out vec3 c,out vec3 n){c=textureGrad(tGA,vec3(u,i),dx,dy).rgb;n=textureGrad(tGN,vec3(u,i),dx,dy).rgb;n.xy=n.xy*2.-1.;}
// prelaz po visini zrna: šljunak viri iz zemlje, kamen iz snijega
float hmix(float w,float h1,float h0){return smoothstep(.22,.78,w+(h1-h0)*1.5*w*(1.-w)*2.);}`);
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
 vec2 P=vW.xz,dx=dFdx(P),dy=dFdy(P);vec3 wx=dFdx(vW),wy=dFdy(vW);float D=length(vViewPosition),nr=1.-smoothstep(18.,120.,D),mdd=1.-smoothstep(110.,520.,D);
 vec2 mu=(P+${-O0}.)/9216.;vec3 mt=texture2D(tMt,mu).rgb;vec3 mn=vec3(mt.x*2.-1.,0.,mt.y*2.-1.);mn.y=sqrt(max(.02,1.-dot(mn.xz,mn.xz)));
#ifdef OUTER
 vec3 gn=mn,k1=texture2D(tNz,P*.062).rgb,k2=texture2D(tNz,P*.021+.4).rgb;float fo=texture2D(tFo,mu).r;gca=.35+.65*smoothstep(.25,.95,mt.z);
#else
 float ed=smoothstep(780.,896.,max(abs(P.x),abs(P.y)));vec3 gn=normalize(mix(normalize(vN2),mn,ed));vec4 sp=texture2D(tSp,P/${L}.+.5);float fo=mix(sp.g,texture2D(tFo,mu).r,ed);gca=mix(1.,.35+.65*smoothstep(.25,.95,mt.z),ed);
#endif
 float st=1.-gn.y,alt=vW.y;vec3 nA=texture2D(tNz,P*.0031).rgb,nB=mix(texture2D(tNz,P.yx*vec2(.0083,-.0071)+.3).rgb,texture2D(tNz,P*.047).rgb,mdd),nC=mix(vec3(.5),texture2D(tNz,P*.31).rgb,nr);
 vec3 c,n,c2,n3,col,pn;float h0,rg=.88,dry,gs=1.,wet=0.;vec3 md=meadow(P,dry);
 float hi=smoothstep(380.,760.,alt+(nA.g-.5)*160.);md=mix(md,mix(vec3(.105,.098,.042),vec3(.17,.125,.05),uAut),hi*.75);
 // livada
 {smp(0.,P,dx,dy,.5,c,n);smp(1.,P,dx,dy,.29,c2,n3);float mm=smoothstep(.40,.62,nB.b+(n3.z-n.z)*.30+hi*.2);vec3 gt=mix(c/GM0,c2/GM1,mm*.75);
  if(D>40.){vec3 q0,q1;smo(1.,P*.037,dx*.037,dy*.037,q0,q1);gt*=mix(vec3(1.),q0/GM1,.55*smoothstep(40.,140.,D)*mdd);}
  col=md*gt;pn=vec3(n.x,0.,-n.y)*.75*(1.-mm)+vec3(n3.x,0.,-n3.y)*.9*mm;h0=mix(n.z*.8,n3.z,mm);col*=mix(1.,.45+.75*h0,.8*nr);}
#ifndef OUTER
 // polja
 float fi=fieldId(P);if(fi>.5&&st<.2){float rw=dot(P,vec2(.8,.6)),fq=fi>2.5?11.5:9.,fa=1.-smoothstep(.25,.9,(abs(dot(dx,vec2(.8,.6)))+abs(dot(dy,vec2(.8,.6))))*fq);float ln=mix(.5,.5+.5*sin(rw*fq+(nC.g-.5)*1.4),fa);vec3 fc=fi<1.5?vec3(.245,.168,.062):fi<2.5?vec3(.066,.100,.024):vec3(.090,.056,.036);
  if(fi>2.5){smp(2.,P,dx,dy,.42,c,n);col=mix(fc,c*1.35,.75)*(.55+.75*ln);pn=vec3(n.x,0.,-n.y)*1.2+vec3(.8,0.,.6)*(-cos(rw*fq+(nC.g-.5)*1.4))*.50*fa*(.5+nC.r);h0=ln*.7+n.z*.3;gs=0.;}else{fc=mix(fc,vec3(.13,.085,.05),uAut*.75);col=fc*(.70+.55*ln)*mix(vec3(1.),c/GM0,.7);gs=.5;}col*=.8+.4*nB.g;}
#endif
 // šumsko tlo
 float ff=smoothstep(.10,.50,fo*(.72+.56*nB.g));if(ff>.01){smp(5.,P,dx,dy,.42,c,n);float ll=dot(c,vec3(.4,.5,.1));vec3 fl=mix(mix(c,ll*vec3(1.10,.80,.50),.72)*.62*(1.-.45*smoothstep(.10,.34,ll)),c*vec3(1.25,.95,.72),uAut);
  float ms=smoothstep(.50,.66,nB.r+(n3.z-.5)*.2)*(1.-uAut*.5);fl=mix(fl,vec3(.042,.060,.014)*c2/GM1,ms);float w=hmix(ff,mix(n.z,n3.z,ms),h0);
#ifdef OUTER
  // krošnje viđene izdaleka
  {float cn=k1.g*.6+k2.r*.4;vec3 cr=mix(vec3(.010,.021,.0095),vec3(.024,.040,.014),smoothstep(.35,.65,cn));cr=mix(cr,mix(vec3(.10,.040,.010),vec3(.13,.082,.016),k2.g),uAut*smoothstep(.50,.56,k2.b));cr=mix(cr,vec3(.20,.225,.25)*(.5+cn),uSnow*.8);fl=mix(fl,cr*(.55+.9*smoothstep(.3,.7,cn)),smoothstep(250.,600.,D));gn=normalize(gn+vec3(k1.r-.5,0.,k1.b-.5)*1.5*smoothstep(250.,600.,D)*ff);}
#endif
  col=mix(col,fl,w);pn=mix(pn,vec3(n.x,0.,-n.y)*1.1,w);h0=mix(h0,n.z,w);gs*=1.-w*.8;}
#ifndef OUTER
 // put: kolotečine od nabijene zemlje, šljunak i trava u sredini
 float rd=(1.-sp.r)*7.,rw0=1.-smoothstep(1.7,2.7,rd+(nC.g-.5)*1.3+(nB.g-.5)*1.5);if(rw0>.01){float rut=1.-smoothstep(.10,.42,abs(rd-.80+(nB.r-.5)*.3)),mid=(1.-smoothstep(.22,.52,rd+(nC.r-.5)*.7))*smoothstep(.38,.56,nB.g+.06);
  smp(4.,P,dx,dy,.52,c,n);smp(2.,P,dx,dy,.36,c2,n3);float e=clamp(rut*.75+smoothstep(.52,.70,nB.b)*.5,0.,1.);e=hmix(e,n3.z*.7,n.z);vec3 rc=mix(c*vec3(.98,.95,.90),mix(c,c2*2.6,.62)*vec3(1.02,.94,.84),e);
  float w=hmix(rw0*(1.-mid*.85),mix(n.z,n3.z*.6,e)+.12,h0);wet=(.25+.55*uAut)*rut*w;float pu=rut*w*smoothstep(.60-.06*uAut,.66-.06*uAut,nA.b*.5+nB.r*.5)*(1.-smoothstep(.002,.012,st))*step(.5,uAut);
  col=mix(col,rc,w);pn=mix(pn,mix(vec3(n.x,0.,-n.y)*1.15,vec3(n3.x,0.,-n3.y)*.8,e),w);h0=mix(h0,mix(n.z,n3.z*.5,e),w);gs*=1.-w;rg=mix(rg,.86,w);col=mix(col,col*vec3(.30,.27,.24),pu);rg=mix(rg,.045,pu);pn*=1.-pu;wet*=1.-pu;}
 // obala: mokar šljunak uz vodu
 float sh=1.-smoothstep(.9,3.4,alt+(nB.g-.5)*2.6);if(sh>.01){smp(4.,P,dx,dy,.36,c,n);smp(7.,P,dx,dy,.17,c2,n3);float e=smoothstep(.42,.62,nB.b+(n3.z-n.z)*.3);c=mix(c,c2,e);n=mix(n,n3,e);float w=hmix(sh,n.z+.1,h0);col=mix(col,c*vec3(.95,.93,.88),w);pn=mix(pn,vec3(n.x,0.,-n.y)*1.2,w);h0=mix(h0,n.z,w);gs*=1.-w;}
 wet=max(wet,smoothstep(.75,.12,alt+(nC.g-.5)*.25)*step(-.6,alt));
#endif
 // stijena, sipar i trag slojeva
 float rk=smoothstep(.19,.34,st+(nB.r-.5)*.30+(nA.r-.5)*.16+clamp((alt-480.)/2600.,-.05,.12)),sc=smoothstep(.07,.17,st+(nB.b-.5)*.16+clamp((alt-520.)/1700.,-.12,.16))*(1.-rk)*smoothstep(240.,520.,alt+(nA.b-.5)*200.);
 if(sc>.01){smp(7.,P,dx,dy,.11,c,n);float w=hmix(sc,n.z,h0);col=mix(col,c*mix(vec3(1.),vec3(1.06,1.,.92),nA.g),w);pn=mix(pn,vec3(n.x,0.,-n.y),w);h0=mix(h0,n.z,w);gs*=1.-w;}
 if(rk>.01){vec3 a=abs(gn);bool xm=a.x>a.z;vec2 u=xm?vec2(vW.z,-alt):vec2(P.x,-alt),ux=xm?vec2(wx.z,-wx.y):vec2(wx.x,-wx.y),uy=xm?vec2(wy.z,-wy.y):vec2(wy.x,-wy.y);u.y+=(nB.g-.5)*2.;
  float yw=smoothstep(.62,.80,a.y);if(yw>.5){u=P;ux=dx;uy=dy;}
  smo(3.,u*.115,ux*.115,uy*.115,c,n);smo(3.,u*.0147+.3,ux*.0147,uy*.0147,c2,n3);vec3 f0,f1;smo(3.,u*.0031+.7,ux*.0031,uy*.0031,f0,f1);
  float ld=smoothstep(.0,1.,mdd);vec3 rc=mix(mix(f0,c2,.35+.35*ld),c2*c*3.4,.25+.45*nr+.2*ld);float sb=sin(alt*.047+nA.r*11.+nB.g*3.4)*.5+.5;rc*=mix(vec3(.70,.71,.74),vec3(1.05,.97,.86),smoothstep(.2,.8,sb*.30+nA.b*.35+nA.g*.35));rc*=mix(.58,1.06,smoothstep(.40,.92,mt.z));
  {float vg=smoothstep(.44,.64,nB.g*.45+nA.g*.35+n3.z*.20+(.42-st)*.30)*(1.-smoothstep(430.,800.,alt));rc=mix(rc,md*vec3(.62,.62,.55),vg*.80);}rc*=.50+.62*mix(n3.z,n.z,.5*nr);
  vec2 q=n.xy*.9*nr+n3.xy*(.55+.55*ld)+f1.xy*.55*smoothstep(150.,700.,D);vec3 rp=yw>.5?vec3(q.x,0.,-q.y):xm?vec3(0.,q.y,q.x):vec3(q.x,q.y,0.);float w=smoothstep(.2,.8,rk+(n3.z-.5)*.5*rk*(1.-rk)*4.);col=mix(col,rc,w);pn=mix(pn,rp,w);h0=mix(h0,.35+.5*n3.z,w);gs*=1.-w;rg=mix(rg,.84,w);}
 // vlaga potamni i zagladi
 wet*=1.-uSnow;col*=1.-.48*wet;rg=mix(rg,.42,wet*.8);
 // snijeg: debljina po nagibu, zrna podloge vire gdje je tanak
 {float bn=st-pn.y*.10*rk;float cv=smoothstep(690.,900.,alt+(nA.g-.5)*330.+(nB.g-.5)*70.-dot(gn.xz,uSunA)*170.)*(1.-uSnow);float dp=max(cv*smoothstep(.40,.20,bn+(nB.r-.5)*.24),uSnow*smoothstep(.50,.24,bn+(nB.r-.5)*.26)*smoothstep(-.15,.5,alt));
#ifndef OUTER
  dp*=1.-uSnow*rw0*(.42*(1.-smoothstep(.10,.55,abs(rd-.80)))+.18*smoothstep(.40,.6,nB.g));if(fi>2.5)dp*=.80;
#endif
  dp*=1.-uSnow*ff*.34*smoothstep(.42,.60,nC.g*.5+nB.b*.5);
  if(dp>.01){smp(6.,P,dx,dy,.19,c,n);smo(6.,P*.031+.2,dx*.031,dy*.031,c2,n3);float w=smoothstep(.30,.70,dp*1.35-h0*.62*(1.-dp)+(n.z-.5)*.2);vec3 sn=c*mix(vec3(1.),c2/vec3(.797,.832,.890),.6)*vec3(.985,.99,1.)*.96;col=mix(col,sn,w);pn=mix(pn,vec3(n.x,0.,-n.y)*.42*nr+vec3(n3.x,0.,-n3.y)*.40*mdd,w);h0=mix(h0,.8,w);rg=mix(rg,.62,w);gs*=1.-w;wet*=1.-w;}}
#ifndef OUTER
 if(alt<0.)col=mix(col,vec3(.03,.055,.045),clamp(-alt/6.,0.,1.));
#endif
 gca*=mix(1.,.30+.70*smoothstep(.0,.60,h0),.65*nr);diffuseColor=vec4(col,1.);`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=rg;')
  .replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(gn,0.)).xyz);vec3 nonPerturbedNormal=normal;')
  .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(normalize(gn+pn),0.)).xyz);')
  // trava propušta svjetlo kad je sunce ispred kamere
  .replace('#include <opaque_fragment>',`{float bk=max(dot(normalize(vViewPosition),-directLight.direction),0.);outgoingLight+=diffuseColor.rgb*vec3(1.05,1.12,.55)*directLight.color*gs*(.05+.20*bk*bk*bk)*(1.-uSnow);}
#include <opaque_fragment>`)};return m};
 const mi=mk(0),mo=mk(1),geos=[];
 {const pos=new Float32Array((NV*NV+4*NV)*3),nr=new Float32Array(pos.length),v=new T.Vector3(),h=(i,j)=>HG[clamp(j,0,N)*NV+clamp(i,0,N)];
  for(let j=0;j<NV;j++)for(let i=0;i<NV;i++){const k=j*NV+i;pos[k*3]=-L/2+i*SP;pos[k*3+1]=HG[k];pos[k*3+2]=-L/2+j*SP;v.set(h(i-1,j)-h(i+1,j),2*SP,h(i,j-1)-h(i,j+1)).normalize();v.toArray(nr,k*3)}
  // spušten rub da se ne vidi spoj sa planinama
  const E=[(i)=>i,(i)=>N*NV+i,(i)=>i*NV,(i)=>i*NV+N];E.forEach((f,e)=>{for(let i=0;i<NV;i++){const k=f(i),o=NV*NV+e*NV+i;pos.set([pos[k*3],pos[k*3+1]-9,pos[k*3+2]],o*3);nr.set(nr.subarray(k*3,k*3+3),o*3)}});
  const PA=new T.BufferAttribute(pos,3),NA=new T.BufferAttribute(nr,3),B=50;
  for(let bj=0;bj<N;bj+=B)for(let bi=0;bi<N;bi+=B){const ix=[];let mn=1e9,mx=-1e9;for(let j=bj;j<bj+B;j++)for(let i=bi;i<bi+B;i++){const a=j*NV+i,b=a+1,c=a+NV,d=c+1;ix.push(a,c,b,b,c,d);mn=Math.min(mn,HG[a]);mx=Math.max(mx,HG[d])}
   const sk=(e,s)=>{for(let i=s;i<s+B;i++){const a=E[e](i),b=E[e](i+1),c=NV*NV+e*NV+i,d=c+1;ix.push(a,b,c,b,d,c,a,c,b,b,c,d)}};bj||sk(0,bi);bj+B===N&&sk(1,bi);bi||sk(2,bj);bi+B===N&&sk(3,bj);
   const g=new T.BufferGeometry();g.setAttribute('position',PA);g.setAttribute('normal',NA);g.setIndex(new T.BufferAttribute(new Uint32Array(ix),1));const w=B*SP;g.boundingSphere=new T.Sphere(new T.Vector3(-L/2+(bi+B/2)*SP,(mn+mx)/2,-L/2+(bj+B/2)*SP),Math.hypot(w*.72,(mx-mn)/2+20));
   const me=new T.Mesh(g,mi);me.matrixAutoUpdate=false;S.add(me);geos.push(g)}}
 {// planine: gusta mreža uz dolinu, rjeđa prema horizontu; rubovi spušteni da nema pukotina
  const C=50,A=412,Z=612,M0=12,M1=1012,sup=250,far=q.det?[1,2,5]:[2,5,10];
  for(let sj=M0;sj<M1;sj+=sup)for(let si=M0;si<M1;si+=sup){const ps=[],ix=[];
   for(let cj=sj;cj<sj+sup;cj+=C)for(let ci=si;ci<si+sup;ci+=C){if(ci>=A&&ci<Z&&cj>=A&&cj<Z)continue;const d=Math.max(ci<A?A-ci-C:ci>=Z?ci-Z:0,cj<A?A-cj-C:cj>=Z?cj-Z:0)/C,s=far[d<1?0:d<3?1:2],n=C/s,o=ps.length/3,w=n+1;
     for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const x=ci+i*s,z=cj+j*s;ps.push(O0+x*OS,OG[z*OW+x],O0+z*OS)}
     for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=o+j*w+i,b=a+1,c=a+w,e=c+1;ix.push(a,c,b,b,c,e)}
     const dr=6+s*7;for(const f of[(i)=>i,(i)=>n*w+i,(i)=>i*w,(i)=>i*w+n]){const o2=ps.length/3;for(let i=0;i<=n;i++){const k=(o+f(i))*3;ps.push(ps[k],ps[k+1]-dr,ps[k+2])}for(let i=0;i<n;i++){const a=o+f(i),b=o+f(i+1),c=o2+i,e=c+1;ix.push(a,b,c,b,e,c,a,c,b,b,c,e)}}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setIndex(ps.length/3>65535?new T.Uint32BufferAttribute(ix,1):new T.Uint16BufferAttribute(ix,1));g.computeBoundingSphere();const me=new T.Mesh(g,mo);me.matrixAutoUpdate=false;me.renderOrder=.5;S.add(me);geos.push(g)}}
 return{geos,mi,mo}}

export function makeWater(S,tex,q){
 const m=new T.MeshStandardMaterial({color:0x000000,roughness:.06,metalness:0,transparent:true});m.defines={...m.defines,DET:q.det};m.customProgramCacheKey=()=>'voda';
 const uR={tRef:{value:null},uRefM:{value:new T.Matrix4()},uRefOn:{value:0}};
 m.onBeforeCompile=s=>{inject(s);Object.assign(s.uniforms,{tH:{value:hTex},tW:{value:tex.water_n},tI:{value:tex.ice},tGN:{value:tex.gn},uWind:U.uWind},uR);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec4 vRf;uniform mat4 uRefM;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vRf=uRefM*vec4(position,1.);');
  add(s,`varying vec3 vW;varying vec4 vRf;uniform sampler2D tW,tI,tRef;uniform highp sampler2DArray tGN;uniform float uRefOn;uniform vec2 uWind;${HGLSL}
vec2 wn2(vec2 u){return texture2D(tW,u).xy*2.-1.;}`);
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`vec2 P=vW.xz;float dp=-gH(P),D=length(vViewPosition);vec3 vd=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);float gz=max(vd.y,.02);
 float f1=1.-smoothstep(25.,220.,D),f2=1.-smoothstep(120.,900.,D),wd=.35+.13*length(uWind);vec3 nz=texture2D(tNz,P*.012).rgb;float cat=smoothstep(.36,.62,texture2D(tNz,P*.0065+uWind*uT*.0022).g);
 vec2 w=(wn2(P*.31+vec2(uT*.045,uT*.028))+wn2(P.yx*vec2(.23,-.23)+vec2(-uT*.034,uT*.041)))*.16*f1+(wn2(P*.083+vec2(uT*.021,uT*.013))+wn2(P.yx*.057+vec2(-uT*.016,uT*.019)))*.15*f2+wn2(P*.013+vec2(uT*.004,-uT*.006))*.10;w*=wd*mix(.30,1.,cat);
 float sho=smoothstep(.55,.0,dp),fo=sho*smoothstep(.46,.62,texture2D(tNz,P*.33+vec2(uT*.012,-uT*.009)).g+sin(dp*16.-uT*1.3)*.12);
 vec3 col=mix(vec3(.030,.080,.062),vec3(.0045,.020,.024),smoothstep(0.,4.5,dp));col=mix(col,vec3(.42,.46,.46),fo*.55);float al=1.-exp(-max(dp,0.)*1.15/max(gz,.25));al=max(al,fo*.55);
 float ice=uSnow,si=0.,irg=.12;if(ice>.5){vec2 of=-vd.xz/max(vd.y,.22);vec3 c1=texture2D(tI,P*.035).rgb,c2=texture2D(tI,P*.021+of*.010+.4).rgb,c3=texture2D(tI,P*.055+of*.022+.7).rgb;float cr=smoothstep(.30,.62,dot(c1,vec3(.33)))*.55+smoothstep(.34,.7,dot(c2,vec3(.33)))*.30+smoothstep(.36,.7,dot(c3,vec3(.33)))*.22;
  vec3 ic=mix(vec3(.013,.030,.040),vec3(.30,.375,.41),cr);si=smoothstep(.43,.57,nz.g*.62+texture2D(tNz,P*.05).r*.30+texture2D(tNz,P*.23).g*.12+smoothstep(2.2,.3,dp)*.30);vec3 sn=texture(tGN,vec3(P*.19,6.)).rgb;col=mix(ic,vec3(.80,.835,.885),si);al=1.;w=mix(vec2(cr-.4)*.02+wn2(P*.09)*.012,(sn.xy*2.-1.)*vec2(1.,-1.)*.32,si);irg=mix(.10+.22*nz.b,.66,si);}
 diffuseColor=vec4(col,al);float wrg=mix(mix(.055,.22,smoothstep(60.,900.,D))+fo*.5,irg,ice);`).replace('#include <roughnessmap_fragment>','float roughnessFactor=wrg;')
  .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(normalize(vec3(w.x,1.,w.y)),0.)).xyz);')
  .replace('#include <opaque_fragment>',`
 // voda raspršuje svjetlo iz dubine, pa sjena na njoj nije oštra kao na tlu
 if(ice<.5){reflectedLight.directDiffuse=material.diffuseColor*RECIPROCAL_PI*directionalLights[0].color*max(dot(nonPerturbedNormal,directionalLights[0].direction),0.)*mix(1.,gSun,.30+.6*fo);outgoingLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+reflectedLight.directSpecular+reflectedLight.indirectSpecular;}
 {float fz=.02+.98*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.);fz*=mix(1.,.75*(1.-si),ice);if(uRefOn>.5){vec2 ru=vRf.xy/vRf.w+w*vec2(.55,.75)*(1.-ice*.6);
#if DET==2
  if(ice>.5)ru+=(vec2(gPh,fract(gPh*7.13+.31))-.5)*.022*(1.+nz.b);
#endif
  vec4 rf=texture2D(tRef,ru);outgoingLight=mix(outgoingLight,reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+rf.rgb*fz+reflectedLight.directSpecular,rf.a);}diffuseColor.a=max(diffuseColor.a,fz);}
#include <opaque_fragment>`)};
 const w=new T.Mesh(new T.PlaneGeometry(420,360).rotateX(-Math.PI/2).translate(190,0,-140),m);w.renderOrder=2;S.add(w);w.userData.ref=uR;return w}

// planarni odraz jezera (samo Visoka/Ultra i kad je jezero u kadru)
export class Mirror{constructor(R,w,h){this.R=R;this.rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:0});this.cam=new T.PerspectiveCamera()}
 render(S,cam,water,hide){const c=this.cam,u=water.userData.ref;u.uRefOn.value=0;const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  if(cam.position.y<.02||!f.intersectsObject(water)||Math.hypot(cam.position.x-190,cam.position.z+140)>620)return;
  const p=new T.Vector3().setFromMatrixPosition(cam.matrixWorld),dir=new T.Vector3(0,0,-1).transformDirection(cam.matrixWorld),up=new T.Vector3(0,1,0).transformDirection(cam.matrixWorld);p.y*=-1;dir.y*=-1;up.y*=-1;
  c.position.copy(p);c.up.copy(up);c.lookAt(p.clone().add(dir));c.projectionMatrix.copy(cam.projectionMatrix);c.near=cam.near;c.far=cam.far;c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();
  u.uRefM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  const pl=new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0,1,0),new T.Vector3(0,.05,0)).applyMatrix4(c.matrixWorldInverse),cp=new T.Vector4(pl.normal.x,pl.normal.y,pl.normal.z,pl.constant),e=c.projectionMatrix.elements,q=new T.Vector4((Math.sign(cp.x)+e[8])/e[0],(Math.sign(cp.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
  cp.multiplyScalar(2/cp.dot(q));e[2]=cp.x;e[6]=cp.y;e[10]=cp.z+1;e[14]=cp.w;c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const vis=hide.map(o=>o.visible);hide.forEach(o=>o.visible=false);this.R.setRenderTarget(this.rt);this.R.render(S,c);hide.forEach((o,i)=>o.visible=vis[i]);u.tRef.value=this.rt.texture;u.uRefOn.value=1}}

// Trava: pločice od 8 m izvan kadra se ne crtaju; tri nivoa dijele isti raspored busenova, pa prelaz ne skače
export function makeGrass(S,tex,q){if(!q.gd)return null;const TS=8,RG=q.gR,MAXT=150,shared={tH:{value:hTex},tSp:{value:splat},uWind:U.uWind,uGr:{value:new T.Vector4(RG,1,0,0)},uWs:{value:new T.Vector4(0,0,0,1)}};
 const L0=[{r:0,R:RG*.20,per:Math.round(1900*q.gd),b:7,s:2,w:1},{r:RG*.20,R:RG*.48,per:Math.round(1050*q.gd),b:6,s:1,w:1.35},{r:RG*.48,R:RG,per:Math.round(560*q.gd),b:4,s:0,w:2.1}],grp=new T.Group(),fr=new T.Frustum(),pm=new T.Matrix4(),bx=new T.Box3();
 L0.forEach((l,k)=>{const g=new T.InstancedBufferGeometry(),v=[],n=[],ix=[],r=(()=>{let s=5;return()=>(s=(s*16807)%2147483647)/2147483647})();
  for(let b=0;b<l.b;b++){const a=r()*6.283,rr=Math.sqrt(r())*.17,x=Math.cos(a)*rr,z=Math.sin(a)*rr,ya=r()*6.283,w=.0055+r()*.0045,h=.55+r()*.55,le=.18+r()*.42,dx=Math.cos(ya),dz=Math.sin(ya),o=v.length/3,row=l.s===2?[[0,1],[.42,.86],[.76,.55],[1,0]]:l.s===1?[[0,1],[.55,.8],[1,0]]:[[0,1],[1,0]];
   for(const[t,ww]of row)for(const s of ww?[-1,1]:[0]){v.push(x-dz*le*t*t*.5,h*t,z+dx*le*t*t*.5);n.push(dx*s*w*ww,b/l.b,dz*s*w*ww)}
   const m=row.length-1;for(let j=0;j<m-1;j++)ix.push(o+j*2,o+j*2+1,o+j*2+2,o+j*2+2,o+j*2+1,o+j*2+3);ix.push(o+m*2-2,o+m*2-1,o+m*2)}
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);g.instanceCount=0;
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.62});m.defines={...m.defines,SHLEAF:1,GAO:'mix(.30,1.,vGt)',PER:l.per};const nx=(L0[k+1]||l).per,RR=l.R;m.customProgramCacheKey=()=>'trava'+k;l.ti={value:Array.from({length:MAXT},()=>new T.Vector2())};
  m.onBeforeCompile=s=>{inject(s);Object.assign(s.uniforms,shared,{uTi:l.ti});
   s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
varying vec3 vGc,vGn;varying float vGt;varying vec4 vFl;uniform sampler2D tSp,tNz;uniform float uT,uSnow,uAut;uniform vec4 uGr,uWs;uniform vec2 uWind,uTi[${MAXT}];${HGLSL}${MEADOW}`)
   .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
   .replace('#include <begin_vertex>',`int id=gl_InstanceID%PER;vec2 ti=uTi[gl_InstanceID/PER];float fi0=float(id),hs=fract(sin(dot(ti,vec2(12.9898,78.233)))*43758.5453);
 vec2 p=ti+fract(vec2(.7548776662,.5698402910)*fi0+hs)*${TS}.;vec4 aO=fract(sin(vec4(1.,2.,3.,4.)*fi0*12.9898+hs*78.2)*43758.5453);float h=gH(p),e1=gH(p+vec2(1.5,0.))-h,e2=gH(p+vec2(0.,1.5))-h;
 vec2 sp=textureLod(tSp,p/${L}.+.5,0.).rg;float dry;vec3 c=meadow(p,dry);float fi=fieldId(p);vec3 b2=textureLod(tNz,p*.05,0.).rgb;float dist=length(vec3(p.x,h,p.y)-cameraPosition),rk=fi0/float(PER);
 float ht=mix(.13,.40,smoothstep(.38,.66,b2.g+(b2.r-.5)*.5))*(.65+.7*aO.z);float wd=1.;
 if(fi>.5&&fi<1.5){ht=.70+.14*aO.z;c=vec3(.300,.205,.070);wd=.8;}else if(fi>1.5&&fi<2.5){ht=.40+.06*aO.z;c=vec3(.062,.112,.020);wd=1.9;}else if(fi>2.5)ht=0.;
 float rd=(1.-sp.r)*7.;ht*=max(smoothstep(1.7,3.2,rd),.55*(1.-smoothstep(.2,.5,rd))*step(.52,b2.g+aO.w*.12));ht*=1.-.72*smoothstep(.12,.45,sp.g);ht*=smoothstep(.9,3.2,h);ht*=1.-smoothstep(.40,.62,length(vec2(e1,e2))/1.5);
 ht*=1.-smoothstep(${(RG*.62).toFixed(1)},${(RG*.99).toFixed(1)},dist+rk*${(RG*.30).toFixed(1)}-${(RG*.12).toFixed(1)});
 if(uSnow>.5){ht*=aO.w<.015+.125*smoothstep(.47,.63,b2.r+(b2.g-.5)*.4)?.9:0.;c=vec3(.27,.20,.11);}if(length(p)<1.9)ht=0.;
 float hv=fract(aO.z*17.+normal.y*3.7);vFl=vec4(0.);if(uSnow<.5&&uAut<.5&&fi<.5&&hv>.86&&aO.w>.62&&ht>.12){vFl=vec4(b2.b>.53?vec3(.78,.76,.68):b2.b>.485?vec3(.74,.50,.02):b2.b>.44?vec3(.30,.13,.52):vec3(.62,.10,.07),1.);}
 float a=aO.w*6.283;mat2 ro=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 q0=position;q0.xz=ro*q0.xz;vec2 si=ro*normal.xz;float px=dist*uGr.y*.55;if(vFl.a>.5&&position.y>.7&&position.y<.9){q0.y=.90;si*=3.4;}si*=max(1.,px/.0075)*${l.w.toFixed(2)}*wd;
 float cl=mix(.75,1.35,smoothstep(.1,.45,ht));vec3 transformed=vec3(q0.x*cl,q0.y*ht,q0.z*cl);transformed.xz+=si;
 // naleti vjetra putuju preko livade
 float t2=position.y*position.y,gu=textureLod(tNz,p*.0075-uWind*uT*.0046,0.).g;float gs=smoothstep(.36,.66,gu)*1.25+.18+sin(uT*4.1+p.x*1.7-p.y*1.1+aO.x*6.)*.10;vec2 be=uWind*.075*gs*t2*ht;
 {vec2 o=p-uWs.xy;float r2=dot(o,o);be+=o/(sqrt(r2)+.05)*uWs.z*exp(-r2*uWs.w)*t2*ht*(1.+.5*sin(uT*31.+aO.y*6.));}
 transformed.xz+=be;transformed.y-=dot(be,be)*.6/max(ht,.05);if(ht<.025${k<2?`||fi0>mix(${l.per}.,${nx}.,smoothstep(${(RR*.45).toFixed(1)},${(RR*.98).toFixed(1)},dist))`:''})transformed=vec3(0.,-60.,0.);transformed+=vec3(p.x,h-.025,p.y);
 vGt=position.y;vGc=c*(.72+.62*hv)*mix(vec3(1.),vec3(1.35,1.12,.75),step(.86,aO.y)*(1.-uSnow));vec3 bn=vec3(-si.y,0.,si.x)/max(length(si),1e-5);vGn=normalize(vec3(-e1/1.5,1.,-e2/1.5)+bn*mix(.85,.25,smoothstep(8.,45.,dist)));`);
   add(s,'varying vec3 vGc,vGn;varying float vGt;varying vec4 vFl;');
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=mix(vGc*mix(.62,1.38,clamp(vGt,0.,1.)),vFl.rgb,step(.765,vGt)*step(.99,vFl.a));')
    .replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(vGn,0.)).xyz);vec3 nonPerturbedNormal=normal;')
    .replace('#include <opaque_fragment>',`{float bk=max(dot(normalize(vViewPosition),-directLight.direction),0.);outgoingLight+=diffuseColor.rgb*vec3(1.05,1.12,.50)*directLight.color*(.07+.26*bk*bk*bk)*clamp(vGt,0.,1.);}
#include <opaque_fragment>`)};
  const me=new T.Mesh(g,m);me.frustumCulled=false;grp.add(me);l.g=g;l.me=me});
 S.add(grp);
 grp.userData.update=(cam,px,ws)=>{shared.uGr.value.y=px;if(ws)shared.uWs.value.copy(ws);pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm);const x=cam.position.x,z=cam.position.z,y=cam.position.y,cnt=[0,0,0],n=Math.ceil(RG/TS),ci=Math.floor(x/TS),cj=Math.floor(z/TS);
  for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){const X=(ci+i)*TS,Z=(cj+j)*TS;if(Math.abs(X+4)>890||Math.abs(Z+4)>890)continue;const h=ground(X+4,Z+4),dx=Math.max(X-x,0,x-X-TS),dz=Math.max(Z-z,0,z-Z-TS),dy=y-h,d=Math.sqrt(dx*dx+dz*dz+dy*dy);if(d>RG)continue;bx.min.set(X-.5,h-3,Z-.5);bx.max.set(X+TS+.5,h+3.5,Z+TS+.5);if(!fr.intersectsBox(bx))continue;
   const k=d<L0[0].R?0:d<L0[1].R?1:2;if(cnt[k]<MAXT)L0[k].ti.value[cnt[k]++].set(X,Z)}
  L0.forEach((l,k)=>{l.g.instanceCount=cnt[k]*l.per;l.me.visible=cnt[k]>0})};
 return grp}
export function fieldIdJS(x,z){const qx=x+190,qz=z-90,d=Math.hypot(qx,qz);if(d<92||d>300)return 0;const a=(x*.8+z*.6)/38,b=(-x*.6+z*.8)/74,e=Math.abs(a-Math.floor(a)-.5)*38,f=Math.abs(b-Math.floor(b)-.5)*74;if(e>17.6||f>35.5)return 0;const A=Math.floor(a),B=Math.floor(b);let h=A*.7548+B*.5698+A*B*.2137;h-=Math.floor(h);return h<.32?0:h<.6?1:h<.8?2:3}
