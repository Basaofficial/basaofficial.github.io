// Drveće: prava geometrija sa fotografskim granama blizu, a daleko slike istog drveta iz 24 ugla
import * as T from 'three';
import {U,rng,clamp,lerp} from './env.js';
import {L,ground,hgt,forest,slope,roadDist,fbm,fieldIdJS} from './terrain.js';
const V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0);
class Buf{constructor(){this.p=[];this.n=[];this.u=[];this.v=[];this.i=[]}
 vert(p,n,u,v,ao,f){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.u.push(u,v);this.v.push(ao,f);return this.p.length/3-1}
 geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('aV',new T.Float32BufferAttribute(this.v,2));g.setIndex(this.i);return g}}
// savijena kartica s granom: o baza, d smjer, s bočno, dužina, širina
function card(B,o,d,s,len,wid,bend,nf,ao0,ao1,seg=1){const k=[];for(let j=0;j<=seg;j++){const t=j/seg,c=o.clone().addScaledVector(d,len*t).addScaledVector(UP,-bend*len*t*t);for(const e of[-.5,.5]){const p=c.clone().addScaledVector(s,wid*e);k.push(B.vert(p,nf(p),e+.5,t,lerp(ao0,ao1,t),t))}}
 for(let j=0;j<seg;j++){const a=k[j*2],b=k[j*2+1],c=k[j*2+2],e=k[j*2+3];B.i.push(a,b,c,c,b,e)}}
function tube(B,pts,rad,seg,rep){let pr=null;const sd=V(.3,.1,1).normalize();let vv=0;pts.forEach((p,i)=>{const d=(i<pts.length-1?pts[i+1].clone().sub(p):p.clone().sub(pts[i-1])).normalize(),x=sd.clone().cross(d).normalize(),z=d.clone().cross(x);if(i)vv+=p.distanceTo(pts[i-1]);const row=[];
  for(let j=0;j<=seg;j++){const a=j/seg*6.2832,n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a));row.push(B.vert(p.clone().addScaledVector(n,rad[i]),n,j/seg*rep,vv*.35,1,0))}
  if(pr)for(let j=0;j<seg;j++)B.i.push(pr[j],row[j],pr[j+1],pr[j+1],row[j],row[j+1]);pr=row})}

