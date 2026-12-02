import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const $=id=>document.getElementById(id);
const {World,Builder,T,EYE}=PT3,LV=PT3_LEVELS,NLV=LV.length;
const COL={a:[0x2ee6ff,0x8a63ff],b:[0xffb020,0xff4d7d]},CSS={a:['#2ee6ff','#8a63ff'],b:['#ffb020','#ff4d7d']};
/* ---------- spremanje ---------- */
const SKEY='prolaz3d:v1';let save={done:[],n1:'',n2:''};
try{const s=JSON.parse(localStorage.getItem(SKEY)||'null');if(s)save=Object.assign(save,s)}catch(e){}
const persist=()=>{try{localStorage.setItem(SKEY,JSON.stringify(save))}catch(e){}};
$('n1').value=save.n1||'';$('n2').value=save.n2||'';
['n1','n2'].forEach(id=>$(id).addEventListener('input',()=>{save[id]=$(id).value.trim();persist()}));
const QS=new URLSearchParams(location.search),EMB=window.parent!==window,NICK=String(QS.get('nick')||'').slice(0,14);
const nm=r=>{if(typeof MODE!=='undefined'&&MODE==='online'){if(r===myR)return NICK||(r==='a'?$('n1').value.trim():$('n2').value.trim())||'Ja';return (peer&&peer.p.nk)||'Partner'}
 return r==='a'?($('n1').value.trim()||'Igrač 1'):($('n2').value.trim()||'Igrač 2')};
const SETK='prolaz3d:set';const SET={sens:1,inv:false,fov:80,q:2,vol:.9};try{Object.assign(SET,JSON.parse(localStorage.getItem(SETK)||'{}'))}catch(e){}
const saveSet=()=>{try{localStorage.setItem(SETK,JSON.stringify(SET))}catch(e){}};
const QUAL=[{pr:1,sh:1024,bloom:false,rt:.5},{pr:1.5,sh:1536,bloom:true,rt:.65},{pr:2,sh:2048,bloom:true,rt:.85}];
let MASTER=null;const master=()=>{if(!MASTER){MASTER=AC.createGain();MASTER.connect(AC.destination)}MASTER.gain.value=SET.vol;return MASTER};
/* ---------- zvuk ---------- */
let AC=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume()}
function tone(f,d,type,vol,slide,delay){if(!AC)return;const t=AC.currentTime+(delay||0),o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);
 if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t+d);g.gain.setValueAtTime(vol||.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(master());o.start(t);o.stop(t+d+.02)}
function noise(d,vol,f){if(!AC)return;const t=AC.currentTime,b=AC.createBuffer(1,Math.floor(AC.sampleRate*d),AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length);
 const s=AC.createBufferSource(),g=AC.createGain(),fl=AC.createBiquadFilter();fl.type='bandpass';fl.frequency.value=f||1200;s.buffer=b;g.gain.value=vol||.15;s.connect(fl);fl.connect(g);g.connect(master());s.start(t)}
const SFX={shoot:k=>{tone(k?520:760,.16,'square',.04,k?260:380);tone(k?1040:1500,.1,'sine',.05,k?500:700)},
 portal:k=>{tone(k?220:300,.35,'sine',.12,k?440:600);noise(.25,.06,k?700:1100)},fizz:()=>tone(180,.15,'sawtooth',.05,90),
 tp:()=>{tone(900,.22,'sine',.08,250);noise(.18,.05,2400)},jump:()=>tone(330,.1,'triangle',.05,480),land:()=>noise(.08,.1,300),
 press:()=>{tone(440,.08,'square',.05);tone(660,.1,'square',.05,null,.07)},release:()=>tone(300,.1,'square',.04,200),door:()=>tone(140,.4,'sawtooth',.05,260),
 die:()=>{noise(.4,.18,500);tone(200,.4,'sine',.08,60)},pad:()=>tone(200,.3,'triangle',.12,900),grab:()=>{tone(300,.25,'sine',.07,900);noise(.2,.04,1800)},
 clear:()=>{tone(1200,.25,'sine',.06,300);noise(.2,.05,3000)},
 step:()=>noise(.06,.05,260+Math.random()*120),throw:()=>{noise(.2,.12,900);tone(160,.25,'sawtooth',.06,60)},drop:()=>tone(420,.08,'sine',.05,240),nograb:()=>tone(140,.12,'square',.04,110),win:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.35,'triangle',.1,null,i*.11))};

/* ---------- renderer ---------- */
const cv=$('c');
const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.25;
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.autoClear=false;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x080b13);scene.fog=new THREE.FogExp2(0x0b0f1a,.012);
{const pm=new THREE.PMREMGenerator(R);scene.environment=pm.fromScene(new RoomEnvironment(R),.04).texture;pm.dispose()}
let composer=null,bloom=null;
function makeComposer(){if(composer)return;composer=new EffectComposer(R);bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.42,.45,2.4);composer.addPass(bloom);composer.addPass(new OutputPass())}
const vmScene=new THREE.Scene();vmScene.environment=scene.environment;vmScene.add(new THREE.HemisphereLight(0xdde8ff,0x202030,1.6));const vmDir=new THREE.DirectionalLight(0xffffff,1.6);vmDir.position.set(1,2,1);vmScene.add(vmDir);
/* ---------- proceduralne teksture ---------- */
function canvasTex(size,draw,srgb){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d',{willReadFrequently:true});draw(g,size);const t=new THREE.CanvasTexture(c);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());if(srgb)t.colorSpace=THREE.SRGBColorSpace;return{t,c}}
function noiseFill(g,s,a,b,amt){const id=g.getImageData(0,0,s,s),d=id.data;for(let i=0;i<d.length;i+=4){const n=(Math.random()-.5)*amt;d[i]+=n;d[i+1]+=n;d[i+2]+=n}g.putImageData(id,0,0)}
function heightToNormal(src,s,str){const g=src.getContext('2d'),h=g.getImageData(0,0,s,s).data,c=document.createElement('canvas');c.width=c.height=s;const o=c.getContext('2d'),id=o.createImageData(s,s),d=id.data;
 const H=(x,y)=>h[(((y+s)%s)*s+((x+s)%s))*4]/255;
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){const dx=(H(x+1,y)-H(x-1,y))*str,dy=(H(x,y+1)-H(x,y-1))*str;let nx=-dx,ny=-dy,nz=1;const l=Math.hypot(nx,ny,nz);const i=(y*s+x)*4;d[i]=(nx/l*.5+.5)*255;d[i+1]=(-ny/l*.5+.5)*255;d[i+2]=(nz/l*.5+.5)*255;d[i+3]=255}
 o.putImageData(id,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
// bijele keramičke ploče: 2x2 ploče po metru
const whiteC=canvasTex(512,(g,s)=>{g.fillStyle='#e9edf2';g.fillRect(0,0,s,s);for(let i=0;i<4;i++)for(let j=0;j<4;j++){const v=228+Math.random()*16;g.fillStyle=`rgb(${v},${v+2},${v+5})`;g.fillRect(i*s/4+3,j*s/4+3,s/4-6,s/4-6)}
 g.strokeStyle='#9aa6b6';g.lineWidth=5;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*s/4,0);g.lineTo(i*s/4,s);g.stroke();g.beginPath();g.moveTo(0,i*s/4);g.lineTo(s,i*s/4);g.stroke()}noiseFill(g,s,0,0,10)},true);
const whiteH=canvasTex(256,(g,s)=>{g.fillStyle='#fff';g.fillRect(0,0,s,s);g.strokeStyle='#000';g.lineWidth=4;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*s/4,0);g.lineTo(i*s/4,s);g.stroke();g.beginPath();g.moveTo(0,i*s/4);g.lineTo(s,i*s/4);g.stroke()}});
// tamni metal: jedna ploča po metru s okvirom i zakivcima
const metalC=canvasTex(512,(g,s)=>{const gr=g.createLinearGradient(0,0,s,s);gr.addColorStop(0,'#3a4254');gr.addColorStop(1,'#2c3342');g.fillStyle=gr;g.fillRect(0,0,s,s);
 for(let i=0;i<40;i++){g.fillStyle=`rgba(${Math.random()<.5?255:0},${Math.random()<.5?255:0},255,${Math.random()*.03})`;g.fillRect(Math.random()*s,Math.random()*s,Math.random()*s*.6,2+Math.random()*3)}
 g.strokeStyle='#1a1f2a';g.lineWidth=8;g.strokeRect(4,4,s-8,s-8);g.strokeStyle='#4c566c';g.lineWidth=2;g.strokeRect(12,12,s-24,s-24);
 g.fillStyle='#596379';for(const[x,y]of[[26,26],[s-26,26],[26,s-26],[s-26,s-26]]){g.beginPath();g.arc(x,y,7,0,7);g.fill()}
 g.fillStyle='#ffc23a';g.globalAlpha=.08;g.fillRect(0,s-30,s,10);g.globalAlpha=1;noiseFill(g,s,0,0,16)},true);
const metalH=canvasTex(256,(g,s)=>{g.fillStyle='#888';g.fillRect(0,0,s,s);g.strokeStyle='#000';g.lineWidth=6;g.strokeRect(3,3,s-6,s-6);g.strokeStyle='#fff';g.lineWidth=2;g.strokeRect(8,8,s-16,s-16);g.fillStyle='#fff';for(const[x,y]of[[13,13],[s-13,13],[13,s-13],[s-13,s-13]]){g.beginPath();g.arc(x,y,4,0,7);g.fill()}noiseFill(g,s,0,0,30)});
const floorC=canvasTex(512,(g,s)=>{g.fillStyle='#30384a';g.fillRect(0,0,s,s);for(let i=0;i<2;i++)for(let j=0;j<2;j++){const v=44+Math.random()*10;g.fillStyle=`rgb(${v},${v+6},${v+18})`;g.fillRect(i*s/2+6,j*s/2+6,s/2-12,s/2-12)}
 g.fillStyle='#5a6680';for(let y=24;y<s;y+=32)for(let x=(y/32%2)*16+16;x<s;x+=32){g.save();g.translate(x,y);g.rotate(.6);g.fillRect(-7,-2,14,4);g.restore()}
 g.strokeStyle='#151a24';g.lineWidth=10;g.strokeRect(0,0,s,s);g.beginPath();g.moveTo(s/2,0);g.lineTo(s/2,s);g.moveTo(0,s/2);g.lineTo(s,s/2);g.stroke();noiseFill(g,s,0,0,18)},true);
const floorH=canvasTex(256,(g,s)=>{g.fillStyle='#777';g.fillRect(0,0,s,s);g.fillStyle='#fff';for(let y=12;y<s;y+=16)for(let x=(y/16%2)*8+8;x<s;x+=16){g.save();g.translate(x,y);g.rotate(.6);g.fillRect(-4,-1,8,2);g.restore()}
 g.strokeStyle='#000';g.lineWidth=6;g.strokeRect(0,0,s,s);g.beginPath();g.moveTo(s/2,0);g.lineTo(s/2,s);g.moveTo(0,s/2);g.lineTo(s,s/2);g.stroke()});
