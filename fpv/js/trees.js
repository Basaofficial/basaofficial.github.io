// Drveće: prava geometrija sa fotografskim granama blizu, a daleko slike istog drveta iz 24 ugla
import * as T from 'three';
import {U,rng,clamp,lerp,inject,add} from './env.js?v=3';
import {ground,hgt,forest,forO,slope,roadDist,fbm,fieldIdJS} from './terrain.js?v=3';
const V=(x,y,z)=>new T.Vector3(x,y,z),UP=V(0,1,0);
class Buf{constructor(){this.p=[];this.n=[];this.u=[];this.v=[];this.i=[]}
 vert(p,n,u,v,ao,f){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.u.push(u,v);this.v.push(ao,f);return this.p.length/3-1}
 add(o){const n=this.p.length/3;for(const k of['p','n','u','v'])for(const x of o[k])this[k].push(x);for(const x of o.i)this.i.push(x+n)}
 geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('aV',new T.Float32BufferAttribute(this.v,2));g.setIndex(this.i);return g}}
// savijena kartica s granom: o baza, d smjer, s bočno, dužina, širina
function card(B,o,d,s,len,wid,bend,nf,ao0,ao1,seg=1){const k=[];for(let j=0;j<=seg;j++){const t=j/seg,c=o.clone().addScaledVector(d,len*t).addScaledVector(UP,-bend*len*t*t);for(const e of[-.5,.5]){const p=c.clone().addScaledVector(s,wid*e);k.push(B.vert(p,nf(p),e+.5,t,lerp(ao0,ao1,t),t))}}
 for(let j=0;j<seg;j++){const a=k[j*2],b=k[j*2+1],c=k[j*2+2],e=k[j*2+3];B.i.push(a,b,c,c,b,e)}}
function tube(B,pts,rad,seg,rep){let pr=null;const sd=V(.3,.1,1).normalize();let vv=0;pts.forEach((p,i)=>{const d=(i<pts.length-1?pts[i+1].clone().sub(p):p.clone().sub(pts[i-1])).normalize(),x=sd.clone().cross(d).normalize(),z=d.clone().cross(x);if(i)vv+=p.distanceTo(pts[i-1]);const row=[];
  for(let j=0;j<=seg;j++){const a=j/seg*6.2832,n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a));row.push(B.vert(p.clone().addScaledVector(n,rad[i]),n,j/seg*rep,vv*.35,1,0))}
  if(pr)for(let j=0;j<seg;j++)B.i.push(pr[j],pr[j+1],row[j],pr[j+1],row[j+1],row[j]);pr=row})}
// oba nivoa detalja dobiju istu visinu i širinu, da se drvo pri prelazu ne mijenja
function fit(g,H,R){let y=0,r=0;for(const k of[g.bark,g.leaf]){const p=k.attributes.position;for(let i=0;i<p.count;i++){y=Math.max(y,p.getY(i));r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)))}}const a=R*1.06/r,b=H/y;for(const k of[g.bark,g.leaf]){const p=k.attributes.position;for(let i=0;i<p.count;i++){const Y=p.getY(i);p.setXYZ(i,p.getX(i)*a,Y>0?Y*b:Y,p.getZ(i)*a)}}return g}