function spruce(seed,H,R,dens,lod){const r=rng(seed),b=new Buf(),l=new Buf(),lx=(r()-.5)*.5,lz=(r()-.5)*.5,ax=y=>V(lx*Math.sin(y*2.2),y*H,lz*Math.sin(y*1.8));
 {const p=[],q=[],n=lod?5:10;for(let i=0;i<=n;i++){const t=i/n;p.push(ax(t).setY(t*H-.25));q.push(H*.0125*Math.pow(1-t,.9)*(1+.7*Math.exp(-t*30))+.012)}tube(b,p,q,lod?5:9,2)}
 const N=Math.round((lod?74:150)*dens),y0=.07+r()*.05;let an=r()*6;
 const nf=p=>{const y=p.y/H,c=ax(clamp(y,0,1));return V(p.x-c.x,0,p.z-c.z).multiplyScalar(1/(R*.75)).add(V(0,.55,0)).normalize()};
 for(let i=0;i<N;i++){const t=(i+r()*.8)/N,y=y0+(1-y0)*Math.pow(t,.88),k=1-y;if(y>.985)continue;an+=2.39996+(r()-.5)*.5;const len=(R*Math.pow(k,.82)*(1-.35*Math.exp(-(y-y0)*22))+.28)*(.72+r()*.42),o=ax(y);
  const pitch=lerp(-.38,.62,Math.pow(y,1.5))+(r()-.5)*.22,d=V(Math.cos(an)*Math.cos(pitch),Math.sin(pitch),Math.sin(an)*Math.cos(pitch)),s=V(-Math.sin(an),(r()-.5)*.35,Math.cos(an)).normalize(),bend=.10+.12*(1-y),A=a=>(.30+.70*a)*(.72+.28*y);
  if(lod){card(l,o,d,s,len*1.05,len*.98,bend,nf,A(.05),A(1),2);if(i%2===0)card(l,o.clone().addScaledVector(d,len*.12),d,V(0,1,0).addScaledVector(s,.4).normalize(),len*.92,len*.55,bend,nf,A(.1),A(.9),1)}
  else{const at=q=>o.clone().addScaledVector(d,len*q).addScaledVector(UP,-bend*len*q*q),dn=d.clone().addScaledVector(UP,-bend).normalize();
   card(l,o,d,s,len*.72,len*.60,bend*.7,nf,A(0),A(.65),2);card(l,at(.42),dn,s,len*.62,len*.56,-.06,nf,A(.4),A(1),1);
   for(const e of[-1,1])for(const q of[.22,.5]){const dd=dn.clone().multiplyScalar(.72).addScaledVector(s,e*.78).normalize(),ss=dd.clone().cross(UP).normalize().addScaledVector(UP,(r()-.5)*.7).normalize();card(l,at(q),dd,ss,len*(.50-.18*q)*(.9+r()*.3),len*.40,.12,nf,A(q*.8),A(.6+q*.4),1)}
   card(l,at(.2),dn,V(0,1,0).addScaledVector(s,(r()-.5)*.9).normalize(),len*.75,len*.36,.05,nf,A(.15),A(.85),1);
   b.i.length<24000&&len>1&&tube(b,[o,at(.5),at(.85)],[H*.0022+.006,.012,.004],3,1)}}
 for(let i=0;i<(lod?2:3);i++){const a=i*2.1;card(l,ax(.93),UP,V(Math.cos(a),0,Math.sin(a)),H*.085,H*.045,0,nf,.9,1,1)}
 return{bark:b.geo(),leaf:l.geo()}}