const MAT={
 metal:new THREE.MeshStandardMaterial({map:metalC.t,normalMap:heightToNormal(metalH.c,256,3),roughness:.5,metalness:.6,vertexColors:true,envMapIntensity:.55}),
 floor:new THREE.MeshStandardMaterial({map:floorC.t,normalMap:heightToNormal(floorH.c,256,4),roughness:.62,metalness:.55,vertexColors:true,envMapIntensity:.45}),
 ceil:new THREE.MeshStandardMaterial({map:metalC.t,normalMap:heightToNormal(metalH.c,256,3),color:0x9aa2b4,roughness:.7,metalness:.4,vertexColors:true,envMapIntensity:.3}),
 white:new THREE.MeshStandardMaterial({map:whiteC.t,normalMap:heightToNormal(whiteH.c,256,2.5),roughness:.28,metalness:0,vertexColors:true,envMapIntensity:.35}),
 glass:new THREE.MeshStandardMaterial({color:0xa8dcff,roughness:.05,metalness:.1,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}),
};
const glowTex=canvasTex(128,(g,s)=>{const gr=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.3,'rgba(255,255,255,.45)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,s,s)}).t;
/* ---------- svjetla ---------- */
const hemi=new THREE.HemisphereLight(0xd6e4ff,0x3a3f4e,.95);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff1dd,2.8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
const lamps=[];for(let i=0;i<4;i++){const l=new THREE.PointLight(0xffeedd,0,18,1.6);scene.add(l);lamps.push(l)}
const pLights=[];for(let i=0;i<4;i++){const l=new THREE.PointLight(0xffffff,0,6,2);scene.add(l);pLights.push(l)}

/* ---------- nivo: geometrija ---------- */
let world=null,lvN=0,levelGroup=null,voxMeshes=null,builtRev=-1,dyn=null,burnT=0;
const beamPool=[],hitLights=[];
{const cg=new THREE.CylinderGeometry(.022,.022,1,8,1,true),gg=new THREE.CylinderGeometry(.075,.075,1,12,1,true);
 const cm=new THREE.MeshBasicMaterial({color:new THREE.Color(0xff3020).multiplyScalar(3),toneMapped:false});
 for(let i=0;i<24;i++){const core=new THREE.Mesh(cg,cm),glow=new THREE.Mesh(gg,new THREE.MeshBasicMaterial({color:0xff2a10,transparent:true,opacity:.35,blending:THREE.AdditiveBlending,depthWrite:false}));
  core.layers.enableAll();glow.layers.enableAll();core.frustumCulled=glow.frustumCulled=false;core.visible=glow.visible=false;scene.add(core,glow);beamPool.push({core,glow})}
 for(let i=0;i<3;i++){const l=new THREE.PointLight(0xff3020,0,4,2);scene.add(l);hitLights.push(l)}}
const FACES=[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]];
function buildVoxels(){
 const w=world,W=w.W,H=w.H,D=w.D,opaque=(x,y,z)=>{const c=w.cell(x,y,z);return c===1||c===2};
 const cover=new Set();for(const r of['a','b'])for(const P of w.portals[r])if(P){const dir=P.n.x?(P.n.x>0?0:1):P.n.y?(P.n.y>0?2:3):(P.n.z>0?4:5);for(const k of P.cells)cover.add(k*6+dir)}
 const buf={};for(const k of[1,2,3,4,5])buf[k]={p:[],n:[],u:[],c:[]};
 const AO=[.42,.62,.82,1];
 for(let y=0;y<H;y++)for(let z=0;z<D;z++)for(let x=0;x<W;x++){
  const t=w.g[(y*D+z)*W+x];if(t<1||t>3)continue;
  const k=(y*D+z)*W+x;
  for(let f=0;f<6;f++){const[ax,s]=FACES[f];const q=[x,y,z];q[ax]+=s;
   const nt=w.cell(q[0],q[1],q[2]);
   if(q[0]<0||q[1]<0||q[2]<0||q[0]>=W||q[1]>=H||q[2]>=D)continue;
   if(t===3?nt===3||nt===1||nt===2:(nt===1||nt===2))continue;
   if(cover.has(k*6+f))continue;
   const a=(ax+1)%3,b=(ax+2)%3,B=buf[t===1&&ax===1?(s>0?4:5):t];
   const base=[x,y,z];base[ax]+=s>0?1:0;
   const cs=[[0,0],[1,0],[1,1],[0,1]];if(s<0)cs.reverse();
   const vs=cs.map(([ca,cb])=>{const v=base.slice();v[a]+=ca;v[b]+=cb;
    const sa=ca?1:-1,sb=cb?1:-1,s1=[...q],s2=[...q],s3=[...q];s1[a]+=sa;s2[b]+=sb;s3[a]+=sa;s3[b]+=sb;
    const o1=opaque(...s1),o2=opaque(...s2),o3=opaque(...s3);const ao=(o1&&o2)?0:3-(o1+o2+o3);return{v,ao:t===3?1:AO[ao]}});
   const n=[0,0,0];n[ax]=s;
   const uvOf=v=>ax===1?[v[0],v[2]]:ax===0?[v[2],v[1]]:[v[0],v[1]];
   for(const i of[0,1,2,0,2,3]){const V=vs[i];B.p.push(...V.v);B.n.push(...n);B.u.push(...uvOf(V.v));B.c.push(V.ao,V.ao,V.ao)}
  }
 }
 if(voxMeshes)for(const m of voxMeshes){levelGroup.remove(m);m.geometry.dispose()}
 voxMeshes=[];
 for(const[t,mat]of[[1,MAT.metal],[2,MAT.white],[3,MAT.glass],[4,MAT.floor],[5,MAT.ceil]]){const B=buf[t];if(!B.p.length)continue;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(B.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(B.n,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(B.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(B.c,3));
  const m=new THREE.Mesh(g,mat);m.castShadow=t!==3;m.receiveShadow=t!==3;levelGroup.add(m);voxMeshes.push(m)}
 builtRev=w.rev;
}
function rbox(w,h,d,mat){return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat)}
function buildLevel(){
 if(levelGroup){scene.remove(levelGroup);levelGroup.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
 levelGroup=new THREE.Group();scene.add(levelGroup);voxMeshes=null;buildVoxels();
 const w=world;dyn={doors:[],buttons:[],cubes:[],pads:[],goo:null,fizz:[],exit:[]};
 // sunce i sjene preko cijelog nivoa
 const cx=w.W/2,cz=w.D/2;sun.position.set(cx-w.W*.25,w.H+14,cz+w.D*.35);sun.target.position.set(cx,0,cz);
 const S=Math.max(w.W,w.D)*.75+4;Object.assign(sun.shadow.camera,{left:-S,right:S,top:S,bottom:-S,near:1,far:w.H+50});sun.shadow.camera.updateProjectionMatrix();
 // stropne lampe
 const lampMat=new THREE.MeshBasicMaterial({color:0xfff3e0});lampMat.color.multiplyScalar(2.2);let li=0;
 for(let x=3;x<w.W-2;x+=5)for(let z=2;z<w.D-1;z+=4){let y=w.H-2;while(y>1&&w.cell(x,y,z)===0)y--;// najviši zrak ispod stropa
  let top=y+1;while(top<w.H&&w.cell(x,top,z)===0)top++;if(top>=w.H||w.cell(x,top,z)!==1)continue;
  const m=rbox(1.6,.06,.35,lampMat);m.position.set(x+.5,top-.03,z+.5);levelGroup.add(m)}
 const lampPos=[[w.W*.25,w.H-1.6,w.D*.5],[w.W*.75,w.H-1.6,w.D*.5],[w.W*.5,w.H*.45,w.D*.3],[w.W*.5,w.H*.45,w.D*.7]];
 lamps.forEach((l,i)=>{l.position.set(...lampPos[i]);l.intensity=(i<2?30:14)*Math.max(1,w.W*w.D/140);l.distance=Math.max(w.W,w.H)*1.4});
 // vrata
 const doorMat=new THREE.MeshStandardMaterial({color:0x3b3550,roughness:.45,metalness:.6});
 const stripeTex=canvasTex(128,(g,s)=>{g.fillStyle='#1d1a26';g.fillRect(0,0,s,s);g.fillStyle='#ffcf3a';for(let i=-2;i<6;i++){g.save();g.translate(i*32,0);g.rotate(.6);g.fillRect(0,-50,14,260);g.restore()}},true).t;
 const stripeMat=new THREE.MeshStandardMaterial({map:stripeTex,roughness:.6,metalness:.2});
 for(const d of w.doors){const o=d.box,sx=o.x1-o.x0+1,sy=o.y1-o.y0+1,sz=o.z1-o.z0+1;const along=sx>=sz?'x':'z';
  const g=new THREE.Group();g.position.set(o.x0+sx/2,o.y0+sy/2,o.z0+sz/2);
  const halves=[];for(const sgn of[-1,1]){const hw=along==='x'?sx/2:sx,hd=along==='z'?sz/2:sz;const h=new THREE.Group();
   const m=rbox(hw-.02,sy-.02,hd-.02,doorMat);m.castShadow=m.receiveShadow=true;h.add(m);
   const st=rbox(along==='x'?.12:hw*.9,sy*.96,along==='z'?.12:hd*.9,stripeMat);st.position[along]=-sgn*(along==='x'?hw/2-.06:hd/2-.06);
   if(along==='x')st.scale.z=1.02;else st.scale.x=1.02;h.add(st);
   const lm=new THREE.MeshBasicMaterial({color:0xff3355});const light=rbox(along==='x'?hw*.6:hw+.04,.08,along==='z'?hd*.6:hd+.04,lm);light.position.y=sy/2-.25;h.add(light);
   h.userData={sgn,base:sgn*(along==='x'?sx/4:sz/4),lm};h.position[along]=h.userData.base;g.add(h);halves.push(h)}
  levelGroup.add(g);dyn.doors.push({d,halves,along,size:along==='x'?sx/2:sz/2})}
 // dugmad
 for(const b of w.buttons){const g=new THREE.Group();g.position.set(b.x+.5,b.y,b.z+.5);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.46,.5,.1,32),doorMat);base.position.y=.05;base.receiveShadow=true;g.add(base);
  const pm=new THREE.MeshStandardMaterial({color:0xff3355,emissive:0xff2244,emissiveIntensity:.8,roughness:.3});
  const plate=new THREE.Mesh(new THREE.CylinderGeometry(.36,.38,.1,32),pm);plate.position.y=.14;g.add(plate);
  levelGroup.add(g);dyn.buttons.push({b,plate,pm})}
 // ploče za skok
 const padMat=new THREE.MeshStandardMaterial({color:0xffc23a,emissive:0xff9a1a,emissiveIntensity:.6,roughness:.4,metalness:.3});
 for(const P of w.pads.values()){const g=new THREE.Group();g.position.set(P.x+.5,P.y,P.z+.5);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.48,.5,.12,6),doorMat);base.position.y=.06;g.add(base);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(.38,.4,.06,6),padMat);top.position.y=.15;g.add(top);
  const ar=new THREE.Mesh(new THREE.ConeGeometry(.16,.3,4),padMat);ar.position.y=.45;const dir=new THREE.Vector3(P.v.x,P.v.y,P.v.z).normalize();ar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);g.add(ar);
  levelGroup.add(g);dyn.pads.push({g,ar,top})}
 // otrov
 const gooQ=[];for(let y=0;y<w.H;y++)for(let z=0;z<w.D;z++)for(let x=0;x<w.W;x++)if(w.cell(x,y,z)===4&&w.cell(x,y+1,z)!==4)gooQ.push([x,y,z]);
 if(gooQ.length){const g=new THREE.BufferGeometry(),p=[];for(const[x,y,z]of gooQ){const Y=y+.55;p.push(x,Y,z,x,Y,z+1,x+1,Y,z+1,x,Y,z,x+1,Y,z+1,x+1,Y,z)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();
  const gm=new THREE.ShaderMaterial({uniforms:{uT:{value:0}},vertexShader:`varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
   fragmentShader:`uniform float uT;varying vec3 vP;void main(){float w=sin(vP.x*3.1+uT*1.7)*sin(vP.z*2.7-uT*1.3)+sin((vP.x+vP.z)*5.+uT*2.6)*.5;float b=smoothstep(.2,1.4,w);
    vec3 c=mix(vec3(.12,.42,.05),vec3(.55,1.,.2),b);gl_FragColor=vec4(c*1.25,1.);}`});
  const m=new THREE.Mesh(g,gm);levelGroup.add(m);dyn.goo=gm;
  const gl=new THREE.PointLight(0x7dff3a,6,9,2);const c=gooQ[Math.floor(gooQ.length/2)];gl.position.set(c[0]+.5,c[1]+1.2,c[2]+.5);levelGroup.add(gl)}
 // polje (fizzler)
 const fzMat=new THREE.ShaderMaterial({uniforms:{uT:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  vertexShader:`varying vec2 vU;varying vec3 vP;void main(){vU=uv;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragmentShader:`uniform float uT;varying vec3 vP;void main(){float s=sin(vP.y*9.-uT*4.+sin(vP.z*3.+uT)*2.)*.5+.5;float l=pow(s,6.)*.5+.12;gl_FragColor=vec4(vec3(.35,.7,1.)*l,1.);}`});
 dyn.fz=fzMat;
 for(let y=0;y<w.H;y++)for(let z=0;z<w.D;z++)for(let x=0;x<w.W;x++)if(w.cell(x,y,z)===5){
  const alongX=w.cell(x-1,y,z)===5||w.cell(x+1,y,z)===5;const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),fzMat);m.position.set(x+.5,y+.5,z+.5);if(!alongX)m.rotation.y=Math.PI/2;levelGroup.add(m)}
 // izlaz
 for(const o of w.def.objs)if(o.t==='exit'){const sx=o.x1-o.x0+1,sz=o.z1-o.z0+1,cx=o.x0+sx/2,cz=o.z0+sz/2;
  const ring=new THREE.Mesh(new THREE.RingGeometry(Math.min(sx,sz)*.42,Math.min(sx,sz)*.5,48),new THREE.MeshBasicMaterial({color:0x3dff8a,side:THREE.DoubleSide}));ring.material.color.multiplyScalar(2);ring.rotation.x=-Math.PI/2;ring.position.set(cx,o.y0+.02,cz);levelGroup.add(ring);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(Math.min(sx,sz)*.45,Math.min(sx,sz)*.48,3,40,1,true),new THREE.MeshBasicMaterial({color:0x3dff8a,transparent:true,opacity:.12,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false}));beam.position.set(cx,o.y0+1.5,cz);levelGroup.add(beam);
  const lc=document.createElement('canvas');lc.width=256;lc.height=64;const g=lc.getContext('2d');g.font='700 44px Fredoka, sans-serif';g.textAlign='center';g.fillStyle='#3dff8a';g.fillText('IZLAZ',128,48);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(lc),transparent:true,depthWrite:false}));sp.scale.set(1.6,.4,1);sp.position.set(cx,o.y0+2.7,cz);levelGroup.add(sp);
  const el=new THREE.PointLight(0x3dff8a,5,7,2);el.position.set(cx,o.y0+1.4,cz);levelGroup.add(el);dyn.exit.push({ring,beam,sp})}
 // laseri: emiteri i mete
 dyn.recv=[];
 const housM=new THREE.MeshStandardMaterial({color:0x2a2f3c,roughness:.4,metalness:.7});
 for(const L of w.lasers){const g=new THREE.Group();g.position.set(L.x+.5+L.d.x*.5,L.y+.5+L.d.y*.5,L.z+.5+L.d.z*.5);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(L.d.x,L.d.y,L.d.z));
  const h=new THREE.Mesh(new THREE.CylinderGeometry(.32,.38,.16,24),housM);h.position.y=.08;g.add(h);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.2,.04,10,24),housM);ring.rotation.x=Math.PI/2;ring.position.y=.17;g.add(ring);
  const lens=new THREE.Mesh(new THREE.SphereGeometry(.13,18,12),new THREE.MeshBasicMaterial({color:new THREE.Color(0xff3020).multiplyScalar(2.5),toneMapped:false}));lens.position.y=.17;g.add(lens);
  levelGroup.add(g)}
 for(const r of w.recvs){const m=new THREE.MeshBasicMaterial({color:0xff3a30});dyn.recv.push({r,m});
  for(const[ax,sg]of[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){const q=[r.x,r.y,r.z];q[ax]+=sg;const c=w.cell(q[0],q[1],q[2]);if(c===1||c===2||w.recvAt.has(w.key(...q)))continue;
   const n=new THREE.Vector3();n.setComponent(ax,sg);const g=new THREE.Group();g.position.set(r.x+.5+n.x*.5,r.y+.5+n.y*.5,r.z+.5+n.z*.5);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);
   const plate=new THREE.Mesh(new THREE.BoxGeometry(.94,.94,.04),housM);g.add(plate);
   const ring=new THREE.Mesh(new THREE.RingGeometry(.22,.32,28),m);ring.position.z=.03;g.add(ring);
   const dot=new THREE.Mesh(new THREE.CircleGeometry(.1,20),m);dot.position.z=.03;g.add(dot);levelGroup.add(g)}}
 // kocke
 const cubeTex=canvasTex(256,(g,s)=>{g.fillStyle='#c8d0dc';g.fillRect(0,0,s,s);g.fillStyle='#596379';const c=56;[[0,0],[s-c,0],[0,s-c],[s-c,s-c]].forEach(([x,y])=>g.fillRect(x,y,c,c));
  g.strokeStyle='#596379';g.lineWidth=12;g.strokeRect(60,60,s-120,s-120);g.strokeStyle='#8f9bb0';g.lineWidth=3;g.strokeRect(2,2,s-4,s-4);noiseFill(g,s,0,0,14)},true).t;
 for(const c of w.cubes){const g=new THREE.Group();const m=new THREE.Mesh(new THREE.BoxGeometry(.56,.56,.56),c.prism?new THREE.MeshStandardMaterial({color:0xbfe7ff,roughness:.08,metalness:.1,transparent:true,opacity:.55}):new THREE.MeshStandardMaterial({map:cubeTex,roughness:.5,metalness:.35}));m.castShadow=m.receiveShadow=true;g.add(m);
  if(c.prism){const core=new THREE.Mesh(new THREE.OctahedronGeometry(.17),new THREE.MeshBasicMaterial({color:0xff5a4a}));g.add(core);
   const frame=new THREE.Mesh(new THREE.BoxGeometry(.58,.58,.58),new THREE.MeshBasicMaterial({color:0x9aa6b8,wireframe:true}));g.add(frame);
   const lens=new THREE.Mesh(new THREE.CylinderGeometry(.1,.12,.08,20),new THREE.MeshBasicMaterial({color:0xff6a50}));lens.rotation.x=Math.PI/2;lens.position.z=-.3;g.add(lens);g.userData.core=core}
  const em=new THREE.MeshBasicMaterial({color:0x9fd8ff});for(const ax of[0,1,2])for(const s of[-1,1]){const d=new THREE.Mesh(new THREE.CircleGeometry(.07,20),em);const p=[0,0,0];p[ax]=s*.285;d.position.set(...p);d.lookAt(p[0]*2,p[1]*2,p[2]*2);g.add(d)}
  levelGroup.add(g);dyn.cubes.push({c,g,em})}
 // likovi
 for(const r of['a','b']){if(chars[r])levelGroup.add(chars[r].g)}
 for(const P of portalVis)levelGroup.add(P.g);
}
/* ---------- likovi (originalni astronauti) ---------- */
const chars={};
function makeChar(r){
 const main=COL[r][0],g=new THREE.Group(),body=new THREE.Group();g.add(body);
 const suit=new THREE.MeshStandardMaterial({color:0xeef2f8,roughness:.45,metalness:.05}),dark=new THREE.MeshStandardMaterial({color:0x2b3448,roughness:.6,metalness:.3});
 const acc=new THREE.MeshStandardMaterial({color:main,emissive:main,emissiveIntensity:.35,roughness:.3});
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.26,.42,6,16),suit);torso.position.y=.95;body.add(torso);
 const belt=new THREE.Mesh(new THREE.CylinderGeometry(.272,.272,.08,24),acc);belt.position.y=.86;body.add(belt);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.25,24,18),suit);head.position.y=1.48;body.add(head);
 const visor=new THREE.Mesh(new THREE.SphereGeometry(.2,24,16,-Math.PI*.42,Math.PI*.84,Math.PI*.3,Math.PI*.42),new THREE.MeshStandardMaterial({color:main,emissive:main,emissiveIntensity:.5,roughness:.08,metalness:.6}));
 visor.position.set(0,1.48,0);visor.scale.set(1.18,1.1,1.18);visor.rotation.y=Math.PI;body.add(visor);
 const pack=new THREE.Mesh(new THREE.BoxGeometry(.38,.46,.2),dark);pack.position.set(0,1.02,.27);body.add(pack);
 const packL=new THREE.Mesh(new THREE.BoxGeometry(.24,.05,.02),acc);packL.position.set(0,1.15,.375);body.add(packL);
 if(r==='a'){const an=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.25),dark);an.position.set(.12,1.78,.05);an.rotation.z=-.3;body.add(an);const ball=new THREE.Mesh(new THREE.SphereGeometry(.045,12,10),acc);ball.position.set(.16,1.9,.05);body.add(ball)}
 else for(const s of[-1,1]){const an=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.22),dark);an.position.set(s*.12,1.76,0);an.rotation.z=s*.35;body.add(an);const ball=new THREE.Mesh(new THREE.SphereGeometry(.04,12,10),acc);ball.position.set(s*.17,1.86,0);body.add(ball)}
 const legs=[];for(const s of[-1,1]){const l=new THREE.Group();l.position.set(s*.12,.55,0);const m=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.3,4,10),suit);m.position.y=-.25;l.add(m);const boot=new THREE.Mesh(new THREE.BoxGeometry(.16,.1,.24),dark);boot.position.set(0,-.48,-.03);l.add(boot);body.add(l);legs.push(l)}
 const arm=new THREE.Group();arm.position.set(.3,1.18,0);const am=new THREE.Mesh(new THREE.CapsuleGeometry(.07,.28,4,10),suit);am.rotation.x=Math.PI/2;am.position.z=-.18;arm.add(am);
 const gun=makeGun(r,.75);gun.position.set(0,.02,-.42);arm.add(gun);body.add(arm);
 // ime iznad glave
 const lc=document.createElement('canvas');lc.width=256;lc.height=64;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(lc),transparent:true,depthWrite:false}));sp.scale.set(.8,.2,1);sp.position.y=2.1;g.add(sp);
 g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.layers.set(r==='a'?1:2)}});sp.layers.set(r==='a'?1:2);
 return{g,body,legs,arm,sp,lc,name:''};
}
// gravitacijsko-portalni uređaj (vlastiti dizajn): keramičko tijelo, tamni metal, stakleni reaktor, tri hvataljke
const GM={
 ceramic:new THREE.MeshPhysicalMaterial({color:0xeef1f5,roughness:.22,metalness:.05,clearcoat:.8,clearcoatRoughness:.15}),
 gun:new THREE.MeshStandardMaterial({color:0x2a2f38,roughness:.32,metalness:.9}),
 dark:new THREE.MeshStandardMaterial({color:0x14171d,roughness:.55,metalness:.6}),
 rubber:new THREE.MeshStandardMaterial({color:0x1b1d22,roughness:.9,metalness:0}),
 copper:new THREE.MeshStandardMaterial({color:0xc47a45,roughness:.3,metalness:1}),
 glass:new THREE.MeshPhysicalMaterial({color:0xcfe8ff,roughness:.04,metalness:0,transparent:true,opacity:.28,clearcoat:1,depthWrite:false}),
};
function rrShape(w,h,r){return roundRectShape(w,h,r)}
function ext(w,h,d,r,mat,bev){const g=new THREE.ExtrudeGeometry(rrShape(w,h,r),{depth:d,bevelEnabled:true,bevelSize:bev||.006,bevelThickness:bev||.006,bevelSegments:2,curveSegments:6});g.translate(0,0,-d/2);return new THREE.Mesh(g,mat)}
function makeGun(r,s){
 const g=new THREE.Group(),root=new THREE.Group();root.scale.setScalar(s);g.add(root);
 const glowM=new THREE.MeshBasicMaterial({color:new THREE.Color(COL[r][0]).multiplyScalar(2.2),toneMapped:false});
 // glavno tijelo (okretno tijelo duž z osi)
 const prof=[[0,.2],[.05,.2],[.075,.17],[.085,.1],[.088,0],[.082,-.12],[.07,-.2],[.058,-.24],[0,-.24]].map(([x,y])=>new THREE.Vector2(x,y));
 const hull=new THREE.Mesh(new THREE.LatheGeometry(prof,32),GM.ceramic);hull.rotation.x=-Math.PI/2;root.add(hull);
 // donji metalni okvir i ručka
 const frame=ext(.07,.06,.34,.015,GM.gun,.008);frame.position.set(0,-.07,.0);root.add(frame);
 const grip=ext(.045,.13,.05,.018,GM.rubber,.006);grip.position.set(0,-.14,.12);grip.rotation.x=.25;grip.rotation.y=Math.PI/2;grip.rotation.order='YXZ';root.add(grip);
 const guard=new THREE.Mesh(new THREE.TorusGeometry(.03,.006,8,20,Math.PI),GM.gun);guard.position.set(0,-.12,.06);guard.rotation.y=Math.PI/2;guard.rotation.z=Math.PI;root.add(guard);
 // bočne ploče s utorima
 for(const sx of[-1,1]){const pl=ext(.012,.07,.22,.006,GM.gun,.004);pl.rotation.y=Math.PI/2;pl.position.set(sx*.088,.0,-.02);pl.scale.set(1,1,1);root.add(pl);
  for(let k=0;k<4;k++){const sl=new THREE.Mesh(new THREE.BoxGeometry(.004,.012,.03),glowM);sl.position.set(sx*.096,.018-k*.012,.02);root.add(sl)}}
 // stakleni reaktor sa jezgrom na vrhu
 const chamber=new THREE.Mesh(new THREE.CylinderGeometry(.036,.036,.16,24,1,true),GM.glass);chamber.rotation.x=Math.PI/2;chamber.position.set(0,.1,.02);root.add(chamber);
 for(const z of[-.06,.1]){const cap=new THREE.Mesh(new THREE.CylinderGeometry(.042,.042,.02,24),GM.gun);cap.rotation.x=Math.PI/2;cap.position.set(0,.1,z);root.add(cap)}
 const core=new THREE.Mesh(new THREE.CapsuleGeometry(.015,.1,6,12),glowM);core.rotation.x=Math.PI/2;core.position.set(0,.1,.02);root.add(core);
 const coil=new THREE.Mesh(new THREE.TorusGeometry(.04,.004,6,24),GM.copper);for(const z of[-.02,.02,.06]){const c=coil.clone();c.position.set(0,.1,z);root.add(c)}
 // kablovi
 for(const sx of[-1,1]){const cur=new THREE.CatmullRomCurve3([new THREE.Vector3(sx*.03,.1,.11),new THREE.Vector3(sx*.07,.07,.16),new THREE.Vector3(sx*.075,.02,.2),new THREE.Vector3(sx*.05,-.02,.19)]);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(cur,16,.007,6),GM.rubber))}
 // prednji emiter: prsten + tri hvataljke
 const ring=new THREE.Mesh(new THREE.TorusGeometry(.062,.014,12,32),GM.gun);ring.position.z=-.25;root.add(ring);
 const inner=new THREE.Mesh(new THREE.TorusGeometry(.045,.005,8,32),glowM);inner.position.z=-.258;root.add(inner);
 const lens=new THREE.Mesh(new THREE.CircleGeometry(.042,32),new THREE.MeshBasicMaterial({color:new THREE.Color(COL[r][0]).multiplyScalar(1.2),transparent:true,opacity:.55,toneMapped:false}));lens.position.z=-.252;lens.rotation.y=Math.PI;root.add(lens);
 const claws=[];
 for(let k=0;k<3;k++){const piv=new THREE.Group();piv.rotation.z=k*Math.PI*2/3;const arm=new THREE.Group();arm.position.set(0,.06,-.22);piv.add(arm);
  const a1=ext(.022,.012,.12,.005,GM.gun,.003);a1.position.set(0,0,-.05);arm.add(a1);
  const kn=new THREE.Group();kn.position.z=-.11;arm.add(kn);
  const a2=ext(.018,.01,.08,.004,GM.ceramic,.003);a2.position.set(0,-.012,-.035);a2.rotation.x=.35;kn.add(a2);
  const tip=new THREE.Mesh(new THREE.SphereGeometry(.007,8,6),glowM);tip.position.set(0,-.03,-.075);kn.add(tip);
  root.add(piv);claws.push({arm,kn})}
 // lampice (dva portala)
 const leds=[0,1].map(k=>{const m=new THREE.MeshBasicMaterial({color:COL[r][k],toneMapped:false});const l=new THREE.Mesh(new THREE.SphereGeometry(.008,10,8),m);l.position.set(k?.02:-.02,.05,.15);root.add(l);return m});
 const muzzle=new THREE.Object3D();muzzle.position.z=-.3;root.add(muzzle);
 g.traverse(o=>{if(o.isMesh)o.castShadow=true});
 g.userData={glowM,core,claws,leds,lens,inner,muzzle,open:0,r};
 return g;
}
function animGun(g,p,dt,pull){const u=g.userData;const want=p.hold?1:pull>0?.7:0;u.open+=(want-u.open)*Math.min(1,dt*10);
 for(const c of u.claws){c.arm.rotation.x=.08+u.open*.5;c.kn.rotation.x=-.2-u.open*.35}
 const col=new THREE.Color(COL[u.r][p.lastK||0]);const pulse=1.6+Math.sin(clock*(p.hold?18:5))*.5+(p.hold?1:0);
 u.glowM.color.copy(col).multiplyScalar(pulse);u.lens.material.color.copy(col).multiplyScalar(p.hold?2:1.1);
 u.core.scale.set(1,1,1+Math.sin(clock*7)*.08);
 u.leds.forEach((m,k)=>m.color.setHex(world.portals[u.r][k]?COL[u.r][k]:0x222630))}