function spruce(seed,H,R,dens,lod){const r=rng(seed),b=new Buf(),l=new Buf(),lx=(r()-.5)*.5,lz=(r()-.5)*.5,ax=y=>V(lx*Math.sin(y*2.2),y*H,lz*Math.sin(y*1.8));
 {const p=[],q=[],n=lod?5:10;for(let i=0;i<=n;i++){const t=i/n;p.push(ax(t).setY(i?t*H-.25:-1.3));q.push(H*.0125*Math.pow(1-t,.9)*(1+.7*Math.exp(-t*30))+.012)}tube(b,p,q,lod?5:9,2)}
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

function broad(seed,H,R,o2,lod){const r=rng(seed),b=new Buf(),tw=new Buf(),l=new Buf(),O=Object.assign({limbs:10,twigs:6,cl:5,size:.105,y0:.19,up:.30,ry:.43,slim:1,trunk:.020},o2),cy=H*(1-O.ry*.98),RY=H*O.ry,p1=r()*6.28,p2=r()*6.28,p3=r()*6.28,lob=(a,y)=>1+.20*Math.sin(2*a+p1+y*1.7)+.15*Math.sin(3*a+p2-y*2.6)+.10*Math.sin(5*a+p3+y*4);
 const nf=p=>V(p.x/R,(p.y-cy)/RY*.9+.28,p.z/R).normalize(),ao=p=>{const q=Math.sqrt((p.x/R)**2+(p.z/R)**2+((p.y-cy)/RY)**2);return clamp(.22+.78*Math.pow(clamp(q,0,1),1.6),0,1)*clamp(.70+.32*(p.y-cy+RY)/(2*RY),0,1)};
 const path=(o,d,len,n,w,trop)=>{const p=[o.clone()],q=d.clone();for(let i=0;i<n;i++){q.add(V((r()-.5)*w,(r()-.5)*w*.7+trop,(r()-.5)*w)).normalize();p.push(p[i].clone().addScaledVector(q,len/n))}return p};
 const at=(p,t)=>{const f=t*(p.length-1),i=Math.min(p.length-2,f|0);return p[i].clone().lerp(p[i+1],f-i)},dir=(p,t)=>{const i=Math.min(p.length-2,(t*(p.length-1))|0);return p[i+1].clone().sub(p[i]).normalize()};
 const leaves=(p,n,sz)=>{for(let i=0;i<n;i++){const t=.25+.75*(i+r())/n,c=at(p,t),d=dir(p,t).multiplyScalar(.6).add(V((r()-.5)*1.7,(r()-.35)*1.3,(r()-.5)*1.7)).normalize(),s=d.clone().cross(V(r()-.5,r()-.5,r()-.5)).normalize(),z=sz*(.75+r()*.5);c.addScaledVector(d,-z*.15);const a=ao(c),a2=ao(c.clone().addScaledVector(d,z));card(l,c,d,s,z,z*.92,.12,nf,a,a2,1);if(!lod)card(l,c,d,s.clone().cross(d).normalize(),z,z*.92,.12,nf,a*.95,a2,1)}};
 const tr=path(V(0,-.25,0),V(0,1,0),H*.90,lod?6:12,.13/O.slim,.12);tr[0].y=-Math.min(1.3,H*.12);tube(b,tr,tr.map((_,i)=>{const t=i/(tr.length-1);return H*O.trunk*(1-t*.93)*(1+.55*Math.exp(-t*22))}),lod?5:9,2);
 let an=r()*6;const NL=O.limbs;for(let i=0;i<NL;i++){const t=O.y0+(.97-O.y0)*Math.pow((i+.2+r()*.5)/NL,.9);an+=2.4+(r()-.5)*.6;const c=at(tr,t),yy=clamp((c.y-cy)/RY,-1,1),len=R*(Math.sqrt(Math.max(.12,1-yy*yy*.74)))*(.72+r()*.42)*lob(an,yy),el=O.up+t*.75-(yy<-.4?.28*(r()+.2):0);
  const p=path(c,V(Math.cos(an)*Math.cos(el),Math.sin(el),Math.sin(an)*Math.cos(el)),len,lod?3:6,.34,.05),r0=H*O.trunk*(1-t*.93)*.62;tube(b,p,p.map((_,k)=>r0*(1-.86*k/(p.length-1))),lod?3:6,1);
  const NT=lod?Math.ceil(O.twigs*.7):O.twigs;for(let k=0;k<NT;k++){const q=.22+.78*(k+r()*.7)/NT,o=at(p,q),d=dir(p,Math.min(q,.98)).multiplyScalar(.8).add(V((r()-.5)*1.8,(r()-.32)*1.4,(r()-.5)*1.8)).normalize(),tl=len*(.52-.22*q)*(.8+r()*.5),w=path(o,d,tl,lod?2:4,.5,.03);
   tube(b,w,w.map((_,j)=>lerp(Math.max(.02,r0*.26),.008,j/(w.length-1))),3,1);
   for(let j=0;j<(lod?2:5);j++){const o3=at(w,.3+.7*r()),d3=dir(w,.6).add(V((r()-.5)*1.8,(r()-.3)*1.5,(r()-.5)*1.8)).normalize(),z=path(o3,d3,tl*.45,2,.5,.02);tube(tw,z,[.012,.008,.004].map(x=>x*(lod?1.7:1)),3,1)}
   leaves(w,lod?Math.ceil(O.cl*.62):O.cl,H*O.size*(lod?1.55:1))}
  leaves(p,lod?2:4,H*O.size*(lod?1.55:1))}
 const n=b.i.length;b.add(tw);return{bark:b.geo(),leaf:l.geo(),n}}

const KIND=[
 {leaf:'l_pine',bark:'b_pine',con:1,H:19,R:3.5,mk:(s,l)=>spruce(s,19,3.5,1,l)},
 {leaf:'l_pine',bark:'b_pine',con:1,H:23,R:3.3,mk:(s,l)=>spruce(s,23,3.3,1.12,l)},
 {leaf:'l_pine',bark:'b_pine',con:1,H:11,R:2.6,mk:(s,l)=>spruce(s,11,2.6,.85,l)},
 {leaf:'l_oak',bark:'b_oak',con:0,H:16.5,R:6.2,mk:(s,l)=>broad(s,14,5.7,{limbs:14,twigs:7,cl:5,size:.100},l)},
 {leaf:'l_ash',bark:'b_oak',con:0,H:18,R:5.5,mk:(s,l)=>broad(s,16,4.9,{limbs:14,twigs:7,cl:5,size:.095,ry:.44,up:.5},l)},
 {leaf:'l_birch',bark:'b_birch',con:0,H:15,R:3.4,birch:1,mk:(s,l)=>broad(s,14,3.1,{limbs:14,twigs:5,cl:5,size:.085,ry:.42,up:.75,slim:1.6,trunk:.011},l)},
 {leaf:'l_ash',bark:'b_oak',con:0,H:3.5,R:2.3,bush:1,mk:(s,l)=>broad(s,3.2,2.1,{limbs:8,twigs:5,cl:4,size:.27,y0:.04,ry:.46,up:.2,trunk:.016},l)}];
export const VAR=KIND;
// skupine za daleku šumu: jedna slika = desetak stabala
const CLUMP=[{H:24.5,R:14.5,con:1,t:[0,1,1,0,2,1,0,1,2,0,1,0,1,2,0]},{H:22,R:15,con:0,t:[3,4,0,3,5,1,4,3,6,5,4,0,3,5]}],NK=KIND.length+CLUMP.length,ROWS=3*Math.ceil(NK/2);

const LEAFC=`uniform float uCon,uBirch;
vec3 leafCol(vec3 t,vec3 wn,float ao,float rd,vec2 uv){float l=dot(t,vec3(.3,.6,.1));
 if(uCon>.5){t=mix(vec3(l),t,.86)*vec3(.32,.335,.62)*(.82+.40*uv.y)*mix(vec3(1.),vec3(1.22,1.10,.85),rd*.7);}
 else{t=mix(vec3(l),t,.94)*vec3(.425,.35,.285)*mix(vec3(.86,.94,1.),vec3(1.22,1.06,.90),fract(rd*3.7))*(1.+.22*uBirch);float k=fract(rd*7.31);vec3 a=uBirch>.5?vec3(1.42,1.02,.20):rd<.26?vec3(.86,.86,.24):rd<.52?vec3(1.34,.96,.22):rd<.80?vec3(1.30,.66,.17):vec3(1.02,.40,.15);t=mix(t,a*l*1.34*(.85+.3*k),uAut*(rd<.26&&uBirch<.5?.55:.88));}
 if(uCon>.5){float s=uSnow*smoothstep(.62,1.02,wn.y*.80+l*1.4+(uv.y-.5)*.30+(ao-.60)*.8);t=mix(t,vec3(.80,.835,.89),s*.94);}
 return t;}
vec3 barkCol(vec3 t,vec3 wn,float y,float sn){vec3 c=t*(uCon>.5?vec3(.60,.56,.54):vec3(.72,.70,.68));c=mix(c,c*vec3(.55,.75,.35),(1.-uBirch)*smoothstep(3.2,.2,y)*smoothstep(-.1,.8,wn.x*.8-wn.z*.4)*.7);float s=uSnow*smoothstep(.30,.75,wn.y+.32*wn.x+.1);return mix(c,vec3(.80,.835,.89),s*sn);}`;
const UNI='uniform float uSnow,uAut;';
const WIND=`float ph=dot(instanceMatrix[3].xz,vec2(.11,.17));float hh=max(transformed.y,0.)/18.;float gu=.55+.45*sin(uT*.8+ph)+.25*sin(uT*2.1+ph*2.3);vec2 sw=uWind*gu*hh*hh*.085;`;
const LWIND=`${WIND}transformed.xz+=sw;transformed+=vec3(sin(uT*3.1+position.x*3.+ph),sin(uT*4.3+position.z*3.+ph),cos(uT*3.7+position.y*2.))*.022*aV.y*(uCon>.5?.6:1.5)*(.4+.25*length(uWind));if(uCon<.5&&uSnow>.5)transformed=vec3(0.);`;
// lišće propušta svjetlo: sjaj kad je sunce iza krošnje i mekša tamna strana
const LIT=(ao,con)=>`{float bk=max(dot(normalize(vViewPosition),-directLight.direction),0.);bk*=bk;float wr=.12+.42*max(dot(-normal,directLight.direction),0.),da=mix(.40,1.10,smoothstep(.12,.85,${ao}));vec3 tc=mix(vec3(1.02,1.16,.42),vec3(1.15,.95,.38),uAut);outgoingLight=reflectedLight.indirectDiffuse+reflectedLight.directDiffuse*da+totalSpecular*.30+diffuseColor.rgb*tc*directLight.color*(wr*.34+.38*bk*bk)*da*mix(1.,.30,${con})*(1.-uSnow*.75);}
gl_FragColor=vec4(outgoingLight,diffuseColor.a);`;
const COV=(a,q)=>q.ms?`${a}=clamp((${a}-.42)/max(fwidth(${a}),.0001)+.5,0.,1.);if(${a}<.04)discard;`:`if(${a}<.44)discard;`;

let DIT=null;
export class Forest{
 constructor(S,tex,q,R,avoid){DIT=l=>q.taa?`if(vFd<.999&&(${l?'1.-':''}fract(ignN(gl_FragCoord.xy)+uShP.x))>=vFd)discard;`:'';this.S=S;this.q=q;this.R=R;this.list=[];this.out=[];const rnd=rng(77);
  const ok=(x,z,h)=>h>1.6&&Math.hypot(x,z)>50&&Math.hypot(x+190,z-90)>88&&!(Math.hypot(x+110,z+165)<30)&&!avoid.some(a=>Math.hypot(a.x-x,a.z-z)<a.r);
  const mk=(x,z,y,v,s)=>({x,y,z,v,s,yaw:rnd()*6.283,h:(KIND[v]||CLUMP[v-KIND.length]).H*s,r:(KIND[v]||CLUMP[v-KIND.length]).R*s,c:rnd(),w:rnd()});
  const pick=(h,x,z)=>{const m=fbm(x*.006+70,z*.006,2);const a=rnd();if(h>95||m>-.02||a<.25)return a<.42?0:a<.8?1:2;return a<.5?3:a<.76?4:5};
  for(let a=0;a<90000&&this.list.length<q.trees;a++){const rr=870*Math.pow(rnd(),.62),an=rnd()*6.283,x=Math.cos(an)*rr,z=Math.sin(an)*rr,h=ground(x,z),f=forest(x,z);const single=rnd()<.018;
   if(!(f>.30||single)||h>290+rnd()*70||!ok(x,z,h))continue;if(slope(x,z)>.95||roadDist(x,z)<5.5||fieldIdJS(x,z))continue;const edge=f<.5;let v=pick(h,x,z);if(edge&&rnd()<.35)v=rnd()<.6?6:2;const s=(.72+rnd()*.5)*(h>200?.72:1);this.list.push(mk(x,z,h-.12,v,s))}
  // žbunje i drvored uz selo
  for(let a=0,n=0;a<3000&&n<130;a++){const x=(rnd()-.5)*520-60,z=(rnd()-.5)*520,h=ground(x,z),d=roadDist(x,z);if(d<4.6||d>11||h<2||Math.hypot(x,z)<14||avoid.some(q=>Math.hypot(q.x-x,q.z-z)<q.r+1))continue;this.list.push(mk(x,z,h-.1,rnd()<.6?6:rnd()<.5?5:3,.6+rnd()*.5));n++}
  // obronci oko doline: pravilna mreža s pomakom, prema horizontu rjeđa i krupnija; od bližih ka daljim
  {const g=Math.sqrt(9.2e6/q.far);for(const[r0,r1,k]of[[896,1750,1],[1750,3300,1.55]]){const st=g*k,n=Math.ceil(r1/st);for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){const x=(i+rnd()*.9)*st,z=(j+rnd()*.9)*st,m=Math.max(Math.abs(x),Math.abs(z));if(m<r0||m>=r1)continue;const d=forO(x,z);if(d<.12||rnd()>d*1.25)continue;const h=hgt(x,z),mx=fbm(x*.0042+70,z*.0042,2),sl=Math.hypot(hgt(x+14,z)-hgt(x-14,z),hgt(x,z+14)-hgt(x,z-14))/28;this.out.push(mk(x,z,h-2.2-Math.min(8,sl*9),KIND.length+(h<250&&mx+(rnd()-.5)*.35<-.03?1:0),(.80+rnd()*.42)*(k>1?1.2:1)*(h>330?.80:1)))}}
   this.out.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))}
  this.build(tex)}
 mats(k,tex,i){const q=this.q,uni={uCon:{value:k.con},uBirch:{value:k.birch||0},uWind:U.uWind,uL:this.uL};
  const fade=near=>`{float d=length(cameraPosition-instanceMatrix[3].xyz-vec3(0.,instanceMatrix[1].y*${(k.H*.5).toFixed(1)},0.));vFd=${near?'1.-smoothstep(uL.x*.86,uL.x,d)':'min(smoothstep(uL.x*.86,uL.x,d),2.-smoothstep(uL.y*.90,uL.y,d)-1.)'};}`;
  // vFd > 0: vidljivi dio; šum bira piksele, pa se nivoi pretapaju bez skoka
  const leaf=l=>{const m=new T.MeshStandardMaterial({map:tex[k.leaf],alphaTest:.35,side:T.DoubleSide,roughness:k.con?.80:.58,alphaToCoverage:q.ms>0});m.defines={...m.defines,SHLEAF:1,SHTREE:1,GAO:'mix(.24,1.,vL.x)'};m.customProgramCacheKey=()=>'list'+l+q.ms;
   m.onBeforeCompile=s=>{inject(s);Object.assign(s.uniforms,uni);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aV;varying vec4 vL;varying float vFd;uniform float uT,uSnow,uCon;uniform vec2 uWind,uL;').replace('#include <begin_vertex>',`vec3 transformed=position;${LWIND}vL=vec4(aV.x,fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71),uv);${fade(!l)}`);
    add(s,`varying vec4 vL;varying float vFd;${LEAFC}`);
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`${DIT(l)}vec4 tx=texture2D(map,vMapUv);diffuseColor.rgb=tx.rgb;{vec2 ts=vec2(textureSize(map,0));vec2 a=dFdx(vMapUv)*ts,b=dFdy(vMapUv)*ts;float lod=max(0.,.5*log2(max(dot(a,a),dot(b,b))));diffuseColor.a=tx.a*(1.+lod*.28)${q.taa?'':'*smoothstep(0.,.7,vFd)'};}`)
     .replace('#include <alphatest_fragment>',COV('diffuseColor.a',q)).replace('#include <color_fragment>','')
     .replace('#include <normal_fragment_begin>',`vec3 cn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));vec3 normal=normalize(vNormal);cn*=sign(dot(cn,normal)+1e-4);normal=normalize(normal+cn*.42);vec3 nonPerturbedNormal=normal;vec3 wn=inverseTransformDirection(normal,viewMatrix);diffuseColor.rgb=leafCol(diffuseColor.rgb,wn,vL.x,vL.y,vL.zw)*mix(vColor,vec3(1.),uSnow);`)
     .replace('#include <opaque_fragment>',LIT('vL.x','uCon'))};return m};
  const bark=l=>{const m=new T.MeshStandardMaterial({map:tex[k.bark],roughness:.90});m.defines={...m.defines,GAO:'(.35+.65*smoothstep(-.1,2.2,vY))'};m.customProgramCacheKey=()=>'kora'+l+q.det;
   m.onBeforeCompile=s=>{inject(s);Object.assign(s.uniforms,uni);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;uniform vec2 uWind,uL;varying float vY,vFd;').replace('#include <begin_vertex>',`vec3 transformed=position;${WIND}transformed.xz+=sw;vY=position.y;${fade(!l)}`);
    add(s,`varying float vY,vFd;${LEAFC}`);s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`${q.taa?DIT(l):'if(vFd<.5)discard;'}
#include <map_fragment>`).replace('#include <normal_fragment_maps>',`{vec3 wn=inverseTransformDirection(normal,viewMatrix);${q.det&&!l?'{vec2 ux=dFdx(vMapUv),uy=dFdy(vMapUv);float b0=dot(diffuseColor.rgb,vec3(1.)),b1=dot(textureGrad(map,vMapUv+ux,ux,uy).rgb,vec3(1.)),b2=dot(textureGrad(map,vMapUv+uy,ux,uy).rgb,vec3(1.));vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1),nf=1.-smoothstep(8.,30.,length(vViewPosition));vec3 g=sign(dt)*((b1-b0)*r1+(b2-b0)*r2)*.05*nf;normal=normalize(abs(dt)*normal-g);}':''}diffuseColor.rgb=barkCol(diffuseColor.rgb,wn+vec3(0.,(diffuseColor.g-.1)*.9,0.),vY,1.);}`)};return m};
  // sjene: isti vjetar kao vidljivo drvo
  const DV=`attribute vec2 aV;varying vec2 u;uniform float uT,uSnow,uCon;uniform vec2 uWind;void main(){vec3 transformed=position;`,DE='u=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(transformed,1.);}',du={uT:U.uT,uSnow:U.uSnow,uCon:uni.uCon,uWind:U.uWind,t:{value:tex[k.leaf]}};
  const dl=new T.ShaderMaterial({side:T.DoubleSide,uniforms:du,vertexShader:DV+LWIND+DE,fragmentShader:'varying vec2 u;uniform sampler2D t;void main(){if(texture2D(t,u,-.6).a<.40)discard;gl_FragColor=vec4(1.);}'}),db=new T.ShaderMaterial({side:T.DoubleSide,uniforms:du,vertexShader:DV+WIND+'transformed.xz+=sw;'+DE,fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});
  return{leaf:[leaf(0),leaf(1)],bark:[bark(0),bark(1)],dl,db}}
 build(tex){const q=this.q;this.uL={value:new T.Vector2(q.l0,q.l1)};this.cs=[0,1].map(()=>({sc:new T.Scene(),k:[],at:[1e9,0,0]}));for(const c of this.cs)c.sc.matrixWorldAutoUpdate=false;
  this.v=KIND.map((k,i)=>{const m=this.mats(k,tex,i),lods=[0,1].map(l=>{const g=fit(k.mk(100+i*7,l),k.H,k.R),cap=Math.min(this.list.length,l?2600:300);const bk=new T.InstancedMesh(g.bark,m.bark[l],cap),lf=new T.InstancedMesh(g.leaf,m.leaf[l],cap);lf.instanceMatrix=bk.instanceMatrix;lf.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);for(const o of[bk,lf]){o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;o.count=0;this.S.add(o)}
    if(q.shq>1){const cc=l?420:48,b2=new T.InstancedMesh(g.bark,m.db,cc),l2=new T.InstancedMesh(g.leaf,m.dl,cc);l2.instanceMatrix=b2.instanceMatrix;b2.instanceMatrix.setUsage(T.DynamicDrawUsage);for(const o of[b2,l2]){o.frustumCulled=false;o.count=0;this.cs[l].sc.add(o)}this.cs[l].k[i]={b:b2,l:l2,cap:cc,n:0}}
    return{g,bk,lf,cap}});return{k,m,lods}});
  const m=new T.Matrix4(),e=new T.Euler(),qn=new T.Quaternion(),p=V(0,0,0),s=V(1,1,1);
  for(const t of this.list){qn.setFromEuler(e.set((t.c-.5)*.07,t.yaw,(t.w-.5)*.07));t.m=m.compose(p.set(t.x,t.y,t.z),qn,s.set(t.s,t.s*(.93+t.w*.14),t.s)).toArray(new Float32Array(16))}
  for(const t of[...this.list,...this.out])t.col=[.80+.40*t.w,.84+.32*t.c,.78+.34*((t.w*7)%1)];
  this.impostors(tex);this.last=V(1e9,0,0)}
 impostors(tex){const q=this.q,tl=q.tile,W=tl*16,H=tl*ROWS;
  const rt=()=>{const r=new T.WebGLRenderTarget(W,H,{samples:tl>192?2:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});r.texture.anisotropy=2;return r};this.rA=rt();this.rN=rt();
  this.uV=[...KIND,...CLUMP].map(k=>{const h=k.H*1.02,rr=Math.max(h/2,k.R*1.1);return new T.Vector2(rr*1.03,h/2-.1)});while(this.uV.length<10)this.uV.push(new T.Vector2(1,1));
  const VSB='attribute vec2 aV;varying vec3 vN;varying vec2 vU,vA;varying float vY,vH;uniform float uSnow,uCon,uLeaf,uCl;void main(){vN=mat3(modelMatrix)*normal;vU=uv;vA=aV;vY=position.y;vec3 p=position;if(uLeaf>.5&&uCon<.5&&uSnow>.5)p=vec3(0.);vec4 w=modelMatrix*vec4(p,1.);vH=mix(1.,.30+.70*smoothstep(3.,17.,w.y),uCl);gl_Position=projectionMatrix*viewMatrix*w;}';
  const FSB=`varying vec3 vN;varying vec2 vU,vA;varying float vY,vH;uniform sampler2D t;uniform float uLeaf,uMode,uRd;${UNI}${LEAFC}
   void main(){vec4 c=texture2D(t,vU);if(uLeaf>.5&&c.a<.33)discard;vec3 n=normalize(vN);float ao=vH;if(uLeaf>.5){c.rgb=leafCol(c.rgb,n,vA.x,uRd,vU);ao*=mix(.24,1.,vA.x);}else{c.rgb=barkCol(c.rgb,n,vY,1.);ao*=.35+.65*smoothstep(-.1,2.2,vY);}gl_FragColor=uMode>.5?vec4(n*.5+.5,ao):vec4(sqrt(c.rgb),1.);}`;
  this.bk=KIND.map(k=>{const mk=(l,t)=>new T.ShaderMaterial({uniforms:{t:{value:t},uLeaf:{value:l},uMode:{value:0},uCl:{value:0},uRd:{value:.6},uSnow:U.uSnow,uAut:U.uAut,uCon:{value:k.con},uBirch:{value:k.birch||0}},vertexShader:VSB,fragmentShader:FSB,side:T.DoubleSide});return[mk(0,tex[k.bark]),mk(1,tex[k.leaf])]});
  const all=[...this.list,...this.out],n=all.length,A=new Float32Array(n*4),B=new Float32Array(n*4),C=new Float32Array(n*3);all.forEach((t,i)=>{A.set([t.x,t.y,t.z,t.s],i*4);B.set([t.yaw,t.v,t.c,i<this.list.length?1:0],i*4);C.set(t.col,i*3)});
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('aP',new T.InstancedBufferAttribute(A,4));g.setAttribute('aQ',new T.InstancedBufferAttribute(B,4));g.setAttribute('aC',new T.InstancedBufferAttribute(C,3));g.instanceCount=n;
  // izbor pločice: osam uglova oko drveta i tri visine
  const TILE=d=>`int vi=int(aQ.y+.5);vec2 rv=uV[vi];float sc=aP.w;vec3 ce=aP.xyz+vec3(0.,rv.y*sc,0.);vec3 dc=${d};
 float az=atan(dc.x,dc.z)-aQ.x;float ix=floor(az/.785398+.5);float ai=ix*.785398+aQ.x;ix=mod(ix,8.);float el=atan(dc.y,length(dc.xz));float ro=el<.40?0.:el<.92?1.:2.;float er=ro<.5?.12:ro<1.5?.65:1.2;
 vec3 rt=vec3(cos(ai),0.,-sin(ai)),up=vec3(-sin(ai)*sin(er),cos(er),-cos(ai)*sin(er));vec3 transformed=ce+(rt*position.x+up*position.y)*rv.x*sc;
 float col=ix+8.*mod(aQ.y,2.),row=ro+3.*floor(aQ.y*.5+.01);vU=(vec2(col,row)+position.xy*.5+.5)/vec2(16.,${ROWS}.);`;
  const LODF=`vec2 ts=vec2(textureSize(tA,0)),ga=dFdx(vU)*ts,gb=dFdy(vU)*ts;float lod=clamp(.5*log2(max(dot(ga,ga),dot(gb,gb)))-.4,0.,${Math.log2(tl/22).toFixed(2)});`,uV={value:this.uV};
  const m=new T.MeshStandardMaterial({roughness:.86,alphaToCoverage:q.ms>0,side:T.DoubleSide});m.defines={...m.defines,SHLEAF:1,SHTREE:1,GAO:'gAo',SHP:'(gP+gSo)'};m.customProgramCacheKey=()=>'imp'+q.ms;
  m.onBeforeCompile=s=>{inject(s);Object.assign(s.uniforms,{tA:{value:this.rA.texture},tN:{value:this.rN.texture},uV,uL:this.uL,uCon:{value:1},uBirch:{value:0}});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aP,aQ;attribute vec3 aC;uniform vec2 uV[10],uL;varying vec2 vU;varying vec3 vC;varying float vYw,vK,vFd,vR;')
    .replace('#include <begin_vertex>',`${TILE('cameraPosition-ce')}vC=aC;vYw=aQ.x;vK=aQ.y<2.5||aQ.y>6.5||abs(aQ.y-5.)<.5?0.:1.+fract(aP.x*.37+aP.z*.71);vR=rv.x*sc;vFd=aQ.w>.5?smoothstep(uL.y*.90,uL.y,length(dc)):1.;if(vFd<=0.)transformed=vec3(0.,-999.,0.);`);
   add(s,'uniform sampler2D tA,tN;varying vec2 vU;varying vec3 vC;varying float vYw,vK,vFd,vR;float gAo=1.;vec3 gSo=vec3(0.);');
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`${DIT(0)}${LODF}vec4 tx=textureLod(tA,vU,lod);float al=tx.a*(1.+.10*lod)${q.taa?'':'*smoothstep(0.,.7,vFd)'};
 ${COV('al',q)}float iv=1./max(tx.a,.03);vec3 cc=tx.rgb*iv;cc*=cc;if(vK>.5&&uAut>.5){float r=vK-1.;cc*=r<.26?vec3(.66,1.18,1.15):r<.52?vec3(1.02,1.38,1.22):r<.80?vec3(1.):vec3(.80,.64,.86);}diffuseColor=vec4(cc*mix(vC,vec3(1.),uSnow),al);vec4 nx=textureLod(tN,vU,lod)*iv;gAo=min(nx.a,1.);`)
    .replace('#include <normal_fragment_begin>','vec3 on=nx.xyz*2.-1.;float cy=cos(vYw),sy=sin(vYw);on=normalize(vec3(on.x*cy+on.z*sy,on.y,-on.x*sy+on.z*cy)+vec3(0.,.001,0.));gSo=on*vR*.34;vec3 normal=normalize((viewMatrix*vec4(on,0.)).xyz);vec3 nonPerturbedNormal=normal;')
    .replace('#include <opaque_fragment>',LIT('gAo','(vK>.5?0.:1.)'))};
  this.imp=new T.Mesh(g,m);this.imp.frustumCulled=false;this.S.add(this.imp);
  // isto drvo kao kartica okrenuta svjetlu, za kartu sjena i mrežu neba
  this.farDir={value:new T.Vector3(0,1,0)};const fm=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{tA:{value:this.rA.texture},uV,uD:this.farDir},vertexShader:`attribute vec4 aP,aQ;uniform vec2 uV[10];uniform vec3 uD;varying vec2 vU;void main(){${TILE('uD')}gl_Position=projectionMatrix*viewMatrix*vec4(transformed,1.);}`,fragmentShader:`varying vec2 vU;uniform sampler2D tA;void main(){${LODF}float al=textureLod(tA,vU,lod).a*(1.+.10*lod);if(al<.42)discard;gl_FragColor=vec4(1.);}`});
  const f=new T.Mesh(g,fm);f.frustumCulled=false;this.far=new T.Scene();this.far.add(f)}
 // sitne grančice se izdaleka vide samo kad nema lišća
 bake(){for(const v of this.v){const g=v.lods[1].g;if(g.n)g.bark.setDrawRange(0,U.uSnow.value>.5?Infinity:g.n)}const R=this.R,sc=new T.Scene(),tl=this.q.tile,cam=new T.OrthographicCamera(-1,1,1,-1,.1,140),old=R.getClearColor(new T.Color()),oa=R.getClearAlpha(),au=R.autoClear;R.autoClear=false;const w=U.uSnow.value>.5,rnd=rng(9),sets=[];
  const add1=(i,l,x,z,y,s,cl)=>{const o=[];for(const e of[0,1]){const g=this.v[i].lods[l].g,a=new T.Mesh(e?g.leaf:g.bark,this.bk[i][e]);a.position.set(x,y,z);a.scale.setScalar(s);a.rotation.y=cl?rnd()*6.28:0;a.frustumCulled=false;a.visible=false;const rd=rnd();a.onBeforeRender=()=>{a.material.uniforms.uCl.value=cl;a.material.uniforms.uRd.value=cl?rd:.6;a.material.uniformsNeedUpdate=true};a.updateMatrixWorld();sc.add(a);o.push(a)}return o};
  KIND.forEach((k,i)=>sets.push(add1(i,0,0,0,0,1,0)));
  for(const c of CLUMP){const o=[],n=c.t.length;c.t.forEach((v,i)=>{const r=11.6*Math.sqrt((i+.35)/n),a=i*2.39996+rnd()*.5;o.push(...add1(v,1,Math.cos(a)*r,Math.sin(a)*r,rnd()*1.2,(v===6?2:1)*(.72+rnd()*.30),1))});sets.push(o)}
  [this.rA,this.rN].forEach((rt,mode)=>{R.setRenderTarget(rt);rt.scissorTest=false;R.setClearColor(0,0);R.clear();rt.scissorTest=true;
   sets.forEach((s,i)=>{s.forEach(o=>o.visible=true);this.bk.forEach(b=>b.forEach(m=>m.uniforms.uMode.value=mode));const{x:rr,y:cy}=this.uV[i];
    for(let e=0;e<3;e++)for(let a=0;a<8;a++){const el=[.12,.65,1.2][e],az=a*Math.PI/4;cam.left=cam.bottom=-rr;cam.right=cam.top=rr;cam.updateProjectionMatrix();cam.position.set(Math.sin(az)*Math.cos(el)*60,cy+Math.sin(el)*60,Math.cos(az)*Math.cos(el)*60);cam.lookAt(0,cy,0);
     const x=(a+8*(i%2))*tl,y=(e+3*(i>>1))*tl;rt.viewport.set(x,y,tl,tl);rt.scissor.set(x+1,y+1,tl-2,tl-2);R.setRenderTarget(rt);R.render(sc,cam)}
    s.forEach(o=>o.visible=false)});R.setRenderTarget(null)});
  R.setClearColor(old,oa);R.autoClear=au;this.cs.forEach(c=>c.at[0]=1e9)}
 update(c,force){if(!force&&this.last.distanceToSquared(c)<4)return;this.last.copy(c);const q=this.q,M=3,a=(q.l0+M)**2,b=Math.max(0,q.l0*.86-M)**2,e=(q.l1+M)**2;for(const v of this.v)v.lods.forEach(l=>l.n=0);
  const put=(l,t)=>{if(l.n>=l.cap)return;l.bk.instanceMatrix.array.set(t.m,l.n*16);l.lf.instanceColor.array.set(t.col,l.n*3);l.n++};
  for(const t of this.list){const d=(t.x-c.x)**2+(t.y+KIND[t.v].H*.5*t.s-c.y)**2+(t.z-c.z)**2;if(d>e)continue;const v=this.v[t.v].lods;if(d<a)put(v[0],t);if(d>b)put(v[1],t)}
  for(const v of this.v)for(const l of v.lods){l.bk.count=l.lf.count=l.n;l.bk.visible=l.lf.visible=l.n>0;l.bk.instanceMatrix.needsUpdate=true;l.lf.instanceColor.needsUpdate=true}}
 // drveće čija sjena pada u traženi dio karte
 casters(i,cx,cz,r,a,b){if(this.q.shq<2)return this.far;const C=this.cs[i],g=i?3:1;if(Math.abs(cx-C.at[0])<g&&Math.abs(cz-C.at[1])<g&&C.at[2]===r)return C.sc;C.at=[cx,cz,r];for(const k of C.k)k.n=0;const R=r+g;
  for(const t of this.list){const x0=t.x-a*t.y-cx,z0=t.z-b*t.y-cz,x1=x0-a*t.h,z1=z0-b*t.h,q=t.r*1.1+R;if(Math.min(x0,x1)>q||Math.max(x0,x1)<-q||Math.min(z0,z1)>q||Math.max(z0,z1)<-q)continue;const k=C.k[t.v];if(k.n<k.cap)k.b.instanceMatrix.array.set(t.m,k.n++*16)}
  for(const k of C.k){k.b.count=k.l.count=k.n;k.b.visible=k.l.visible=k.n>0;k.b.instanceMatrix.needsUpdate=true}return C.sc}
}