function broad(seed,H,R,o2,lod){const r=rng(seed),b=new Buf(),l=new Buf(),O=Object.assign({limbs:10,twigs:6,cl:5,size:.105,y0:.26,up:.35,ry:.40,slim:1,trunk:.020},o2),cy=H*(1-O.ry*.98),RY=H*O.ry;
 const nf=p=>V(p.x/R,(p.y-cy)/RY*.9+.28,p.z/R).normalize(),ao=p=>{const q=Math.sqrt((p.x/R)**2+(p.z/R)**2+((p.y-cy)/RY)**2);return clamp(.22+.78*Math.pow(clamp(q,0,1),1.6),0,1)*clamp(.70+.32*(p.y-cy+RY)/(2*RY),0,1)};
 const path=(o,d,len,n,w,trop)=>{const p=[o.clone()],q=d.clone();for(let i=0;i<n;i++){q.add(V((r()-.5)*w,(r()-.5)*w*.7+trop,(r()-.5)*w)).normalize();p.push(p[i].clone().addScaledVector(q,len/n))}return p};
 const at=(p,t)=>{const f=t*(p.length-1),i=Math.min(p.length-2,f|0);return p[i].clone().lerp(p[i+1],f-i)},dir=(p,t)=>{const i=Math.min(p.length-2,(t*(p.length-1))|0);return p[i+1].clone().sub(p[i]).normalize()};
 const leaves=(p,n,sz)=>{for(let i=0;i<n;i++){const t=.25+.75*(i+r())/n,c=at(p,t),d=dir(p,t).multiplyScalar(.6).add(V((r()-.5)*1.7,(r()-.35)*1.3,(r()-.5)*1.7)).normalize(),s=d.clone().cross(V(r()-.5,r()-.5,r()-.5)).normalize(),z=sz*(.75+r()*.5);c.addScaledVector(d,-z*.15);const a=ao(c),a2=ao(c.clone().addScaledVector(d,z));card(l,c,d,s,z,z*.92,.12,nf,a,a2,1);if(!lod)card(l,c,d,s.clone().cross(d).normalize(),z,z*.92,.12,nf,a*.95,a2,1)}};
 const tr=path(V(0,-.25,0),V(0,1,0),H*.90,lod?6:12,.13/O.slim,.12);tube(b,tr,tr.map((_,i)=>{const t=i/(tr.length-1);return H*O.trunk*(1-t*.93)*(1+.55*Math.exp(-t*22))}),lod?5:9,2);
 let an=r()*6;const NL=O.limbs;for(let i=0;i<NL;i++){const t=O.y0+(.97-O.y0)*Math.pow((i+.2+r()*.5)/NL,.9);an+=2.4+(r()-.5)*.6;const c=at(tr,t),yy=clamp((c.y-cy)/RY,-1,1),len=R*(Math.sqrt(Math.max(.12,1-yy*yy*.72)))*(.82+r()*.26),el=O.up+t*.75;
  const p=path(c,V(Math.cos(an)*Math.cos(el),Math.sin(el),Math.sin(an)*Math.cos(el)),len,lod?3:6,.34,.05),r0=H*O.trunk*(1-t*.93)*.62;tube(b,p,p.map((_,k)=>r0*(1-.86*k/(p.length-1))),lod?3:6,1);
  const NT=lod?Math.ceil(O.twigs*.7):O.twigs;for(let k=0;k<NT;k++){const q=.22+.78*(k+r()*.7)/NT,o=at(p,q),d=dir(p,Math.min(q,.98)).multiplyScalar(.8).add(V((r()-.5)*1.8,(r()-.32)*1.4,(r()-.5)*1.8)).normalize(),tl=len*(.52-.22*q)*(.8+r()*.5),w=path(o,d,tl,lod?2:4,.5,.03);
   tube(b,w,w.map((_,j)=>lerp(Math.max(.02,r0*.26),.008,j/(w.length-1))),3,1);
   for(let j=0;j<(lod?2:5);j++){const o3=at(w,.3+.7*r()),d3=dir(w,.6).add(V((r()-.5)*1.8,(r()-.3)*1.5,(r()-.5)*1.8)).normalize(),z=path(o3,d3,tl*.45,2,.5,.02);tube(b,z,[.012,.008,.004].map(x=>x*(lod?1.7:1)),3,1)}
   leaves(w,lod?Math.ceil(O.cl*.62):O.cl,H*O.size*(lod?1.55:1))}
  leaves(p,lod?2:4,H*O.size*(lod?1.55:1))}
 return{bark:b.geo(),leaf:l.geo()}}

const KIND=[
 {leaf:'l_pine',bark:'b_pine',con:1,H:19,R:3.5,mk:(s,l)=>spruce(s,19,3.5,1,l)},
 {leaf:'l_pine',bark:'b_pine',con:1,H:23,R:3.3,mk:(s,l)=>spruce(s,23,3.3,1.12,l)},
 {leaf:'l_pine',bark:'b_pine',con:1,H:11,R:2.6,mk:(s,l)=>spruce(s,11,2.6,.85,l)},
 {leaf:'l_oak',bark:'b_oak',con:0,H:14,R:6.1,mk:(s,l)=>broad(s,14,6.1,{limbs:12,twigs:7,cl:5,size:.105},l)},
 {leaf:'l_ash',bark:'b_oak',con:0,H:16,R:5.2,mk:(s,l)=>broad(s,16,5.2,{limbs:12,twigs:7,cl:5,size:.10,ry:.41,up:.5},l)},
 {leaf:'l_birch',bark:'b_birch',con:0,H:14,R:3.2,birch:1,mk:(s,l)=>broad(s,14,3.2,{limbs:13,twigs:5,cl:5,size:.085,ry:.40,up:.75,slim:1.6,trunk:.011},l)},
 {leaf:'l_ash',bark:'b_oak',con:0,H:3.2,R:2.1,bush:1,mk:(s,l)=>broad(s,3.2,2.1,{limbs:8,twigs:5,cl:4,size:.27,y0:.04,ry:.46,up:.2,trunk:.016},l)}];