// pogled iz prvog lica: uređaj u ruci
const vmGun={};
for(const r of['a','b']){const g=makeGun(r,.85);g.traverse(o=>{if(o.isMesh)o.layers.set(5)});vmGun[r]=g}
const vmCam=new THREE.PerspectiveCamera(54,1,.01,10);vmCam.layers.enable(5);vmScene.traverse(o=>o.layers&&o.layers.enableAll());
for(const r of['a','b'])vmScene.add(vmGun[r]);vmScene.children.forEach(c=>{if(c.isLight)c.layers.enableAll()});
/* ---------- portali: prikaz ---------- */
const portalVis=[];// [a0,a1,b0,b1]

const holeVS=`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const holeFS=`uniform sampler2D map;uniform vec4 uView;uniform float uLive;uniform vec3 uCol;uniform float uT;uniform float uOpen;varying vec3 vW;
 void main(){vec2 uv=(gl_FragCoord.xy-uView.xy)/uView.zw;vec3 c;
  float sw=sin(length(vW)*9.-uT*5.)*.5+.5;vec3 fb=mix(uCol*.25,uCol*1.3,sw*.6+.2);
  if(uLive>.5){c=texture2D(map,uv).rgb;c=mix(fb,c,uOpen);}else c=fb;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`;
function roundRectShape(w,h,r){const s=new THREE.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);return s}
for(const r of['a','b'])for(let k=0;k<2;k++){
 const col=new THREE.Color(COL[r][k]);
 const g=new THREE.Group();g.visible=false;
 const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:0});
 const hm=new THREE.ShaderMaterial({uniforms:{map:{value:rt.texture},uView:{value:new THREE.Vector4(0,0,1,1)},uLive:{value:0},uCol:{value:col},uT:{value:0},uOpen:{value:0}},vertexShader:holeVS,fragmentShader:holeFS,side:THREE.BackSide});
 const hole=new THREE.Mesh(new THREE.BoxGeometry(.999,1.999,.9),hm);hole.position.z=-.45;g.add(hole);
 const fs=roundRectShape(1.16,2.16,.22);fs.holes.push(roundRectShape(.98,1.98,.14));
 const fm=new THREE.ShaderMaterial({uniforms:{uCol:{value:col},uT:{value:0}},side:THREE.DoubleSide,
  vertexShader:`varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 uCol;uniform float uT;varying vec2 vP;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
   void main(){float a=atan(vP.y,vP.x*2.);float n=sin(a*9.+uT*6.)*.5+sin(a*23.-uT*9.)*.3+h(floor(vP*40.)+floor(uT*12.))*.35;
    vec3 c=uCol*(2.2+n*1.4)+vec3(.35)*max(n,0.);gl_FragColor=vec4(c,1.);}`});
 const frame=new THREE.Mesh(new THREE.ShapeGeometry(fs,6),fm);frame.position.z=.012;g.add(frame);
 const glow=new THREE.Mesh(new THREE.PlaneGeometry(2.1,3.1),new THREE.MeshBasicMaterial({map:glowTex,color:col,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false}));glow.position.z=.02;g.add(glow);
 g.traverse(o=>{if(o.isMesh)o.layers.enableAll()});
 portalVis.push({r,k,g,hole,hm,rt,frame,glow,col,P:null});
}
const DUMMY=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);DUMMY.needsUpdate=true;
const pv=(r,k)=>portalVis[(r==='a'?0:2)+k];
const _m4=new THREE.Matrix4(),_v=new THREE.Vector3();
function portalMatrix(P){return new THREE.Matrix4().makeBasis(new THREE.Vector3(P.r.x,P.r.y,P.r.z),new THREE.Vector3(P.u.x,P.u.y,P.u.z),new THREE.Vector3(P.n.x,P.n.y,P.n.z)).setPosition(P.c.x,P.c.y,P.c.z)}
const FLIP=new THREE.Matrix4().makeScale(-1,1,-1);
function syncPortals(){
 for(const V of portalVis){const P=world.portals[V.r][V.k];V.P=P;V.g.visible=!!P;if(!P)continue;
  const M=portalMatrix(P);V.M=M;V.g.matrixAutoUpdate=false;const s=.15+.85*Math.min(1,P.t*1.3);V.g.matrix.copy(M).multiply(_m4.makeScale(s,s,1));V.g.matrixWorldNeedsUpdate=true;
  const Q=world.portals[V.r][1-V.k];V.Q=Q;V.hm.uniforms.uOpen.value=Math.min(1,P.t*1.5)}
 let i=0;for(const V of portalVis){const l=pLights[i++];if(V.P){l.color.copy(V.col);l.intensity=3.5;l.position.set(V.P.c.x+V.P.n.x*.6,V.P.c.y+V.P.n.y*.6,V.P.c.z+V.P.n.z*.6)}else l.intensity=0}
}
/* ---------- kamere i pogledi ---------- */
const cams={a:new THREE.PerspectiveCamera(72,1,.03,200),b:new THREE.PerspectiveCamera(72,1,.03,200)};
for(const r of['a','b']){cams[r].rotation.order='YXZ'}
const vcam=new THREE.PerspectiveCamera(72,1,.03,200);vcam.matrixAutoUpdate=false;vcam.layers.enableAll();
const frustum=new THREE.Frustum(),_pm=new THREE.Matrix4(),_sph=new THREE.Sphere();
let views=[];// {r,x,y,w,h}
let bob={a:0,b:0},recoil={a:0,b:0};
let RT_SCALE=.75;
function applyQuality(){const q=QUAL[SET.q]||QUAL[2];R.setPixelRatio(Math.min(q.pr,devicePixelRatio||1));RT_SCALE=q.rt;
 if(sun.shadow.mapSize.x!==q.sh){sun.shadow.mapSize.set(q.sh,q.sh);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 if(q.bloom)makeComposer();if(world)layout();R.shadowMap.needsUpdate=true}
function layout(){
 const W=innerWidth,H=innerHeight,pr=R.getPixelRatio();R.setSize(W,H,false);
 if(composer){composer.setPixelRatio(pr);composer.setSize(W,H)}
 if(MODE==='local'){views=[{r:'a',x:0,y:0,w:W/2,h:H},{r:'b',x:W/2,y:0,w:W/2,h:H}]}
 else views=[{r:MODE==='online'?myR:'a',x:0,y:0,w:W,h:H}];
 $('sep').style.display=views.length>1?'block':'none';
 views.forEach((v,i)=>{const el=$('v'+i);el.style.display='block';el.style.left=v.x+'px';el.style.width=v.w+'px';$('t'+i).textContent=nm(v.r);$('t'+i).style.color=CSS[v.r][0];
  const xs=el.querySelectorAll('.xh i');xs[0].style.color=CSS[v.r][0];xs[1].style.color=CSS[v.r][1]});
 for(let i=views.length;i<2;i++)$('v'+i).style.display='none';
 const maxW=Math.max(...views.map(v=>v.w));
 for(const V of portalVis){V.rt.setSize(Math.max(64,Math.round(maxW*pr*RT_SCALE)),Math.max(64,Math.round(H*pr*RT_SCALE)))}
}
addEventListener('resize',()=>{if(world)layout()});
const eyeS={a:1.55,b:1.55},dip={a:0,b:0},fovS={a:80,b:80},sway={a:{x:0,y:0},b:{x:0,y:0}},pullT={a:0,b:0};
function camFor(r,dt){const p=world.players[r],c=cams[r];
 const sp=Math.hypot(p.v.x,p.v.z),b=Math.sin(bob[r]*1.9)*.03*Math.min(1,sp/5)*(p.on?1:0);
 const eh=p.hh-.15;eyeS[r]+=(eh-eyeS[r])*Math.min(1,dt*14);if(Math.abs(eyeS[r]-eh)>.6)eyeS[r]=eh;
 dip[r]*=Math.max(0,1-dt*8);
 c.position.set(p.p.x,p.p.y+eyeS[r]+b-dip[r],p.p.z);c.rotation.set(p.pitch,p.yaw,Math.sin(bob[r]*.95)*.004*Math.min(1,sp/5));c.updateMatrixWorld();
 const tf=SET.fov+Math.min(14,Math.max(0,Math.hypot(sp,p.v.y)-8)*.9);fovS[r]+=(tf-fovS[r])*Math.min(1,dt*5);
 // horizontalni FOV iz postavke pretvaramo u vertikalni za ekran 16:9
 c.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(fovS[r])/2)/1.6));
 c.layers.set(0);c.layers.enable(r==='a'?2:1);return c}
const _mz=new THREE.Vector3(),_cz=new THREE.Vector3();
function renderView(v,target,dt){
 const pr=R.getPixelRatio(),cam=camFor(v.r,dt);cam.aspect=v.w/v.h;cam.updateProjectionMatrix();
 const X=v.x*pr,Y=(innerHeight-v.y-v.h)*pr,Wd=v.w*pr,Hd=v.h*pr;
 const p=world.players[v.r];
 // zraka uređaja prema držanom predmetu (iz ruke ovog igrača)
 for(const r of['a','b']){const T=tethers[r],pl=world.players[r];T.visible=false;const c=pl.hold;if(!c||pl.dead)continue;
  if(r===v.r){_mz.set(.2,-.18,-1.05).applyMatrix4(cam.matrixWorld)}else chars[r].arm.children[1].userData.muzzle.getWorldPosition(_mz);
  _cz.set(c.p.x,c.p.y,c.p.z);const L=_mz.distanceTo(_cz);if(L<.05)continue;T.visible=true;T.position.copy(_mz).lerp(_cz,.5);
  _q.setFromUnitVectors(new THREE.Vector3(0,1,0),_cz.clone().sub(_mz).normalize());T.quaternion.copy(_q);T.scale.set(1+Math.sin(clock*40)*.25,L,1+Math.cos(clock*37)*.25);
  T.material.color.setHex(COL[r][pl.lastK||0])}
 // 1) prikaz kroz portale
 _pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);frustum.setFromProjectionMatrix(_pm);
 for(const V of portalVis){V.hm.uniforms.uLive.value=0;V.hm.uniforms.map.value=DUMMY}
 const live=[];
 for(const V of portalVis){if(!V.P||!V.Q)continue;const P=V.P;
  _v.set(cam.position.x-P.c.x,cam.position.y-P.c.y,cam.position.z-P.c.z);if(_v.dot(new THREE.Vector3(P.n.x,P.n.y,P.n.z))<-.05)continue;
  _sph.center.set(P.c.x,P.c.y,P.c.z);_sph.radius=1.3;if(!frustum.intersectsSphere(_sph))continue;live.push(V)}
 for(const V of live){const P=V.P,Q=V.Q;
  const Pm=portalMatrix(P),Qm=portalMatrix(Q);
  vcam.matrixWorld.copy(Qm).multiply(FLIP).multiply(Pm.invert()).multiply(cam.matrixWorld);vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert();
  vcam.projectionMatrix.copy(cam.projectionMatrix);vcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  const n=new THREE.Vector3(Q.n.x,Q.n.y,Q.n.z);R.clippingPlanes=[new THREE.Plane(n,-n.dot(new THREE.Vector3(Q.c.x,Q.c.y,Q.c.z))-.03)];
  const QV=pv(Q.owner,Q.kind);QV.g.visible=false;
  R.setRenderTarget(V.rt);R.setScissorTest(false);R.clear();R.render(scene,vcam);QV.g.visible=true;
 }
 R.clippingPlanes=[];
 for(const V of portalVis)V.hm.uniforms.map.value=V.rt.texture;
 for(const V of live){V.hm.uniforms.uLive.value=1}
 for(const V of portalVis)V.hm.uniforms.uView.value.set(X,Y,Wd,Hd);
 // 2) glavna slika
 if(target){target.viewport.set(X,Y,Wd,Hd);target.scissor.set(X,Y,Wd,Hd);target.scissorTest=true;R.setRenderTarget(target)}
 else{R.setRenderTarget(null);R.setViewport(v.x,innerHeight-v.y-v.h,v.w,v.h);R.setScissor(v.x,innerHeight-v.y-v.h,v.w,v.h);R.setScissorTest(true)}
 R.clear();R.render(scene,cam);
 // 3) uređaj u ruci (njihanje, hod, trzaj)
 if(!p.dead){
  for(const r of['a','b'])vmGun[r].visible=r===v.r;const g=vmGun[v.r],sw=sway[v.r];
  const sp=Math.hypot(p.v.x,p.v.z)*(p.on?1:0)/5,bb=bob[v.r],rc=recoil[v.r];
  sw.x*=Math.max(0,1-dt*7);sw.y*=Math.max(0,1-dt*7);
  g.position.set(.27+Math.cos(bb*.95)*.012*sp-sw.x*.02,-.25+Math.abs(Math.sin(bb*.95))*.016*sp+sw.y*.02-dip[v.r]*.3+(p.crouch?-.01:0),-.78+rc*.07);
  g.rotation.set(rc*.22+sw.y*.06,.05-sw.x*.08,sw.x*.05);
  animGun(g,p,dt,pullT[v.r]);
  vmCam.aspect=v.w/v.h;vmCam.updateProjectionMatrix();vmCam.position.set(0,0,0);vmCam.rotation.set(0,0,0);vmCam.updateMatrixWorld();
  vmScene.updateMatrixWorld();R.clearDepth();R.render(vmScene,vmCam)}
 if(target)target.scissorTest=false;else R.setScissorTest(false);
}
// zraka uređaja (tether)
const tethers={};for(const r of['a','b']){const m=new THREE.Mesh(new THREE.CylinderGeometry(.018,.03,1,8,1,true),new THREE.MeshBasicMaterial({color:COL[r][0],transparent:true,opacity:.5,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));m.visible=false;m.frustumCulled=false;m.layers.enableAll();scene.add(m);tethers[r]=m}
/* ---------- ulaz ---------- */
let MODE='solo',myR='a',state='menu',acc=0,last=performance.now(),clock=0,lvTime=0,winT=0,run={lv:0,seq:0};
const keys=new Set(),EDGE={a:{},b:{}};let mdx=0,mdy=0;
const SENS=.0022;
const holding=r=>world&&world.players[r]&&!!world.players[r].hold;
const edge=(r,k)=>{EDGE[r][k]=true};
function meR(){return MODE==='online'?myR:'a'}
addEventListener('keydown',e=>{
 if(e.target&&e.target.tagName==='INPUT')return;ac();
 if(e.code==='Escape'){if(state==='play')pause();return}
 if(e.code==='KeyF'&&state!=='play'){toggleFS();return}
 if(state==='play'&&(e.ctrlKey||e.code==='Tab')&&['KeyW','KeyS','KeyA','KeyD','Tab','KeyR'].includes(e.code))e.preventDefault();
 if(state!=='play')return;
 const c=e.code;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(c))e.preventDefault();
 if(e.repeat){keys.add(c);return}
 const me=meR();
 if(c==='Space')edge(me,'jp');if(c==='KeyE')edge(me,'gp');if(c==='KeyR')respawn(me);if(c==='KeyH')showHint(true);if(c==='KeyF')toggleFS();
 if(MODE==='local'){if(c==='Enter')edge('b','jp');if(c==='KeyP')edge('b','gp');if(c==='KeyU')edge('b',holding('b')?'th':'f0');if(c==='KeyO')edge('b',holding('b')?'gp':'f1');if(c==='Backspace')respawn('b')}
 keys.add(c)});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());
cv.addEventListener('mousedown',e=>{ac();if(state!=='play')return;
 if(document.pointerLockElement!==cv&&!isTouch){cv.requestPointerLock&&cv.requestPointerLock();return}
 const me=meR();if(holding(me))edge(me,e.button===2?'gp':'th');else edge(me,e.button===2?'f1':'f0')});
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(document.pointerLockElement===cv){const mx=Math.max(-200,Math.min(200,e.movementX)),my=Math.max(-200,Math.min(200,e.movementY));mdx+=mx;mdy+=my;const w=sway[meR()];w.x=Math.max(-1.5,Math.min(1.5,w.x+mx*.004));w.y=Math.max(-1.5,Math.min(1.5,w.y+my*.004))}});
document.addEventListener('pointerlockchange',()=>{$('clickMe').style.display=state==='play'&&document.pointerLockElement!==cv&&!isTouch?'block':'none'});
// dodir
const isTouch=matchMedia('(pointer:coarse)').matches;
let stick=null,look=null;const touchBtn={j:false};
if(isTouch){$('stick').classList.add('on');$('tcR').classList.add('on')}
$('stick').addEventListener('touchstart',e=>{e.preventDefault();ac();const t=e.changedTouches[0];stick={id:t.identifier,x0:t.clientX,y0:t.clientY,x:0,y:0};const k=$('knob');k.style.display='block';k.style.left=t.clientX+'px';k.style.top=t.clientY+'px';k.firstChild.style.transform=''},{passive:false});
$('stick').addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(stick&&t.identifier===stick.id){let dx=t.clientX-stick.x0,dy=t.clientY-stick.y0;const l=Math.hypot(dx,dy),m=50;if(l>m){dx*=m/l;dy*=m/l}stick.x=dx/m;stick.y=dy/m;$('knob').firstChild.style.transform=`translate(${dx}px,${dy}px)`}},{passive:false});
const endStick=e=>{for(const t of e.changedTouches)if(stick&&t.identifier===stick.id){stick=null;$('knob').style.display='none'}};
$('stick').addEventListener('touchend',endStick);$('stick').addEventListener('touchcancel',endStick);
cv.addEventListener('touchstart',e=>{e.preventDefault();ac();const t=e.changedTouches[0];look={id:t.identifier,x:t.clientX,y:t.clientY}},{passive:false});
cv.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches)if(look&&t.identifier===look.id){mdx+=(t.clientX-look.x)*1.6;mdy+=(t.clientY-look.y)*1.6;look.x=t.clientX;look.y=t.clientY}},{passive:false});
cv.addEventListener('touchend',()=>{look=null});
document.querySelectorAll('.tb').forEach(b=>{const k=b.dataset.k;
 b.addEventListener('touchstart',e=>{e.preventDefault();ac();b.classList.add('on');const r=meR();if(k==='j'){touchBtn.j=true;edge(r,'jp')}else if(k==='g')edge(r,'gp');else if(holding(r))edge(r,k==='f0'?'th':'gp');else edge(r,k)},{passive:false});
 const off=e=>{e.preventDefault();b.classList.remove('on');if(k==='j')touchBtn.j=false};b.addEventListener('touchend',off,{passive:false});b.addEventListener('touchcancel',off,{passive:false})});
// gamepad
const padPrev=new Map();
function pads(){try{return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean)}catch(e){return[]}}
function readPad(gp,r,I,dt){const b=i=>gp.buttons[i]&&(gp.buttons[i].pressed||gp.buttons[i].value>.4);const prev=padPrev.get(gp.index)||[],now=[];for(let i=0;i<17;i++)now[i]=!!b(i);padPrev.set(gp.index,now);const pe=i=>now[i]&&!prev[i];
 const dz=v=>Math.abs(v)<.18?0:v;const lx=dz(gp.axes[0]||0),ly=dz(gp.axes[1]||0),rx=dz(gp.axes[2]||0),ry=dz(gp.axes[3]||0);
 I.mx=(I.mx||0)+lx+(now[15]?1:0)-(now[14]?1:0);I.mz=(I.mz||0)-ly+(now[12]?1:0)-(now[13]?1:0);
 const p=world.players[r];p.yaw-=rx*Math.abs(rx)*3.2*dt;p.pitch=Math.max(-1.5,Math.min(1.5,p.pitch-ry*Math.abs(ry)*2.4*dt));
 if(now[0])I.j=true;if(pe(0))I.jp=true;if(now[1]||now[10])I.c=true;if(pe(2)||pe(3))I.gp=true;
 if(holding(r)){if(pe(7)||pe(5))I.th=true;if(pe(6)||pe(4))I.gp=true}else{if(pe(6)||pe(4))I.f0=true;if(pe(7)||pe(5))I.f1=true}if(pe(9))pause()}
function gather(dt){
 const I={a:{},b:{}},me=meR(),K=c=>keys.has(c);
 const pm=world.players[me],sn=SENS*SET.sens;pm.yaw-=mdx*sn;pm.pitch=Math.max(-1.5,Math.min(1.5,pm.pitch-mdy*sn*(SET.inv?-1:1)));mdx=mdy=0;
 I[me].mx=(K('KeyD')?1:0)-(K('KeyA')?1:0);I[me].mz=(K('KeyW')?1:0)-(K('KeyS')?1:0);I[me].j=K('Space')||touchBtn.j;I[me].c=K('ControlLeft')||K('KeyC')||(MODE!=='local'&&K('ControlRight'));I[me].walk=K('ShiftLeft')||(MODE!=='local'&&K('ShiftRight'));
 if(MODE!=='local'){I[me].mx+=(K('ArrowRight')?1:0)-(K('ArrowLeft')?1:0);I[me].mz+=(K('ArrowUp')?1:0)-(K('ArrowDown')?1:0)}
 if(stick){I[me].mx+=stick.x;I[me].mz-=stick.y}
 const ps=pads();
 if(MODE==='local'){const pb=world.players.b;I.b.mx=(K('ArrowRight')?1:0)-(K('ArrowLeft')?1:0);I.b.mz=(K('ArrowUp')?1:0)-(K('ArrowDown')?1:0);I.b.j=K('Enter');I.b.c=K('ControlRight');
  pb.yaw-=((K('KeyL')?1:0)-(K('KeyJ')?1:0))*2.6*dt;pb.pitch=Math.max(-1.5,Math.min(1.5,pb.pitch+((K('KeyI')?1:0)-(K('KeyK')?1:0))*1.8*dt));
  if(ps[0])readPad(ps[0],'b',I.b,dt);if(ps[1])readPad(ps[1],'a',I.a,dt)}
 else if(ps[0])readPad(ps[0],me,I[me],dt);
 for(const r of['a','b']){const p=world.players[r];I[r].yaw=p.yaw;I[r].pitch=p.pitch;Object.assign(I[r],EDGE[r]);EDGE[r]={}}
 return I;
}
/* ---------- tok igre ---------- */
function load(n,seq){
 lvN=n;world=new World(LV[n-1].build(new Builder()));lvTime=0;winT=0;parts.length=0;
 if(MODE==='solo'){world.players.b.dead=0;world.players.b.p.y=-100;world.players.b.remote=true;world.players.b.hidden=true}
 if(MODE==='online'){const o=myR==='a'?'b':'a';world.players[o].remote=true;run={lv:n,seq:seq!=null?seq:run.seq+1};if(myR!=='a')for(const c of world.cubes)c.remote=true;forceSend=true}
 for(const r of['a','b']){if(chars[r]){chars[r].g.removeFromParent()}chars[r]=makeChar(r)}
 for(const V of portalVis)V.g.removeFromParent();
 buildLevel();layout();resetDust();
 if(!isTouch){const kt=$('keyTip');kt.classList.remove('off');clearTimeout(kt._t);kt._t=setTimeout(()=>kt.classList.add('off'),9000)}
 state='play';ov(null);$('lvTag').style.display='block';$('lvTag').textContent=n+'. '+LV[n-1].name;showHint(true);
 R.shadowMap.needsUpdate=true;if(!isTouch&&cv.requestPointerLock)try{cv.requestPointerLock()}catch(e){}
 document.dispatchEvent(new Event('pointerlockchange'));
}
function respawn(r){if(!world)return;const p=world.players[r];if(p.remote||p.dead)return;world.kill(p,'reset')}
let hintT=0;
function showHint(on){const h=$('hint');if(!world){h.classList.add('off');return}h.textContent=LV[lvN-1].hint;h.classList.toggle('off',!on);hintT=on?10:0}
$('bHint').onclick=()=>{if(state==='play')showHint($('hint').classList.contains('off'))};
$('bReset').onclick=()=>{ac();if(state!=='play')return;if(MODE==='online'){respawn(myR);world.clearPortals(myR)}else load(lvN)};
$('bMenu').onclick=()=>pause();
function toggleFS(){const d=document,el=d.documentElement;try{if(!(d.fullscreenElement||d.webkitFullscreenElement)){const rq=el.requestFullscreen||el.webkitRequestFullscreen;if(rq){const pr=rq.call(el,{navigationUI:'hide'});if(pr&&pr.then)pr.then(()=>{if(state==='play'&&!isTouch&&cv.requestPointerLock)try{cv.requestPointerLock()}catch(e){}}).catch(()=>{})}}
 else (d.exitFullscreen||d.webkitExitFullscreen).call(d)}catch(e){}}
$('bFS').onclick=()=>{ac();toggleFS()};$('bFS2').onclick=()=>{ac();toggleFS()};
function setUI(){$('sSens').value=SET.sens;$('sFov').value=SET.fov;$('sVol').value=SET.vol;$('sInv').checked=!!SET.inv;
 $('vSens').textContent=(+SET.sens).toFixed(2);$('vFov').textContent=SET.fov+'°';$('vVol').textContent=Math.round(SET.vol*100)+'%';
 document.querySelectorAll('#sQ button').forEach(b=>b.classList.toggle('on',+b.dataset.q===SET.q))}
$('bSet').onclick=()=>{setUI();ov('setOv')};$('bSetBack').onclick=()=>ov('menu');
$('sSens').oninput=e=>{SET.sens=+e.target.value;setUI();saveSet()};$('sFov').oninput=e=>{SET.fov=+e.target.value;setUI();saveSet()};
$('sVol').oninput=e=>{SET.vol=+e.target.value;if(MASTER)MASTER.gain.value=SET.vol;setUI();saveSet()};$('sInv').onchange=e=>{SET.inv=e.target.checked;saveSet()};
document.querySelectorAll('#sQ button').forEach(b=>b.onclick=()=>{SET.q=+b.dataset.q;saveSet();setUI();applyQuality()});
function ov(id){document.querySelectorAll('.ov').forEach(o=>o.classList.toggle('show',o.id===id))}
function pause(){if(state!=='play')return;state='pause';if(document.exitPointerLock)document.exitPointerLock();$('bLocal').textContent='▶ Nastavi';$('bLocal').dataset.resume='1';ov('menu')}
function resume(){state='play';ov(null);$('bLocal').textContent='🎮 Podijeljen ekran (isti računar)';delete $('bLocal').dataset.resume;if(!isTouch&&cv.requestPointerLock)try{cv.requestPointerLock()}catch(e){}}
$('bLocal').onclick=()=>{ac();if($('bLocal').dataset.resume){resume();return}MODE='local';levelsUI()};
$('bSolo').onclick=()=>{ac();MODE='solo';levelsUI()};
$('bKeys').onclick=()=>ov('keysOv');$('bKeysBack').onclick=()=>ov('menu');$('bLvBack').onclick=()=>ov('menu');
function levelsUI(){if(EMB&&QS.get('room')&&QS.get('host')!=='1'){ov('waitOv');return}const g=$('lvGrid');g.innerHTML='';
 LV.forEach((l,i)=>{const b=document.createElement('button');b.className='lv'+(save.done.includes(i+1)?' done':'');b.innerHTML='<b>'+(i+1)+'</b><small>'+l.name+'</small>';b.onclick=()=>{ac();load(i+1)};g.appendChild(b)});ov('levels')}
$('bNext').onclick=()=>{ac();if(lvN<NLV)load(lvN+1);else levelsUI()};$('bWinLv').onclick=()=>levelsUI();$('bWinAgain').onclick=()=>load(lvN);
function finish(){state='win';SFX.win();if(document.exitPointerLock)document.exitPointerLock();
 if(!save.done.includes(lvN)){save.done.push(lvN);persist()}
 const d=world.players.a.deaths+(MODE==='solo'?0:world.players.b.deaths);
 $('winH').textContent=lvN<NLV?'Prošli ste! 🎉':'Prošli ste SVE! 💞';$('winS').textContent='Vrijeme '+Math.floor(lvTime/60)+':'+String(Math.floor(lvTime%60)).padStart(2,'0')+' · padova: '+d;
 $('bNext').style.display=lvN<NLV?'':'none';ov('win')}
/* ---------- čestice ---------- */
const NP=900,parts=[];
const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(NP*3),3));pGeo.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(NP*3),3));
const pMat=new THREE.PointsMaterial({size:.09,map:glowTex,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
const pts=new THREE.Points(pGeo,pMat);pts.frustumCulled=false;pts.layers.enableAll();scene.add(pts);
function burst(x,y,z,col,n,sp,g){const c=new THREE.Color(col);for(let i=0;i<n;i++){if(parts.length>=NP)parts.shift();const u=Math.random()*2-1,a=Math.random()*6.283,s=Math.sqrt(1-u*u),v=(.3+Math.random())*(sp||3);
 parts.push({x,y,z,vx:Math.cos(a)*s*v,vy:u*v,vz:Math.sin(a)*s*v,l:.5+Math.random()*.6,L:1.1,c,g:g==null?6:g})}}
function stepParts(dt){const P=pGeo.attributes.position.array,C=pGeo.attributes.color.array;let i=0;
 for(let j=parts.length-1;j>=0;j--){const p=parts[j];p.l-=dt;if(p.l<=0){parts.splice(j,1);continue}}
 for(const p of parts){p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const f=Math.min(1,p.l/p.L*1.5);P[i*3]=p.x;P[i*3+1]=p.y;P[i*3+2]=p.z;C[i*3]=p.c.r*f*2;C[i*3+1]=p.c.g*f*2;C[i*3+2]=p.c.b*f*2;i++}
 for(;i<NP;i++){P[i*3+1]=-999}pGeo.attributes.position.needsUpdate=true;pGeo.attributes.color.needsUpdate=true}
function streak(a,b,col){const c=new THREE.Color(col),dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=Math.hypot(dx,dy,dz),n=Math.min(70,Math.ceil(L*5));
 for(let i=0;i<n;i++){if(parts.length>=NP)parts.shift();const t=i/n;parts.push({x:a.x+dx*t,y:a.y+dy*t,z:a.z+dz*t,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,vz:(Math.random()-.5)*.3,l:.12+t*.18,L:.3,c,g:0})}}
const DN=380,dGeo=new THREE.BufferGeometry(),dPos=new Float32Array(DN*3),dVel=[];dGeo.setAttribute('position',new THREE.BufferAttribute(dPos,3));
const dust=new THREE.Points(dGeo,new THREE.PointsMaterial({size:.025,color:0xcfd8ea,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending}));dust.frustumCulled=false;dust.layers.enableAll();scene.add(dust);
function resetDust(){if(!world)return;for(let i=0;i<DN;i++){dPos[i*3]=1+Math.random()*(world.W-2);dPos[i*3+1]=1+Math.random()*(world.H-2);dPos[i*3+2]=1+Math.random()*(world.D-2);dVel[i]=[(Math.random()-.5)*.05,(Math.random()-.5)*.03,(Math.random()-.5)*.05]}dGeo.attributes.position.needsUpdate=true}
function stepDust(dt){if(!world)return;for(let i=0;i<DN;i++){const v=dVel[i];if(!v)continue;dPos[i*3]+=v[0]*dt;dPos[i*3+1]+=v[1]*dt+Math.sin(clock*.3+i)*.002;dPos[i*3+2]+=v[2]*dt;
 if(dPos[i*3]<1||dPos[i*3]>world.W-1)v[0]*=-1;if(dPos[i*3+1]<1||dPos[i*3+1]>world.H-1)v[1]*=-1;if(dPos[i*3+2]<1||dPos[i*3+2]>world.D-1)v[2]*=-1}dGeo.attributes.position.needsUpdate=true}
function flash(c){const f=$('flash');f.style.transition='none';f.style.background=c;f.style.opacity=.5;requestAnimationFrame(()=>{f.style.transition='opacity .5s';f.style.opacity=0})}
function handleEvents(){
 for(const e of world.ev){switch(e.k){
  case 'portal':{const P=e.P,c=COL[e.r][e.kind];streak(e.o,P.c,c);for(let i=0;i<40;i++){const t=(Math.random()-.5),s=(Math.random()-.5)*2;burst(P.c.x+P.r.x*t+P.u.x*s,P.c.y+P.r.y*t+P.u.y*s,P.c.z+P.r.z*t+P.u.z*s,c,1,1.5,0)}SFX.portal(e.kind);if(isMine(e.r))recoil[e.r]=1;break}
  case 'fizz':streak(e.o,e.h,COL[e.r][e.kind]);burst(e.h.x,e.h.y,e.h.z,0xc9d4e8,14,2.5);SFX.fizz();if(isMine(e.r))recoil[e.r]=1;break;
  case 'tp':SFX.tp();if(e.b.kind==='p'&&isMine(e.b.r))flash('rgba(255,255,255,.15)');break;
  case 'jump':if(isMine(e.b.r))SFX.jump();break;
  case 'land':SFX.land();if(e.b.kind==='p'){dip[e.b.r]=Math.min(.22,e.v*.012);if(e.v>14)burst(e.b.p.x,e.b.p.y-e.b.hh,e.b.p.z,0x9aa6b8,12,1.5)}break;
  case 'step':if(isMine(e.b.r))SFX.step();break;
  case 'throw':SFX.throw();if(isMine(e.b.r))recoil[e.b.r]=1.2;burst(e.c.p.x,e.c.p.y,e.c.p.z,COL[e.b.r][e.b.lastK||0],18,3,0);break;
  case 'nograb':if(isMine(e.b.r))SFX.nograb();break;
  case 'press':SFX.press();break;case 'release':SFX.release();break;case 'open':case 'close':SFX.door();break;
  case 'die':burst(e.p.x,e.p.y,e.p.z,e.why==='goo'?0x8dff4a:e.why==='laser'?0xff4030:0xffffff,60,4);SFX.die();if(isMine(e.b.r))flash(e.why==='goo'?'rgba(80,255,60,.6)':e.why==='laser'?'rgba(255,40,20,.7)':'rgba(255,255,255,.5)');break;
  case 'dissolve':burst(e.p.x,e.p.y,e.p.z,0x9fd8ff,50,2,-1);SFX.clear();break;
  case 'pad':burst(e.P.x+.5,e.P.y+.2,e.P.z+.5,0xffd24a,30,3);SFX.pad();break;
  case 'grab':SFX.grab();if(e.far)pullT[e.b.r]=.6;break;case 'drop':SFX.drop();break;
  case 'clear':SFX.clear();if(isMine(e.r))flash('rgba(110,190,255,.35)');break;
  case 'spawn':burst(e.b.p.x,e.b.p.y,e.b.p.z,COL[e.b.r][0],40,2,0);break;
 }}
 world.ev.length=0;
}
const isMine=r=>MODE==='local'||(MODE==='solo'&&r==='a')||(MODE==='online'&&r===myR);
/* ---------- osvježavanje scene ---------- */
const _q=new THREE.Quaternion();
function updateScene(dt){
 if(world.rev!==builtRev){buildVoxels();R.shadowMap.needsUpdate=true}
 syncPortals();
 for(const V of portalVis){V.hm.uniforms.uT.value=clock;V.frame.material.uniforms.uT.value=clock+V.k*1.7;
  if(V.P&&Math.random()<dt*28){const P=V.P,t=(Math.random()-.5)*1.1,u=(Math.random()<.5?-1:1)*1.04,sd=Math.random()<.5;const a=sd?t:(Math.random()<.5?-.54:.54),b=sd?u:(Math.random()-.5)*2;
   parts.push({x:P.c.x+P.r.x*a+P.u.x*b+P.n.x*.03,y:P.c.y+P.r.y*a+P.u.y*b+P.n.y*.03,z:P.c.z+P.r.z*a+P.u.z*b+P.n.z*.03,vx:P.n.x*.4,vy:P.n.y*.4+.15,vz:P.n.z*.4,l:.6,L:.6,c:V.col,g:0})}}
 if(dyn.goo)dyn.goo.uniforms.uT.value=clock;dyn.fz.uniforms.uT.value=clock;
 for(const D of dyn.doors){for(const h of D.halves){h.position[D.along]=h.userData.base+h.userData.sgn*D.d.t*D.size*.98;h.userData.lm.color.setHex(D.d.open?0x3dff8a:0xff3355)}}
 if(dyn.doors.some(D=>D.d.t>.01&&D.d.t<.99))R.shadowMap.needsUpdate=true;
 for(const B of dyn.buttons){B.plate.position.y=.14-B.b.t*.07;B.pm.color.setHex(B.b.on?0x3dff8a:0xff3355);B.pm.emissive.setHex(B.b.on?0x22ff66:0xff2244)}
 for(const P of dyn.pads){P.ar.position.y=.45+Math.sin(clock*4)*.06}
 for(const E of dyn.exit){E.beam.material.opacity=.1+.05*Math.sin(clock*3);E.ring.rotation.z=clock*.5}
 let moved=false;
 for(const C of dyn.cubes){const c=C.c;C.g.visible=!c.gone;C.g.position.set(c.p.x,c.p.y,c.p.z);
  const on=world.buttons.some(b=>b.on&&Math.abs(b.x+.5-c.p.x)<.5&&Math.abs(b.z+.5-c.p.z)<.5&&Math.abs(b.y-(c.p.y-c.hh))<.4);C.em.color.setHex(on?0x3dff8a:0x9fd8ff);
  if(c.held){C.g.rotation.y=c.held.yaw}else if(c.prism)C.g.rotation.y=c.dir;if(C.g.userData.core){C.g.userData.core.rotation.y=clock*2;C.g.userData.core.material.color.setHex(c.lit?0xffb0a0:0xff5a4a)}moved=true}
 // laseri
 const BM=world.beams||[];
 for(let i=0;i<beamPool.length;i++){const P=beamPool[i],b=BM[i];P.core.visible=P.glow.visible=!!b;if(!b)continue;
  const a=new THREE.Vector3(b.a.x,b.a.y,b.a.z),e=new THREE.Vector3(b.b.x,b.b.y,b.b.z),d=e.clone().sub(a),L=d.length();if(L<1e-4){P.core.visible=P.glow.visible=false;continue}
  const mid=a.clone().add(e).multiplyScalar(.5);_q.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  for(const m of[P.core,P.glow]){m.position.copy(mid);m.quaternion.copy(_q);m.scale.set(1,L,1)}
  P.glow.material.opacity=.32+.08*Math.sin(clock*30+i);
  if(b.k!=='portal'&&Math.random()<dt*14)burst(b.b.x-d.x*.03,b.b.y-d.y*.03,b.b.z-d.z*.03,0xff4030,2,1.5,3)}
 let li=0;for(const b of BM){if(b.k==='portal'||li>=hitLights.length)continue;const l=hitLights[li++];l.position.set(b.b.x,b.b.y,b.b.z);l.intensity=2.2+Math.random()*.6}
 for(;li<hitLights.length;li++)hitLights[li].intensity=0;
 for(const RV of dyn.recv){const on=RV.r.on;RV.m.color.setHex(on?0x3dff8a:0xff3a30)}
 for(const r of['a','b']){const p=world.players[r];if(isMine(r)&&p.heat>.05&&!p.dead){const f=$('flash');f.style.transition='none';f.style.background='radial-gradient(ellipse at center,rgba(255,40,20,0) 35%,rgba(255,40,20,.75))';f.style.opacity=Math.min(.9,p.heat*1.8);burnT=.15}}
 if(burnT>0){burnT-=dt;if(burnT<=0){$('flash').style.transition='opacity .4s';$('flash').style.opacity=0}}
 for(const r of['a','b']){const p=world.players[r],ch=chars[r];if(!ch)continue;
  ch.g.visible=!p.dead&&!p.hidden;ch.g.position.set(p.p.x,p.p.y-.85,p.p.z);ch.g.rotation.y=p.yaw;
  const sp=Math.hypot(p.v.x,p.v.z);bob[r]+=sp*dt*1.6;const sw=p.on?Math.sin(bob[r]*1.9)*Math.min(1,sp/5)*.6:.25;
  ch.legs[0].rotation.x=sw;ch.legs[1].rotation.x=-sw;ch.arm.rotation.x=-p.pitch*.9;ch.body.rotation.x=p.on?0:-.08;
  animGun(ch.arm.children[1],p,dt,pullT[r]);
  const n=nm(r);if(ch.name!==n){ch.name=n;const g=ch.lc.getContext('2d');g.clearRect(0,0,256,64);g.font='700 34px Fredoka, sans-serif';g.textAlign='center';g.lineWidth=6;g.strokeStyle='#000a';g.strokeText(n,128,44);g.fillStyle=CSS[r][0];g.fillText(n,128,44);ch.sp.material.map.needsUpdate=true}
  recoil[r]=Math.max(0,recoil[r]-dt*5);if(!p.on||sp>.1)moved=true}
 if(moved)R.shadowMap.needsUpdate=true;
 // nišan: koji portali postoje
 views.forEach((v,i)=>{const xs=$('v'+i).querySelectorAll('.xh i');xs[0].classList.toggle('on',!!world.portals[v.r][0]);xs[1].classList.toggle('on',!!world.portals[v.r][1])});
}
/* ---------- petlja ---------- */
function strip(o){const r=Object.assign({},o);delete r.jp;delete r.gp;delete r.f0;delete r.f1;delete r.th;return r}
function loop(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;clock+=dt;
 if(world&&state==='play'){
  const I=gather(dt);acc+=dt;let first=true;
  while(acc>=1/120){const In=first?I:{a:strip(I.a),b:strip(I.b)};first=false;for(const r of['a','b']){const p=world.players[r];if(In[r].f0)p.lastK=0;if(In[r].f1)p.lastK=1}
   world.step(1/120,In);acc-=1/120}
  if(first)for(const r of['a','b'])for(const k of['jp','gp','f0','f1','th'])if(I[r][k])EDGE[r][k]=true;
  netSmooth(dt);handleEvents();lvTime+=dt;
  if(hintT>0){hintT-=dt;if(hintT<=0)$('hint').classList.add('off')}
  const A=world.players.a,B=world.players.b;const done=MODE==='solo'?A.inExit&&!A.dead:A.inExit&&B.inExit&&!A.dead&&!B.dead;
  if(done){winT+=dt;if(winT>.6)finish()}else winT=0;
 }else acc=0;
 if(world&&dyn){updateScene(dt);stepParts(dt);stepDust(dt);for(const r of['a','b'])pullT[r]=Math.max(0,pullT[r]-dt);
  const useB=composer&&QUAL[SET.q]&&QUAL[SET.q].bloom;const tgt=useB?composer.readBuffer:null;
  if(tgt){tgt.scissorTest=false;tgt.viewport.set(0,0,tgt.width,tgt.height);R.setRenderTarget(tgt)}else{R.setRenderTarget(null);R.setScissorTest(false);R.setViewport(0,0,innerWidth,innerHeight)}
  R.clear();for(const v of views)renderView(v,tgt,dt);
  if(useB){R.setRenderTarget(null);composer.render(dt)}}
 netSend(now);requestAnimationFrame(loop);
}
/* ---------- online ---------- */
const NETOK=typeof BUS!=='undefined';let netOn=false,netTopic='',peer=null,lastSend=0,forceSend=false;const myId=Math.random().toString(36).slice(2,10);
const r3=v=>Math.round(v*1000)/1000,pk=P=>P?[P.c.x,P.c.y,P.c.z,P.n.x,P.n.y,P.n.z,P.u.x,P.u.y,P.u.z]:0;
function netSend(now){
 if(!netOn||MODE!=='online')return;if(!forceSend&&now-lastSend<66)return;lastSend=now;forceSend=false;
 const st={pk:3,id:myId,r:myR,run,nk:nm(myR)};
 if(world&&run.seq){const p=world.players[myR];
  Object.assign(st,{p:[r3(p.p.x),r3(p.p.y),r3(p.p.z)],v:[r3(p.v.x),r3(p.v.y),r3(p.v.z)],yw:r3(p.yaw),pt:r3(p.pitch),on:p.on?1:0,d:p.dead?1:0,ex:p.inExit?1:0,lk:p.lastK||0,
   po:world.portals[myR].map(pk),cb:world.cubes.map((c,i)=>!c.remote?[i,r3(c.p.x),r3(c.p.y),r3(c.p.z),c.gone?1:0,c.ot||0,c.held?1:0,r3(c.held?c.held.yaw:c.dir)]:null).filter(Boolean)})}
 try{BUS.pub(netTopic,st)}catch(e){}
}
function mkPortal(a,r,k){const V=PT3.V,c=V(a[0],a[1],a[2]),n=V(a[3],a[4],a[5]),u=V(a[6],a[7],a[8]),rr=PT3.cross(u,n);
 const cells=[-.5,.5].map(s=>{const q=PT3.add(PT3.add(c,n,-.5),u,s);return world.key(Math.floor(q.x),Math.floor(q.y),Math.floor(q.z))});
 return{c,n,u,r:rr,cells,owner:r,kind:k,t:0}}
function netMsg(o){if(!o||o.pk!==3||o.id===myId)return;peer={p:o,at:Date.now()};applyRemote(o);netStatus()}
function applyRemote(o){
 if(MODE!=='online'||o.r===myR||!o.run)return;const r=o.run;if(typeof r.seq!=='number'||typeof r.lv!=='number')return;
 if(r.seq>run.seq&&r.lv>=1&&r.lv<=NLV){load(r.lv,r.seq);return}
 if(r.seq!==run.seq||!world||state==='menu')return;
 const num=v=>typeof v==='number'&&isFinite(v),arr=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(num);
 const p=world.players[o.r];if(!arr(o.p,3))return;
 p.remote=true;p.np={x:o.p[0],y:o.p[1],z:o.p[2]};if(arr(o.v,3))p.v={x:o.v[0],y:o.v[1],z:o.v[2]};if(num(o.yw))p.yaw=o.yw;if(num(o.pt))p.pitch=o.pt;p.on=!!o.on;p.inExit=!!o.ex;p.lastK=o.lk?1:0;
 if(o.d&&!p.dead){p.dead=1;burst(p.p.x,p.p.y,p.p.z,0x8dff4a,40,3);SFX.die()}else if(!o.d&&p.dead){p.dead=0;p.p={...p.np}}
 if(Array.isArray(o.po))for(let k=0;k<2;k++){const a=o.po[k],cur=world.portals[o.r][k];
  if(arr(a,9)){if(!cur||cur.c.x!==a[0]||cur.c.y!==a[1]||cur.c.z!==a[2]||cur.n.x!==a[3]||cur.n.y!==a[4]||cur.n.z!==a[5]){world.setPortal(o.r,k,mkPortal(a,o.r,k));SFX.portal(k)}}
  else if(cur)world.setPortal(o.r,k,null)}
 if(Array.isArray(o.cb))for(const v of o.cb){if(!Array.isArray(v))continue;const c=world.cubes[v[0]];if(!c||!num(v[1])||!num(v[2])||!num(v[3]))continue;
  if((v[5]||0)>=(c.ot||0)&&!(c.held&&c.held.r===myR)){c.ot=v[5];c.remote=true;c.np={x:v[1],y:v[2],z:v[3]};c.rgone=!!v[4];c.rheld=!!v[6];c.locked=c.rheld;if(num(v[7]))c.dir=v[7]}}
}
function netSmooth(dt){
 if(MODE!=='online'||!world)return;const o=world.players[myR==='a'?'b':'a'];
 if(o.np){const k=Math.min(1,dt*15);o.p={x:o.p.x+(o.np.x-o.p.x)*k,y:o.p.y+(o.np.y-o.p.y)*k,z:o.p.z+(o.np.z-o.p.z)*k};if(Math.hypot(o.np.x-o.p.x,o.np.y-o.p.y,o.np.z-o.p.z)>3)o.p={...o.np}}
 for(const c of world.cubes){if(c.remote&&c.np){const k=Math.min(1,dt*15);c.p={x:c.p.x+(c.np.x-c.p.x)*k,y:c.p.y+(c.np.y-c.p.y)*k,z:c.p.z+(c.np.z-c.p.z)*k};c.gone=c.rgone?1:0;c.v={x:0,y:0,z:0}}
  if(c.held&&c.held.r===myR){c.remote=false;c.ot=Date.now()/1000}}
}
function netJoin(code){if(!NETOK)return false;try{BUS.init()}catch(e){return false}if(netOn&&netTopic)try{BUS.unsub(netTopic,netMsg)}catch(e){}
 netTopic='bashigre/v2/pt3d/'+code;BUS.sub(netTopic,netMsg);netOn=true;peer=null;return true}
setInterval(()=>{if(peer&&Date.now()-peer.at>6000){peer=null;netStatus()}},1000);
function netStatus(){const m=$('netMsg');
 if(!netOn){m.textContent='';$('bNetStart').disabled=true;return}
 if(!peer){m.textContent=(BUS.ready()?'U sobi si. ':'Spajam se na server… ')+'Čekam drugog igrača…';$('bNetStart').disabled=true;return}
 if(peer.p.r===myR){m.textContent='Oboje ste izabrali istog lika – neka jedno izabere drugog.';$('bNetStart').disabled=true;return}
 m.textContent='Spojeni ste! '+(peer.p.nk?String(peer.p.nk).slice(0,14):'Partner')+' je u sobi 💞';$('bNetStart').disabled=false}
function pick(r){myR=r;$('pickA').classList.toggle('sel',r==='a');$('pickB').classList.toggle('sel',r==='b');netStatus()}
$('pickA').onclick=()=>pick('a');$('pickB').onclick=()=>pick('b');
$('bOnline').onclick=()=>{ac();ov('online');if(!$('code').value)$('code').value=String(1000+Math.floor(Math.random()*9000));pick(myR);if(!NETOK)$('netMsg').textContent='Online nije dostupan.'};
$('bOnBack').onclick=()=>ov('menu');
$('bJoin').onclick=()=>{ac();const code=$('code').value.replace(/\D/g,'').slice(0,6);if(code.length<3){$('netMsg').textContent='Upiši kod od bar 3 broja.';return}
 if(!netJoin(code)){$('netMsg').textContent='Online nije dostupan.';return}MODE='online';run={lv:0,seq:0};netStatus()};
$('bNetStart').onclick=()=>{ac();if(MODE==='online')levelsUI()};
window.onNetState=()=>netStatus();
// kocku koju drži partner ne mogu uzeti
const _grab=World.prototype.grab;World.prototype.grab=function(p){if(MODE==='online'&&!p.hold){for(const c of this.cubes)c.locked=!!(c.remote&&c.rheld)}const r=_grab.call(this,p);if(p.hold){p.hold.remote=false}return r};
/* ---------- start ---------- */
// pozadina iza menija: prvi nivo, polagano kruženje kamere
MODE='solo';world=new World(LV[0].build(new Builder()));lvN=1;
for(const r of['a','b'])chars[r]=makeChar(r);buildLevel();layout();R.shadowMap.needsUpdate=true;
const demo={t:0};const _render=renderView;
views=[{r:'a',x:0,y:0,w:innerWidth,h:innerHeight}];
world.players.a.p={x:4.5,y:3.2,z:6.2};world.players.a.yaw=-0.9;world.players.a.pitch=-.12;
world.setPortal('a',0,world.fitPortal(world.ray({x:4,y:2.4,z:3.5},{x:-1,y:0,z:0}),'a',0,{x:-1,y:0,z:0}));
world.setPortal('a',1,world.fitPortal(world.ray({x:13,y:5.5,z:3.5},{x:1,y:0,z:0}),'a',1,{x:1,y:0,z:0}));
for(const P of world.portals.a)if(P)P.t=1;
$('loading').style.display='none';
applyQuality();
if(QS.get('lv')){const n=+QS.get('lv');MODE=QS.get('m')==='local'?'local':'solo';if(n>=1&&n<=NLV)load(n)}
// pokretanje iz sobe #Bash igara: prolaz3d.html?room=KOD&me=a|b&host=1&nick=...
if(EMB){$('bBackRoom').style.display='';$('bOnline').style.display='none';$('bLocal').style.display='none';$('bSolo').style.display='none'}
const backRoom=()=>{try{if(document.exitPointerLock)document.exitPointerLock();parent.postMessage({pm:'exit'},'*')}catch(e){}};
$('bBackRoom').onclick=backRoom;$('bWaitBack').onclick=backRoom;
if(QS.get('room')&&/^\d{3,6}$/.test(QS.get('room'))&&netJoin('r'+QS.get('room'))){
 MODE='online';myR=QS.get('me')==='b'?'b':'a';run={lv:0,seq:0};
 if(QS.get('host')==='1')levelsUI();else ov('waitOv')}
requestAnimationFrame(loop);
window.__pt3={get world(){return world},load,get state(){return state},THREE,R,finish,get mode(){return MODE}};
