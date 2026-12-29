// Sjene: tri kaskade uz kameru, nepomična karta cijele doline, karta planina i mreža vidljivosti neba
import * as T from 'three';
import {G,U,sunDir,clamp} from './env.js?v=3';
import {ground,hTex,HGLSL} from './terrain.js?v=3';
const Y0=-40,YR=1420,V4=T.Vector4;
const dtex=(w,h)=>{const t=new T.DepthTexture(w,h,T.UnsignedIntType);t.minFilter=t.magFilter=T.NearestFilter;return t};
const depthRT=(w,h)=>new T.WebGLRenderTarget(w,h,{format:T.RedFormat,type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:dtex(w,h)});
export const solidDepth=new T.ShaderMaterial({side:T.DoubleSide,colorWrite:false,vertexShader:'void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});

// kosa projekcija: (x,z) spušteno po zraci na y=0, a dubina je visina
export class LightCam extends T.Camera{constructor(){super();this.matrixAutoUpdate=false;this.matrixWorldAutoUpdate=false}
 set(d,cx,cz,r){const a=d.x/d.y,b=d.z/d.y,k=2/YR;this.projectionMatrix.set(1/r,-a/r,0,-cx/r, 0,-b/r,1/r,-cz/r, 0,-k,0,1+Y0*k, 0,0,0,1);this.projectionMatrixInverse.copy(this.projectionMatrix).invert();return this}}

export class Shadows{
 // casters: solid (kuće, kapije, dron), terr (planine), near(i) (drveće s pravom geometrijom), far (drveće kao slike okrenute suncu)
 constructor(R,q,cast){this.R=R;this.q=q;this.c=cast;const n=q.sc;this.rt=depthRT(2*n,2*n);this.st=depthRT(q.ss,q.ss);this.cam=new LightCam();this.f=0;this.reg=[null,null,null];
  G.tShD.value=this.rt.depthTexture;G.tShS.value=this.st.depthTexture;for(const u of G.uCa.value)u.set(0,0,1e6,1);this.first=true}
 tile(rt,x,y,n,scenes,cam){const R=this.R,ac=R.autoClear;rt.viewport.set(x,y,n,n);rt.scissor.set(x,y,n,n);rt.scissorTest=true;R.autoClear=false;R.setRenderTarget(rt);R.clear(true,true,false);for(const s of scenes)if(s)R.render(s,cam);R.autoClear=ac}
 // jednom po godišnjem dobu
 bakeStatic(){const S=sunDir,q=this.q,n=q.sc;G.uShK.value.set(S.x/S.y,S.z/S.y,Y0,YR);const a=S.x/S.y,b=S.z/S.y;G.uShP.value.z=.0082/S.y;
  {const r=5000,cx=-a*170,cz=-b*170;this.tile(this.rt,n,n,n,[this.c.terr],this.cam.set(S,cx,cz,r));G.uCt.value.set(cx,cz,1/(2*r),n)}
  {const r=905,cx=-a*45,cz=-b*45;this.tile(this.st,0,0,q.ss,[this.c.solid,this.c.rocks,this.c.far],this.cam.set(S,cx,cz,r));G.uCs.value.set(cx,cz,1/(2*r),q.ss)}
  this.reg=[null,null,null];this.first=true}
 // po kadru: središta se pomjeraju u koracima jednog texela, pa sjena stoji mirno
 update(cam,F,o){const S=sunDir,a=S.x/S.y,b=S.z/S.y,n=this.q.sc;this.f++;
  const g=Math.max(ground(cam.position.x,cam.position.z),0),agl=Math.max(0,cam.position.y-g),k=Math.pow(2,Math.floor(2*Math.log2(1+agl/45))/2);
  const pt=(d)=>{const x=clamp(cam.position.x+F.x*d,-900,900),z=clamp(cam.position.z+F.z*d,-900,900),y=Math.max(ground(x,z),0);return[x-a*y,z-b*y]};
  const L=[];if(this.q.shq>1||!o.fly){const p=o.drone;L[0]=o.fly&&!o.showDrone?[...pt(7),11]:[p.x-a*p.y,p.z-b*p.y,o.fly?5:.85]}else L[0]=null;
  L[1]=o.fly?[...pt(26*k),(this.q.shq>1?40:32)*k]:[...pt(6),26];L[2]=o.fly?[...pt(100*Math.min(k,2)),Math.max(150,58*k)]:[...pt(40),120];
  for(let i=0;i<3;i++){const u=G.uCa.value[i],l=L[i];if(!l){u.set(0,0,1e6,1);continue}if(i&&!this.first&&(i===1?this.f&1:this.f%4!==1)&&this.reg[i]&&Math.hypot(l[0]-this.reg[i][0],l[1]-this.reg[i][1])<l[2]*.12&&this.reg[i][2]===l[2])continue;
   const r=l[2],tx=2*r/n,cx=Math.round(l[0]/tx)*tx,cz=Math.round(l[1]/tx)*tx;this.reg[i]=l;u.set(cx,cz,1/(2*r),tx);this.cam.set(S,cx,cz,r);
   const sc=i<2?[this.c.solid,this.c.rocks,this.c.dyn,this.c.trees(i,cx,cz,r,a,b)]:[this.c.solid,this.c.rocks,this.c.dyn,this.c.far];this.tile(this.rt,i===1?n:0,i===2?n:0,n,sc,this.cam)}
  this.first=false;this.R.setRenderTarget(null)}
}

// ---------- mreža vidljivosti neba ----------
// Dolina se iz K smjerova neba snima kao karta visina, a svaka tačka mreže sabira iz kojih smjerova vidi nebo.
export class SkyVis{
 constructor(R,q,cast){this.R=R;this.c=cast;const[n,l,k]=q.vis;this.n=n;this.l=l;this.k=k;this.rt=new T.WebGL3DRenderTarget(n,n,l,{});const t=this.rt.texture;t.format=T.RGBAFormat;t.type=T.HalfFloatType;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=t.wrapR=T.ClampToEdgeWrapping;t.generateMipmaps=false;
  this.d=depthRT(q.vis[0]>300?2048:1024,q.vis[0]>300?2048:1024);this.cam=new LightCam();G.tVis.value=t;G.uVs.value.set(l,0,0,0);
  this.m=new T.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,
   uniforms:{tH:{value:hTex},tD:{value:this.d.depthTexture},uD:{value:new T.Vector3()},uC:{value:new V4()},uL:{value:0},uW:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 v;uniform highp sampler2D tD;uniform vec3 uD;uniform vec4 uC;uniform float uL,uW;${HGLSL}
    void main(){vec2 P=(v-.5)*1800.;float f=uL/${(l-1).toFixed(1)},y=gH(P)+max(f*f*26.,.35);vec2 q=P-uD.xz/uD.y*y,u=(q-uC.xy)*uC.z+.5;float s=1.;
     if(max(abs(u.x-.5),abs(u.y-.5))<.497){vec2 t=u*uC.w-.5,w=fract(t);t=(floor(t)+.5)/uC.w;float e=1./uC.w;vec4 h=${Y0}.+(1.-vec4(texture2D(tD,t).r,texture2D(tD,t+vec2(e,0.)).r,texture2D(tD,t+vec2(0.,e)).r,texture2D(tD,t+vec2(e,e)).r))*${YR}.;vec4 k=step(h,vec4(y+.55));s=mix(mix(k.x,k.y,w.x),mix(k.z,k.w,w.x),w.y);}
     gl_FragColor=s*uW*vec4(1.,uD*.833);}`});
  this.sc=new T.Scene();const p=new T.Mesh(new T.PlaneGeometry(2,2),this.m);p.frustumCulled=false;this.sc.add(p);this.o=new T.OrthographicCamera(-1,1,1,-1,0,1)}
 bake(){const R=this.R,ac=R.autoClear,cc=R.getClearColor(new T.Color()),ca=R.getClearAlpha(),K=this.k,u=this.m.uniforms,d=new T.Vector3(),r=1000,n=this.d.width;R.autoClear=false;
  R.setClearColor(0,0);for(let l=0;l<this.l;l++){R.setRenderTarget(this.rt,l);R.clear(true,false,false)}
  const old=this.c.farDir.value.clone();
  for(let i=0;i<K;i++){const y=.20+.80*(i+.5)/K,a=i*2.39996323,s=Math.sqrt(1-y*y);d.set(Math.cos(a)*s,y,Math.sin(a)*s);this.c.farDir.value.copy(d);const cx=-d.x/d.y*45,cz=-d.z/d.y*45;this.cam.set(d,cx,cz,r);
   R.setRenderTarget(this.d);R.clear(true,true,false);R.render(this.c.solid,this.cam);R.render(this.c.far,this.cam);u.uD.value.copy(d);u.uC.value.set(cx,cz,1/(2*r),n);u.uW.value=1/K;
   for(let l=0;l<this.l;l++){u.uL.value=l;R.setRenderTarget(this.rt,l);R.render(this.sc,this.o)}}
  this.c.farDir.value.copy(old);R.setRenderTarget(null);R.setClearColor(cc,ca);R.autoClear=ac}
}