export const VAR=KIND;

const LEAFC=`uniform float uSnow,uAut,uCon,uBirch;
vec3 leafCol(vec3 t,float ao,vec3 wn,float rd,vec2 uv){float l=dot(t,vec3(.3,.6,.1));
 if(uCon>.5){t=mix(vec3(l),t,.82)*vec3(.62,.80,.72)*(1.+.25*uv.y);}
 else{t=mix(vec3(l),t,.92)*vec3(.80,.92,.62);vec3 a=uBirch>.5?vec3(1.7,1.08,.10):rd<.35?vec3(1.9,.62,.10):rd<.7?vec3(1.75,1.0,.16):vec3(1.35,.32,.08);t=mix(t,a*l*1.5,uAut*(.70+.3*fract(rd*7.)));}
 if(uCon>.5){float s=uSnow*smoothstep(.42,.92,wn.y*.80+l*1.5+(uv.y-.5)*.24+(ao-.62)*.75);t=mix(t,vec3(.80,.845,.92),s*.93);}
 return t*(.20+.80*ao);}
vec3 barkCol(vec3 t,vec3 wn,float y){float s=uSnow*smoothstep(.30,.75,wn.y+.32*wn.x+.1);return mix(t*(uCon>.5?vec3(.62,.58,.56):vec3(.72,.70,.68)),vec3(.80,.845,.92),s);}`;
const WIND=`float ph=dot(instanceMatrix[3].xz,vec2(.11,.17));float hh=max(transformed.y,0.)/18.;float gu=.55+.45*sin(uT*.8+ph)+.25*sin(uT*2.1+ph*2.3);vec2 sw=uWind*gu*hh*hh*.085;`;

export class Forest{
 constructor(S,tex,q,R,avoid){this.S=S;this.q=q;this.R=R;this.list=[];this.far=[];const rnd=rng(77);
  const ok=(x,z,h)=>h>1.6&&Math.hypot(x,z)>50&&Math.hypot(x+190,z-90)>88&&!(Math.hypot(x+110,z+165)<30)&&!avoid.some(a=>Math.hypot(a.x-x,a.z-z)<a.r);
  const mk=(x,z,y,v,s)=>({x,y,z,v,s,yaw:rnd()*6.283,h:KIND[v].H*s,r:KIND[v].R*s,c:rnd(),w:rnd()});
  const pick=(h,x,z)=>{const m=fbm(x*.006+70,z*.006,2);const a=rnd();if(h>95||m>-.02||a<.25)return a<.42?0:a<.8?1:2;return a<.5?3:a<.76?4:5};
  for(let a=0;a<90000&&this.list.length<q.trees;a++){const rr=870*Math.pow(rnd(),.62),an=rnd()*6.283,x=Math.cos(an)*rr,z=Math.sin(an)*rr,h=ground(x,z),f=forest(x,z);const single=rnd()<.018;
   if(!(f>.30||single)||h>290+rnd()*70||!ok(x,z,h))continue;if(slope(x,z)>.95||roadDist(x,z)<5.5||fieldIdJS(x,z))continue;const edge=f<.5;let v=pick(h,x,z);if(edge&&rnd()<.35)v=rnd()<.6?6:2;const s=(.72+rnd()*.5)*(h>200?.72:1);this.list.push(mk(x,z,h-.12,v,s))}
  // žbunje i drvored uz selo
  for(let a=0,n=0;a<3000&&n<130;a++){const x=(rnd()-.5)*520-60,z=(rnd()-.5)*520,h=ground(x,z),d=roadDist(x,z);if(d<4.6||d>11||h<2||Math.hypot(x,z)<14||avoid.some(q=>Math.hypot(q.x-x,q.z-z)<q.r+1))continue;this.list.push(mk(x,z,h-.1,rnd()<.6?6:rnd()<.5?5:3,.6+rnd()*.5));n++}
  for(let a=0;a<60000&&this.far.length<q.trees*1.1;a++){const rr=900+1500*Math.pow(rnd(),1.5),an=rnd()*6.283,x=Math.cos(an)*rr,z=Math.sin(an)*rr;if(Math.max(Math.abs(x),Math.abs(z))<892||fbm(x*.004,z*.004,3)<-.05)continue;const h=hgt(x,z);if(h>430||h<3)continue;if(Math.hypot(hgt(x+8,z)-h,hgt(x,z+8)-h)/8>.9)continue;this.far.push(mk(x,z,h-1.5,rnd()<.5?0:1,.9+rnd()*.5))}
  this.build(tex)}
 mats(k,tex){const con=k.con,uni={uSnow:U.uSnow,uAut:U.uAut,uCon:{value:con},uBirch:{value:k.birch||0},uT:U.uT,uWind:U.uWind,uShC:U.uShC,uShR:U.uShR};
  const leaf=new T.MeshStandardMaterial({map:tex[k.leaf],alphaTest:.35,side:T.DoubleSide,roughness:con?.92:.7,alphaToCoverage:this.q.ms>0,envMapIntensity:.7});
  const vsl=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aV;varying vec4 vL;uniform float uT,uSnow,uCon;uniform vec2 uWind;').replace('#include <begin_vertex>',`vec3 transformed=position;${WIND}
   transformed.xz+=sw;transformed+=vec3(sin(uT*3.1+position.x*3.+ph),sin(uT*4.3+position.z*3.+ph),cos(uT*3.7+position.y*2.))*.022*aV.y*(uCon>.5?.6:1.5)*(.4+.25*length(uWind));if(uCon<.5&&uSnow>.5)transformed=vec3(0.);
   vL=vec4(aV.x,fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71),uv);`)};
  leaf.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);vsl(s);s.vertexShader=s.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvWp=(instanceMatrix*vec4(transformed,1.)).xyz;').replace('varying vec4 vL;','varying vec4 vL;varying vec3 vWp;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 vL;varying vec3 vWp;uniform vec3 uShC;uniform float uShR;${LEAFC}`)
    .replace('#include <map_fragment>','vec4 tx=texture2D(map,vMapUv);diffuseColor.rgb=tx.rgb;{vec2 ts=vec2(textureSize(map,0));vec2 a=dFdx(vMapUv)*ts,b=dFdy(vMapUv)*ts;float lod=max(0.,.5*log2(max(dot(a,a),dot(b,b))));diffuseColor.a=tx.a*(1.+lod*.28);}')
    .replace('#include <alphatest_fragment>',this.q.ms?'diffuseColor.a=clamp((diffuseColor.a-.40)/max(fwidth(diffuseColor.a),.0001)+.5,0.,1.);if(diffuseColor.a<.05)discard;':'if(diffuseColor.a<.42)discard;')
    .replace('#include <color_fragment>','')
    .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;vec3 wn=inverseTransformDirection(normal,viewMatrix);diffuseColor.rgb=leafCol(diffuseColor.rgb,vL.x,wn,vL.y,vL.zw)*mix(vColor,vec3(1.),uSnow);diffuseColor.rgb*=1.-.25*smoothstep(uShR*.75,uShR,length(vWp-uShC));')
    .replace('#include <opaque_fragment>',`outgoingLight=totalDiffuse+totalSpecular*.22;
#if NUM_DIR_LIGHTS>0
 {float bk=max(dot(normalize(vViewPosition),-directionalLights[0].direction),0.);float wr=max(dot(-normal,directionalLights[0].direction),0.);outgoingLight+=diffuseColor.rgb*vec3(1.1,1.15,.5)*directLight.color*(.16*wr+.26*pow(bk,4.))*vL.x*(uCon>.5?.45:1.)*(1.-uSnow*.6);}
#endif
gl_FragColor=vec4(outgoingLight,diffuseColor.a);`)};
  leaf.customProgramCacheKey=()=>'leaf'+this.q.ms;
  const bark=new T.MeshStandardMaterial({map:tex[k.bark],roughness:.92});bark.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;uniform vec2 uWind;varying float vY;').replace('#include <begin_vertex>',`vec3 transformed=position;${WIND}transformed.xz+=sw;vY=position.y;`);
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vY;${LEAFC}`).replace('#include <normal_fragment_maps>','{vec3 wn=inverseTransformDirection(normal,viewMatrix);diffuseColor.rgb=barkCol(diffuseColor.rgb,wn,vY)*(.45+.55*smoothstep(0.,1.6,vY));}')};bark.customProgramCacheKey=()=>'bark';
  const dep=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:tex[k.leaf],alphaTest:.4,side:T.DoubleSide});dep.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);vsl(s)};dep.customProgramCacheKey=()=>'ldep';
  return{leaf,bark,dep}}
 build(tex){const q=this.q;this.v=KIND.map((k,i)=>{const m=this.mats(k,tex),lods=[0,1].map(l=>{const g=k.mk(100+i*7,l),cap=Math.min(this.list.length,l?2600:260);const bk=new T.InstancedMesh(g.bark,m.bark,cap),lf=new T.InstancedMesh(g.leaf,m.leaf,cap);lf.instanceMatrix=bk.instanceMatrix;lf.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);
    lf.customDepthMaterial=m.dep;for(const o of[bk,lf]){o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;o.count=0;this.S.add(o)}return{g,bk,lf,cap}});return{k,m,lods}});
  const m=new T.Matrix4(),e=new T.Euler(),qn=new T.Quaternion(),p=V(0,0,0),s=V(1,1,1),c=new T.Color();
  for(const t of this.list){qn.setFromEuler(e.set((t.c-.5)*.07,t.yaw,(t.w-.5)*.07));t.m=m.compose(p.set(t.x,t.y,t.z),qn,s.set(t.s,t.s*(.93+t.w*.14),t.s)).toArray(new Float32Array(16))}
  for(const t of[...this.list,...this.far]){c.setHSL(.5,0,.5).setRGB(.82+.36*t.w,.86+.28*t.c,.80+.3*((t.w*7)%1));t.col=[c.r,c.g,c.b]}
  this.impostors(tex);this.last=V(1e9,0,0)}
 impostors(tex){const q=this.q,tl=q.tile,W=tl*16,H=tl*12;const R=this.R;
  const rt=()=>{const r=new T.WebGLRenderTarget(W,H,{samples:tl>192?2:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});r.texture.anisotropy=2;return r};this.rA=rt();this.rN=rt();
  this.uV=KIND.map(k=>{const h=k.H*(k.bush?1.12:1.04),rr=Math.max(h/2,k.R*1.28);return new T.Vector2(rr*1.01,h/2-.1)});
  const VSB='attribute vec2 aV;varying vec3 vN;varying vec2 vU,vA;varying float vY;uniform float uSnow,uCon,uLeaf;void main(){vN=normal;vU=uv;vA=aV;vY=position.y;vec3 p=position;if(uLeaf>.5&&uCon<.5&&uSnow>.5)p=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}';
  const FSB=`varying vec3 vN;varying vec2 vU,vA;varying float vY;uniform sampler2D t;uniform float uLeaf,uMode;${LEAFC}
   void main(){vec4 c=texture2D(t,vU);if(uLeaf>.5&&c.a<.33)discard;vec3 n=normalize(vN);if(uLeaf>.5)c.rgb=leafCol(c.rgb,vA.x,n,.5,vA.xy);else c.rgb=barkCol(c.rgb,n,vY)*(.45+.55*smoothstep(0.,1.6,vY));gl_FragColor=vec4(uMode>.5?n*.5+.5:sqrt(c.rgb),1.);}`;
  this.bk=KIND.map(k=>{const mk=(l,t)=>new T.ShaderMaterial({uniforms:{t:{value:t},uLeaf:{value:l},uMode:{value:0},uSnow:U.uSnow,uAut:U.uAut,uCon:{value:k.con},uBirch:{value:k.birch||0}},vertexShader:VSB,fragmentShader:FSB,side:T.DoubleSide});return[mk(0,tex[k.bark]),mk(1,tex[k.leaf])]});
  const all=[...this.list,...this.far],n=all.length,A=new Float32Array(n*4),B=new Float32Array(n*4),C=new Float32Array(n*3);all.forEach((t,i)=>{A.set([t.x,t.y,t.z,t.s],i*4);B.set([t.yaw,t.v,t.c,i<this.list.length?1:0],i*4);C.set(t.col,i*3)});
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('aP',new T.InstancedBufferAttribute(A,4));g.setAttribute('aQ',new T.InstancedBufferAttribute(B,4));g.setAttribute('aC',new T.InstancedBufferAttribute(C,3));g.instanceCount=n;
  const m=new T.MeshStandardMaterial({roughness:.95,alphaToCoverage:q.ms>0,envMapIntensity:.7,side:T.DoubleSide});const uV=this.uV;while(uV.length<8)uV.push(new T.Vector2(1,1));
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{tA:{value:this.rA.texture},tN:{value:this.rN.texture},uV:{value:uV},uImp:U.uImp,uSnow:U.uSnow,uAut:U.uAut});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aP,aQ;attribute vec3 aC;uniform vec2 uV[8];uniform float uImp;varying vec2 vU;varying vec3 vC;varying float vYw,vK;')
    .replace('#include <begin_vertex>',`int vi=int(aQ.y+.5);vec2 rv=uV[vi];float sc=aP.w;vec3 ce=aP.xyz+vec3(0.,rv.y*sc,0.);vec3 dc=cameraPosition-ce;
 float az=atan(dc.x,dc.z)-aQ.x;float ix=floor(az/.785398+.5);float ai=ix*.785398+aQ.x;ix=mod(ix,8.);float el=atan(dc.y,length(dc.xz));float ro=el<.40?0.:el<.92?1.:2.;float er=ro<.5?.12:ro<1.5?.65:1.2;
 vec3 rt=vec3(cos(ai),0.,-sin(ai)),up=vec3(-sin(ai)*sin(er),cos(er),-cos(ai)*sin(er));vec3 transformed=ce+(rt*position.x+up*position.y)*rv.x*sc;if(aQ.w>.5&&length(dc)<uImp)transformed=vec3(0.,-999.,0.);
 float col=ix+8.*mod(aQ.y,2.),row=ro+3.*floor(aQ.y*.5+.01);vU=(vec2(col,row)+position.xy*.5+.5)/vec2(16.,12.);vC=aC;vYw=aQ.x;vK=aQ.y<2.5?0.:1.+aQ.z;`);
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tA,tN;uniform float uAut,uSnow;varying vec2 vU;varying vec3 vC;varying float vYw,vK;')
    .replace('#include <map_fragment>',`vec4 tx=texture2D(tA,vU);float al=tx.a;{vec2 ts=vec2(textureSize(tA,0));vec2 a=dFdx(vU)*ts,b=dFdy(vU)*ts;al*=1.+.22*max(0.,.5*log2(max(dot(a,a),dot(b,b))));}
 ${q.ms?'al=clamp((al-.42)/max(fwidth(al),.0001)+.5,0.,1.);if(al<.05)discard;':'if(al<.45)discard;'}vec3 cc=tx.rgb*tx.rgb;if(vK>.5&&uAut>.5){float r=vK-1.;cc*=r<.35?vec3(1.08,.62,.6):r<.7?vec3(1.,1.,1.):vec3(.8,.45,.5);}diffuseColor=vec4(cc*mix(vC,vec3(1.),uSnow)*.80,al);`)
    .replace('#include <normal_fragment_begin>','vec3 on=texture2D(tN,vU).xyz*2.-1.;float cy=cos(vYw),sy=sin(vYw);on=normalize(vec3(on.x*cy+on.z*sy,on.y,-on.x*sy+on.z*cy)+vec3(0.,.001,0.));vec3 normal=normalize((viewMatrix*vec4(on,0.)).xyz);vec3 nonPerturbedNormal=normal;')
    .replace('#include <opaque_fragment>','outgoingLight=totalDiffuse+totalSpecular*.22;gl_FragColor=vec4(outgoingLight,diffuseColor.a);')};
  this.imp=new T.Mesh(g,m);this.imp.frustumCulled=false;this.S.add(this.imp);U.uImp.value=q.l1}
 bake(){const R=this.R,sc=new T.Scene(),tl=this.q.tile,cam=new T.OrthographicCamera(-1,1,1,-1,.1,120),old=R.getClearColor(new T.Color()),oa=R.getClearAlpha(),au=R.autoClear;R.autoClear=false;const w=U.uSnow.value>.5;
  const me=KIND.map((k,i)=>{const a=new T.Mesh(this.v[i].lods[0].g.bark,this.bk[i][0]),b=new T.Mesh(this.v[i].lods[0].g.leaf,this.bk[i][1]);a.visible=b.visible=false;a.frustumCulled=b.frustumCulled=false;sc.add(a,b);return[a,b]});
  [this.rA,this.rN].forEach((rt,mode)=>{R.setRenderTarget(rt);rt.scissorTest=false;R.setClearColor(mode?new T.Color(.5,.85,.5).convertLinearToSRGB().convertSRGBToLinear():w?new T.Color(.55,.57,.60):new T.Color(.17,.22,.10),0);R.clear();rt.scissorTest=true;
   KIND.forEach((k,i)=>{me[i].forEach(o=>{o.visible=true;o.material.uniforms.uMode.value=mode});const{x:rr,y:cy}=this.uV[i];
    for(let e=0;e<3;e++)for(let a=0;a<8;a++){const el=[.12,.65,1.2][e],az=a*Math.PI/4;cam.left=cam.bottom=-rr;cam.right=cam.top=rr;cam.updateProjectionMatrix();cam.position.set(Math.sin(az)*Math.cos(el)*50,cy+Math.sin(el)*50,Math.cos(az)*Math.cos(el)*50);cam.lookAt(0,cy,0);
     const x=(a+8*(i%2))*tl,y=(e+3*(i>>1))*tl;rt.viewport.set(x,y,tl,tl);rt.scissor.set(x+1,y+1,tl-2,tl-2);R.setRenderTarget(rt);R.render(sc,cam)}
    me[i].forEach(o=>o.visible=false)});R.setRenderTarget(null)});
  R.setClearColor(old,oa);R.autoClear=au}
 update(c,force){if(!force&&this.last.distanceToSquared(c)<5)return;this.last.copy(c);const l0=this.q.l0**2,l1=this.q.l1**2;for(const v of this.v)v.lods.forEach(l=>l.n=0);
  for(const t of this.list){const cy=this.uV[t.v].y*t.s,d=(t.x-c.x)**2+(t.y+cy-c.y)**2+(t.z-c.z)**2;if(d>l1*1.06)continue;const v=this.v[t.v].lods;let l=v[d<l0?0:1];if(l.n>=l.cap)l=v[1];if(l.n>=l.cap)continue;l.bk.instanceMatrix.array.set(t.m,l.n*16);l.lf.instanceColor.array.set(t.col,l.n*3);l.n++}
  for(const v of this.v)for(const l of v.lods){l.bk.count=l.lf.count=l.n;l.bk.visible=l.lf.visible=l.n>0;l.bk.instanceMatrix.needsUpdate=true;l.lf.instanceColor.needsUpdate=true}}
}
