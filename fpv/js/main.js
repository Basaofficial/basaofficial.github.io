// Bash FPV: let, HUD, kontrole i spajanje svijeta
import * as THREE from 'three';
import {U,SEASONS,QUAL,Post,makeSky,sunDir,rng,clamp,lerp,DEG} from './env.js';
import {L,ground,makeTerrain,makeWater,makeGrass,Mirror,paintSplat,FLATS,ROADS} from './terrain.js';
import {Forest,VAR} from './trees.js';
import {makeObjects,makeMats,makeGates,boxes,near,GH2} from './objects.js';
import {makeDrone,DRONES} from './drones.js';
const $=s=>document.querySelector(s),V3=THREE.Vector3;
const approach=(c,t,d)=>c<t?Math.min(t,c+d):Math.max(t,c-d);
const angDiff=(a,b)=>{let d=(b-a)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;return d};
const rnd=rng(11),TOUCH=matchMedia('(pointer:coarse)').matches;if(TOUCH)document.body.classList.add('touch');
const load=(p,t)=>{$('#lb').style.width=Math.round(p*100)+'%';$('#lt').textContent=t};
const breathe=()=>new Promise(r=>setTimeout(r,16));

/* ---------- postavke ---------- */
let CFG={q:'',s:'ljeto',d:'x5'};try{Object.assign(CFG,JSON.parse(localStorage.getItem('fpvGfx')||'{}'))}catch(e){}
const saveCfg=()=>{try{localStorage.setItem('fpvGfx',JSON.stringify(CFG))}catch(e){}};
if(!SEASONS[CFG.s])CFG.s='ljeto';if(!DRONES[CFG.d])CFG.d='x5';

/* ---------- renderer ---------- */
const cv=$('#c');let R;
try{R=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'});if(!R.capabilities.isWebGL2)throw 0}catch(e){$('#lt').textContent='Ovaj uređaj ili preglednik nema WebGL 2, pa se 3D prikaz ne može pokrenuti.';throw e}
if(!QUAL[CFG.q]){let g='';try{const x=R.getContext(),e=x.getExtension('WEBGL_debug_renderer_info');g=e?x.getParameter(e.UNMASKED_RENDERER_WEBGL):''}catch(e){}
 CFG.q=TOUCH?(/Adreno.*(7[3-9]\d|8\d\d)|Apple|Immortalis|Xclipse/i.test(g)?'srednja':'niska'):/RTX|RX [6-9]\d{3}|Apple M|Arc/i.test(g)?'visoka':/SwiftShader|llvmpipe|HD Graphics/i.test(g)?'niska':'srednja'}
const Q=QUAL[CFG.q];R.toneMapping=THREE.NoToneMapping;R.outputColorSpace=THREE.LinearSRGBColorSpace;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.info.autoReset=true;
const S=new THREE.Scene();S.fog=new THREE.FogExp2(0xc4dcee,.0004);const cam=new THREE.PerspectiveCamera(82,1,.05,7000),post=new Post(R);
let rs=1;function resize(){const w=innerWidth,h=innerHeight,pr=Math.min(devicePixelRatio,Q.pr)*rs;R.setPixelRatio(pr);R.setSize(w,h,false);post.size(w*pr,h*pr,Q);cam.aspect=w/h;menuView();cam.updateProjectionMatrix()}
function menuView(){if(started){cam.clearViewOffset();return}const w=innerWidth,h=innerHeight,p=$('#start .panel').getBoundingClientRect();if(w>820)cam.setViewOffset(w,h,-p.right/2,0,w,h);else cam.setViewOffset(w,h,0,(h-p.top)/2,w,h)}

/* ---------- teksture ---------- */
let started=false;
const NAMES='b_birch b_oak b_pine brick brick_n carbon carbon_n concrete concrete_n g_dirt g_grass g_moss g_moss_n g_rock g_rock_n gravel ice l_ash l_birch l_oak l_pine noise plaster plaster_n roof roof_n sky snow_n water_n wood wood_n'.split(' '),tex={};
{const TL=new THREE.TextureLoader();let n=0;await Promise.all(NAMES.map(k=>TL.loadAsync('tex/'+k+'.webp').then(t=>{t.wrapS=t.wrapT=k[0]==='l'&&k[1]==='_'?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.anisotropy=Q.aniso;t.colorSpace=/_n$|noise|sky/.test(k)?THREE.NoColorSpace:THREE.SRGBColorSpace;if(k==='sky')t.wrapT=THREE.ClampToEdgeWrapping;tex[k]=t;load(.05+.5*++n/NAMES.length,'Učitavam teksture')}))).catch(()=>{$('#lt').textContent='Teksture se nisu učitale. Provjeri internet i osvježi stranicu.';throw new Error('tex')})}

/* ---------- svijet ---------- */
load(.6,'Pravim teren');await breathe();
const sky=makeSky(tex.sky);S.add(sky);
const sun=new THREE.DirectionalLight(0xffffff,1);sun.castShadow=true;sun.shadow.mapSize.set(Q.shadow,Q.shadow);Object.assign(sun.shadow.camera,{left:-Q.shR,right:Q.shR,top:Q.shR,bottom:-Q.shR,near:1,far:700});sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;S.add(sun,sun.target);U.uShR.value=Q.shR;
makeTerrain(S,tex,Q);const water=makeWater(S,tex,Q),grass=makeGrass(S,tex,Q),mirror=Q.refl?new Mirror(R,1024,576):null;
load(.7,'Gradim selo i objekte');await breathe();
const mats=makeMats(tex),world=makeObjects(S,tex,mats),gates=makeGates(S,mats);
load(.8,'Sadim šumu');await breathe();
const woods=new Forest(S,tex,Q,R,[...world.put.map(p=>({x:p.x,z:p.z,r:p.r*.95+3})),...gates.map(g=>({x:g.m.position.x,z:g.m.position.z,r:9}))]);
const tgrid=new Map(),tkey=(i,j)=>i*10007+j;for(const t of woods.list){const k=tkey(Math.floor(t.x/20),Math.floor(t.z/20));if(!tgrid.has(k))tgrid.set(k,[]);tgrid.get(k).push(t)}
const home=new V3(0,ground(0,0)+.02,0);let GH=.03;

// pahulje oko kamere
const flakes=(()=>{const n={niska:900,srednja:2200,visoka:5000,ultra:9000}[CFG.q],p=new Float32Array(n*3),r=rng(3);for(let i=0;i<n*3;i++)p[i]=r();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:U.uT,uWind:U.uWind,uP:{value:innerHeight}},vertexShader:`uniform float uT,uP;uniform vec2 uWind;varying float a;void main(){vec3 S=vec3(34.,22.,34.),q=position*S;q+=vec3(uWind.x*uT*.55+sin(uT*.9+position.y*40.)*.5,-uT*(1.1+position.x*.7),uWind.y*uT*.55+cos(uT*.7+position.x*40.)*.5);vec3 w=mod(q-cameraPosition,S)-S*.5+cameraPosition;vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;float s=uP*.030*(.5+position.z*.8)/max(.4,-v.z);gl_PointSize=clamp(s,1.2,14.);a=smoothstep(17.,9.,length(v.xyz))*smoothstep(.3,1.2,-v.z)*min(1.,s/1.6);}`,fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.15),a*.8*smoothstep(.5,.15,d));}'});const o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=5;S.add(o);return o})();

/* ---------- sezona ---------- */
const pm=new THREE.PMREMGenerator(R);let envRT=null,ICE=false;
function setSeason(id){CFG.s=id;const s=SEASONS[id],az=s.az*DEG,el=s.el*DEG;ICE=!!s.snow;sunDir.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az));U.uSnow.value=s.snow;U.uAut.value=s.aut;U.uSunC.value.setRGB(...s.sun).multiplyScalar(2.6);
 const u=sky.material.uniforms;u.uZen.value.setRGB(...s.zen);u.uHor.value.setRGB(...s.hor);u.uFogC.value.setRGB(...s.fog);u.uCloud.value=s.cloud;S.fog.color.setRGB(...s.fog);S.fog.density=s.fogD;sun.color.setRGB(...s.sun);sun.intensity=s.sunI;
 post.fin.uniforms.uE.value=s.exp;post.fin.uniforms.uSat.value=s.sat;mats.glow.emissiveIntensity=id==='ljeto'?.0:2.2;flakes.visible=!!s.snow;
 u.uDisc.value=0;const es=new THREE.Scene();es.add(sky);const old=envRT;envRT=pm.fromScene(es,0,.1,10);S.environment=envRT.texture;S.add(sky);old&&old.dispose();u.uDisc.value=1;
 woods.bake();paintSplat([...woods.list],boxes);woods.update(cam.position,true);paintMap();
 document.querySelectorAll('#spick button').forEach(b=>b.classList.toggle('sel',b.dataset.s===id));saveCfg()}

/* ---------- dron ---------- */
let drone=null,DR=DRONES.x5,props=[];
function setDrone(id,keep){CFG.d=id;DR=DRONES[id];if(drone)S.remove(drone);drone=makeDrone(id,tex);S.add(drone);props=drone.userData.props;GH=drone.userData.gh;
 document.querySelectorAll('#dpick button').forEach(b=>b.classList.toggle('sel',b.dataset.d===id));$('#dinfo').innerHTML=`<b>${DR.n}</b><p>${DR.d}</p><div class="sp3"><span><i>Klasa</i>${DR.s}</span><span><i>Masa</i>${DR.w}</span><span><i>Maks. brzina</i>${DR.v}</span></div>`;saveCfg();if(!keep){reset();setMode(DR.mode)}}

/* ---------- state ---------- */
const MODES={C:{name:'Cine',h:4,up:2,dn:1.5,yaw:40*DEG,tilt:14*DEG,acc:2.5,wd:.03},N:{name:'Normal',h:10,up:4,dn:3,yaw:75*DEG,tilt:22*DEG,acc:5.5,wd:.05},
 S:{name:'Sport',h:16,up:5,dn:3.5,yaw:130*DEG,tilt:33*DEG,acc:10,wd:.08},F:{name:'FPV ručno',rate:520*DEG,yawR:320*DEG}};
const st={p:new V3(),v:new V3(),w:new V3(),q:new THREE.Quaternion(),yaw:0,pitch:0,roll:0,yawRate:0,cy:0,gimbal:-12*DEG,mode:'N',flying:false,auto:null,crashed:false,
 bat:100,rec:false,recT:0,motor:0,thrust:9.81,thr:0,level:true,landT:0,warn:{},forced:false,crashT:0,load:0};
const race={on:false,i:0,t:0,run:false,best:0};try{race.best=+localStorage.getItem('mdsBest')||0}catch(e){}
const wind={lvl:1,dir:rnd()*6.28,v:new V3(),gust:new V3()};
let view=0,paused=true,showGrid=false,shots=0,shotPending=false,clock=0;
const eul=new THREE.Euler(),tq=new THREE.Quaternion(),tv=new V3(),tv2=new V3(),qUp=new THREE.Quaternion();
function reset(){st.p.set(home.x,home.y+GH,home.z);st.v.set(0,0,0);st.w.set(0,0,0);st.yaw=st.cy=st.pitch=st.roll=st.yawRate=0;st.q.identity();
 Object.assign(st,{flying:false,auto:null,crashed:false,bat:100,motor:0,landT:0,warn:{},forced:false});race.on=false;race.run=false;paintGates();$('#crash').classList.remove('on')}

/* ---------- input ---------- */
const keys={},kin={thr:0,yaw:0,pit:0,rol:0};let padPrev=[];
const ax=(p,n)=>(keys[p]?1:0)-(keys[n]?1:0);
const FUN=[['thr','Gas','GAS (lijeva palica) do kraja GORE'],['yaw','Okret','OKRET (lijeva palica) do kraja DESNO'],['pit','Naprijed/nazad','PRAVAC (desna palica) do kraja NAPRIJED'],['rol','Lijevo/desno','PRAVAC (desna palica) do kraja DESNO']];
const BTN=[['takeoff','Poletanje/sletanje'],['rth','Povratak kući'],['photo','Fotografija'],['rec','Snimanje'],['view','Pogled'],['cycle','Režim leta'],['gup','Gimbal gore'],['gdn','Gimbal dole']];
const PAD_DEF=()=>({id:'',ax:{thr:{i:1,inv:true},yaw:{i:0,inv:false},pit:{i:3,inv:true},rol:{i:2,inv:false}},btn:{takeoff:0,rth:1,photo:2,rec:3,view:8,cycle:9,gup:4,gdn:5},dz:.08,cal:{}});
let PAD=PAD_DEF();try{const s=JSON.parse(localStorage.getItem('mdsPad')||'null');if(s&&s.ax&&s.btn&&s.cal)PAD=Object.assign(PAD_DEF(),s)}catch(e){}
function savePad(){try{localStorage.setItem('mdsPad',JSON.stringify(PAD))}catch(e){}}
function pads(){try{return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(p=>p&&p.connected)}catch(e){return []}}
function getPad(){const ps=pads();return ps.find(p=>p.id===PAD.id)||ps[0]||null}
function axVal(gp,a,raw){const r=gp.axes[a.i];if(r==null||isNaN(r))return 0;const c=PAD.cal[a.i]||{c:0,lo:-1,hi:1};
 let v=r>=c.c?(r-c.c)/Math.max(.05,c.hi-c.c):(r-c.c)/Math.max(.05,c.c-c.lo);v=clamp(v,-1,1);if(a.inv)v=-v;if(raw)return v;
 const d=PAD.dz;return Math.abs(v)<d?0:(v-Math.sign(v)*d)/(1-d)}
function readInput(dt){const tg={thr:ax('KeyW','KeyS'),yaw:ax('KeyD','KeyA'),pit:ax('ArrowUp','ArrowDown'),rol:ax('ArrowRight','ArrowLeft')};
 for(const k in kin)kin[k]=approach(kin[k],tg[k],dt*(tg[k]===0?7:3.5));
 const o={...kin},gp=getPad();for(const k in TS)if(Math.abs(TS[k])>Math.abs(o[k]))o[k]=TS[k];
 if(gp){for(const k in PAD.ax){const v=axVal(gp,PAD.ax[k]);if(Math.abs(v)>Math.abs(o[k]))o[k]=v}
  const b=gp.buttons.map(x=>x.pressed),B=PAD.btn;
  for(const k of ['takeoff','rth','photo','rec','view','cycle']){const i=B[k];if(i>=0&&b[i]&&!padPrev[i])act(k)}
  if(b[B.gup])st.gimbal+=dt*45*DEG;if(b[B.gdn])st.gimbal-=dt*45*DEG;padPrev=b}
 if(keys.KeyZ)st.gimbal+=dt*45*DEG;if(keys.KeyX)st.gimbal-=dt*45*DEG;st.gimbal=clamp(st.gimbal,-90*DEG,20*DEG);
 return o}
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys[e.code]=true;if(e.repeat)return;
 if(calIsOpen()){if(e.code==='Escape'||e.code==='KeyK')calClose();return}
 if(e.code==='KeyK'){calOpen();return}
 if(e.code==='Escape'){if(started)setPause(!paused);return}
 if(e.code==='Enter'&&!started&&!$('#go').disabled){start();return}
 if(paused)return;
 const a={Space:'takeoff',KeyH:'rth',KeyP:'photo',KeyR:'rec',KeyC:'view',KeyG:'race',KeyV:'wind',KeyM:'mute',KeyN:'reset',KeyF:'fs',KeyL:'level',KeyT:'grid',Digit1:'mC',Digit2:'mN',Digit3:'mS',Digit4:'mF'}[e.code];if(a)act(a)});
addEventListener('keyup',e=>{keys[e.code]=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=false});
addEventListener('wheel',e=>{if(started&&!paused)st.gimbal=clamp(st.gimbal-Math.sign(e.deltaY)*3*DEG,-90*DEG,20*DEG)},{passive:true});
addEventListener('gamepadconnected',()=>toast('Kontroler povezan'));

function setMode(m){if(st.mode===m)return;const was=st.mode;st.mode=m;
 if(m==='F'){st.q.setFromEuler(eul.set(st.pitch,st.yaw,st.roll,'YXZ'));st.w.set(0,0,0);st.auto=null}
 else if(was==='F'){eul.setFromQuaternion(st.q,'YXZ');st.yaw=st.cy=eul.y;st.pitch=eul.x;st.roll=eul.z;if(st.flying)st.v.y=Math.max(st.v.y,-2)}
 toast('Režim: '+MODES[m].name);beep(m==='F'?520:760,.08);document.querySelectorAll('#mpick button').forEach(b=>b.classList.toggle('sel',b.dataset.m===m))}
function act(a){switch(a){
 case 'takeoff':if(st.crashed)break;if(st.mode==='F'){if(!st.flying)toast('FPV: poletite gasom (W)');break}
  if(!st.flying){st.flying=true;st.auto='takeoff';toast('Automatsko poletanje');beep(880,.1)}else{st.auto=st.auto==='land'?null:'land';toast(st.auto?'Sletanje…':'Sletanje otkazano')}break;
 case 'rth':if(!st.flying||st.crashed)break;if(st.mode==='F'){toast('Povratak kući nije dostupan u FPV režimu');break}st.auto='rth';toast('Povratak kući');beep(660,.15);break;
 case 'photo':shotPending=true;break;
 case 'rec':st.rec=!st.rec;st.recT=0;beep(st.rec?990:440,.12);toast(st.rec?'Snimanje 4K započeto':'Snimak sačuvan (simulacija)');break;
 case 'view':view=(view+1)%3;toast(['Pogled: kamera drona','Pogled: iza drona','Pogled: pilot sa zemlje'][view]);break;
 case 'race':race.on=!race.on;race.i=0;race.t=0;race.run=false;gates.forEach(g=>g.prev=0);paintGates();toast(race.on?'Trka: proletite kroz zelenu kapiju':'Trka prekinuta');break;
 case 'wind':wind.lvl=(wind.lvl+1)%4;toast('Vjetar: '+['bez vjetra','slab','umeren','jak'][wind.lvl]);break;
 case 'mute':muted=!muted;toast(muted?'Zvuk isključen':'Zvuk uključen');break;
 case 'reset':reset();toast('Dron vraćen na poletnu tačku');break;
 case 'fs':try{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})}catch(e){}break;
 case 'level':st.level=!st.level;toast('FPV samoporavnanje: '+(st.level?'uključeno':'isključeno (akro)'));break;
 case 'grid':showGrid=!showGrid;break;
 case 'cycle':setMode({C:'N',N:'S',S:'F',F:'C'}[st.mode]);break;
 default:if(a[0]==='m')setMode(a[1])}}

/* ---------- physics ---------- */
function surf(x,z,y=1e9){let g=ground(x,z),water=g<0;if(water){g=0;if(ICE)water=false}if(x*x+z*z<.72)g+=.02;for(const b of near(x,z)){const dx=x-b.x,dz=z-b.z,lx=dx*b.c-dz*b.s,lz=dx*b.s+dz*b.c;if(Math.abs(lx)<b.w&&Math.abs(lz)<b.d&&b.y1>g&&b.y1<=y+.35){g=b.y1;water=false}}return{g,water}}
function crash(msg){if(st.crashed)return;st.crashed=true;st.flying=false;st.auto=null;st.rec=false;st.crashT=0;$('#cmsg').textContent=msg;noise(.5,.5);
 st.w.set((rnd()-.5)*8,(rnd()-.5)*8,(rnd()-.5)*8);if(st.mode!=='F')st.q.setFromEuler(eul.set(st.pitch,st.yaw,st.roll,'YXZ'))}
function crown(t,dy){const y=dy/t.h;if(VAR[t.v].con)return y<.09?.22:t.r*Math.pow(1-y,.82)*.72;if(VAR[t.v].bush)return t.r*.6;if(y<.3)return .24;if(ICE)return .3;const e=(y-.6)/.4;return e*e<1?t.r*Math.sqrt(1-e*e)*.74:0}
function collide(){const sp=st.v.length(),p=st.p,rad=DR===DRONES.l7?.16:.11;
 for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){const arr=tgrid.get(tkey(Math.floor(p.x/20)+di,Math.floor(p.z/20)+dj));if(!arr)continue;
  for(const t of arr){const dx=p.x-t.x,dz=p.z-t.z,dy=p.y-t.y;if(dy<0||dy>t.h||Math.abs(dx)>9||Math.abs(dz)>9)continue;const r=crown(t,dy),d=Math.hypot(dx,dz);
   if(d<r+rad){if(sp>3)return crash('Udarac u drvo pri '+sp.toFixed(1)+' m/s.');const k=(r+rad)/(d||1e-3);p.x=t.x+dx*k;p.z=t.z+dz*k;st.v.multiplyScalar(-.3)}}}
 for(const b of near(p.x,p.z)){if(p.y>b.y1-.02||p.y<b.y0-rad*.5)continue;const dx=p.x-b.x,dz=p.z-b.z;let lx=dx*b.c-dz*b.s,lz=dx*b.s+dz*b.c;const ox=b.w+rad-Math.abs(lx),oz=b.d+rad-Math.abs(lz);if(ox<0||oz<0)continue;const top=b.y1-p.y,bot=p.y-(b.y0-rad*.5);
  if(top<.3&&top<ox&&top<oz)continue;if(sp>3)return crash('Udarac u prepreku pri '+sp.toFixed(1)+' m/s.');
  if(bot<ox&&bot<oz){p.y=b.y0-rad*.5;st.v.y=-Math.abs(st.v.y)*.3;continue}if(ox<oz)lx+=Math.sign(lx)*ox;else lz+=Math.sign(lz)*oz;p.x=b.x+lx*b.c+lz*b.s;p.z=b.z-lx*b.s+lz*b.c;st.v.multiplyScalar(-.3)}
 for(const g of gates){tv.copy(p).sub(g.m.position).applyQuaternion(g.qi);if(Math.abs(tv.z)>.22)continue;const m=Math.max(Math.abs(tv.x),Math.abs(tv.y));if(m>GH2-.06&&m<GH2+.52){if(sp>3)return crash('Udarac u kapiju.');st.v.multiplyScalar(-.4)}}
 p.x=clamp(p.x,-880,880);p.z=clamp(p.z,-880,880)}
function groundContact(maxImpact){const s=surf(st.p.x,st.p.z,st.p.y);if(st.p.y>=s.g+GH)return false;
 if(s.water)return crash('Dron je pao u vodu.'),true;const imp=-st.v.y,hs=Math.hypot(st.v.x,st.v.z);st.p.y=s.g+GH;
 if(imp>maxImpact||hs>7){crash('Prejak udarac o tlo ('+Math.max(imp,hs).toFixed(1)+' m/s).');return true}st.v.y=Math.max(0,st.v.y);return true}
function stepGPS(dt,inp){const P=MODES[st.mode],s=surf(st.p.x,st.p.z,st.p.y),agl=st.p.y-s.g;
 if(!st.flying){st.v.set(0,0,0);if(inp.thr>.55&&st.bat>3){st.flying=true;st.auto=null}else{st.pitch=lerp(st.pitch,0,.2);st.roll=lerp(st.roll,0,.2);st.q.setFromEuler(eul.set(st.pitch,st.yaw,st.roll,'YXZ'));return}}
 const act=Math.abs(inp.pit)+Math.abs(inp.rol)+Math.abs(inp.yaw)+Math.abs(inp.thr)>.5;
 if((st.auto==='rth'||st.auto==='land')&&act&&!st.forced){st.auto=null;toast('Automatika prekinuta — ručno upravljanje')}
 const fx=-Math.sin(st.yaw),fz=-Math.cos(st.yaw),rx=Math.cos(st.yaw),rz=-Math.sin(st.yaw);
 let vx=(fx*inp.pit+rx*inp.rol)*P.h,vz=(fz*inp.pit+rz*inp.rol)*P.h,vy=inp.thr>0?inp.thr*P.up:inp.thr*P.dn,yr=-inp.yaw*P.yaw;
 if(st.auto==='takeoff'){vy=Math.max(vy,2);if(agl>1.2)st.auto=null}
 else if(st.auto==='land'){vx=vz=0;vy=-(agl>6?3:agl>1.5?1.2:.5)}
 else if(st.auto==='rth'){const dx=home.x-st.p.x,dz=home.z-st.p.z,d=Math.hypot(dx,dz),ty=Math.max(home.y+30,s.g+20);
  vy=clamp((ty-st.p.y)*.8,-3,4);yr=clamp(angDiff(st.yaw,Math.atan2(-dx,-dz))*2,-1.4,1.4);
  if(d>1.5&&st.p.y>ty-6){const sp=Math.min(10,d*.6);vx=dx/d*sp;vz=dz/d*sp}else{vx=vz=0;if(d<=1.5){st.auto='land';toast('Iznad poletne tačke — sletanje')}}}
 if(st.p.y-home.y>120&&vy>0){vy=0;if(!st.warn.alt){st.warn.alt=1;toast('Visinski limit 120 m')}}else if(st.p.y-home.y<110)st.warn.alt=0;
 const a=P.acc*dt;st.v.x=approach(st.v.x,vx,a);st.v.z=approach(st.v.z,vz,a);st.v.y=approach(st.v.y,vy,a*1.3);
 st.yawRate=lerp(st.yawRate,yr,1-Math.exp(-dt*8));st.yaw+=st.yawRate*dt;
 st.p.addScaledVector(st.v,dt).addScaledVector(wind.v,P.wd*dt);
 const vf=st.v.x*fx+st.v.z*fz,vr=st.v.x*rx+st.v.z*rz,df=(vx-st.v.x)*fx+(vz-st.v.z)*fz,dr=(vx-st.v.x)*rx+(vz-st.v.z)*rz;
 const pt=-clamp(vf/P.h*.75+df*.07,-1.25,1.25)*P.tilt+wind.gust.x*.01,rt=-clamp(vr/P.h*.75+dr*.07,-1.25,1.25)*P.tilt+wind.gust.z*.01;
 const k=1-Math.exp(-dt*6);st.pitch=lerp(st.pitch,pt,k);st.roll=lerp(st.roll,rt,k);st.q.setFromEuler(eul.set(st.pitch,st.yaw,st.roll,'YXZ'));
 if(groundContact(3.5)&&!st.crashed){if(vy<=0){st.landT+=dt;if(st.landT>.5&&(inp.thr<-.4||st.auto==='land')){st.flying=false;st.auto=null;st.forced=false;toast('Sletanje završeno');beep(500,.12)}}}else st.landT=0;
 st.load=.5+.3*Math.abs(st.v.y)/5+.25*Math.hypot(st.v.x,st.v.z)/16}
function stepFPV(dt,inp){const P=MODES.F;
 if(!st.flying){st.v.set(0,0,0);if(inp.thr>.3&&st.bat>1)st.flying=true;else{st.thrust=0;return}}
 const ex=x=>x*(.3+.7*x*x);tv.set(-ex(inp.pit)*DR.rate*DEG,-ex(inp.yaw)*DR.yawR*DEG,-ex(inp.rol)*DR.rate*DEG);st.w.lerp(tv,1-Math.exp(-dt*(DR===DRONES.r5?30:DR===DRONES.l7?13:20)));
 tq.setFromEuler(eul.set(st.w.x*dt,st.w.y*dt,st.w.z*dt,'XYZ'));st.q.multiply(tq).normalize();
 if(st.level&&Math.abs(inp.pit)<.05&&Math.abs(inp.rol)<.05){tv.set(0,0,-1).applyQuaternion(st.q);tq.setFromEuler(eul.set(0,Math.atan2(-tv.x,-tv.z),0,'YXZ'));st.q.slerp(tq,1-Math.exp(-dt*3.2))}
 const up=tv2.set(0,1,0).applyQuaternion(st.q);st.thrust=st.bat>0?Math.max(0,9.81*(1+inp.thr*(inp.thr>0?DR.kUp:1.35))):0;
 tv.copy(st.v).sub(wind.v);const acc=up.multiplyScalar(st.thrust).addScaledVector(tv,-DR.drag[0]-DR.drag[1]*tv.length());acc.y-=9.81;
 st.v.addScaledVector(acc,dt);st.p.addScaledVector(st.v,dt);
 if(groundContact(5.5)&&!st.crashed){tv.set(0,1,0).applyQuaternion(st.q);if(tv.y<.3)return crash('Dron je pao naopačke.');st.v.x*=.85;st.v.z*=.85;if(inp.thr<-.3){st.flying=false;st.v.set(0,0,0)}}
 eul.setFromQuaternion(st.q,'YXZ');st.yaw=eul.y;st.pitch=eul.x;st.roll=eul.z;st.load=st.thrust/(9.81*(1+DR.kUp))}
function stepCrashed(dt){st.crashT+=dt;if(st.crashT>.8)$('#crash').classList.add('on');const s=surf(st.p.x,st.p.z,st.p.y);
 if(st.p.y>s.g+GH){st.v.y-=9.81*dt;st.p.addScaledVector(st.v,dt);tq.setFromEuler(eul.set(st.w.x*dt,st.w.y*dt,st.w.z*dt));st.q.multiply(tq)}
 else{st.p.y=Math.max(st.p.y,s.g+(s.water?-.05:GH));st.v.set(0,0,0)}}
function step(dt){clock+=dt;const inp=readInput(dt);st.thr=inp.thr;
 const wt=clock*.7;wind.dir+=dt*.01;const ws=wind.lvl*3.2;wind.gust.set(Math.sin(wt*1.3)+Math.sin(wt*3.1)*.6,Math.sin(wt*2.3)*.3,Math.cos(wt*1.7)+Math.sin(wt*2.9)*.5).multiplyScalar(wind.lvl*1.2);
 wind.v.set(Math.cos(wind.dir)*ws,0,Math.sin(wind.dir)*ws).add(wind.gust);
 if(st.crashed)stepCrashed(dt);else{if(st.mode==='F'){stepFPV(dt*.5,inp);if(!st.crashed)stepFPV(dt*.5,inp)}else stepGPS(dt,inp);if(!st.crashed&&st.flying)collide()}
 st.motor=approach(st.motor,st.flying?1:0,dt*(st.flying?2:.8));
 if(st.flying){const r=100/(DR.min*60)*(st.mode==='F'?.6+.9*st.load:.8+.6*st.load)*(1+wind.lvl*.12);st.bat=Math.max(0,st.bat-r*dt);
  if(st.bat<20&&!st.warn.b20){st.warn.b20=1;toast('Baterija ispod 20%');beep(400,.3)}
  if(st.bat<10&&!st.warn.b10&&st.mode!=='F'){st.warn.b10=1;st.auto='rth';toast('Kritična baterija — povratak kući')}
  if(st.bat<4&&!st.forced&&st.mode!=='F'){st.forced=true;st.auto='land';toast('Prinudno sletanje')}}
 if(st.rec)st.recT+=dt;
 if(race.on&&!st.crashed){if(race.run)race.t+=dt;const g=gates[race.i];tv.copy(st.p).sub(g.m.position).applyQuaternion(g.qi);const side=Math.sign(tv.z)||1;
  if(g.prev&&side!==g.prev&&Math.max(Math.abs(tv.x),Math.abs(tv.y))<GH2){race.i++;race.run=true;beep(1100,.08);
   if(race.i>=gates.length){race.on=false;const t=race.t;const nb=!race.best||t<race.best;if(nb){race.best=t;try{localStorage.setItem('mdsBest',t)}catch(e){}}toast('Krug: '+fmt(t)+(nb?' — novi rekord!':' (rekord '+fmt(race.best)+')'))}
   paintGates()}g.prev=side}}
function paintGates(){gates.forEach((g,i)=>{const cur=race.on&&i===race.i,done=race.on&&i<race.i;g.led.emissive.setHex(cur?0x20ff70:done?0x222428:0xff6a10);g.led.emissiveIntensity=cur?7:done?.2:3})}
const fmt=t=>{const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(2)};

/* ---------- camera & visuals ---------- */
let orbit=.9,dragO=0;
function updateCam(dt){let fov=cam.fov,nr=.05,k=0;const z=drone.userData.size;
 if(!started){orbit+=dt*.16;drone.visible=true;const d=z*2.75,e=.36+Math.sin(orbit*.4)*.10;cam.position.set(st.p.x+Math.sin(orbit)*d*Math.cos(e),st.p.y+z*.10+d*Math.sin(e),st.p.z+Math.cos(orbit)*d*Math.cos(e));cam.lookAt(st.p.x,st.p.y+z*.10,st.p.z);fov=innerWidth<innerHeight?46:34;nr=.02}
 else if(view===0){drone.visible=false;nr=.12;
  if(st.mode==='F'&&!st.crashed){cam.position.copy(st.p).add(tv.copy(drone.userData.cam).applyQuaternion(st.q));qUp.setFromAxisAngle(tv2.set(1,0,0),drone.userData.tilt*DEG);cam.quaternion.copy(st.q).multiply(qUp);const vb=st.flying?st.load*.0016:0;cam.quaternion.multiply(tq.setFromEuler(eul.set((Math.random()-.5)*vb,(Math.random()-.5)*vb,0)));fov=104;k=.13}
  else{st.cy+=angDiff(st.cy,st.yaw)*(1-Math.exp(-dt*12));cam.position.copy(st.p).add(tv.set(0,0,-.13).applyAxisAngle(tv2.set(0,1,0),st.cy));
   const j=st.flying?wind.lvl*.0015:0;cam.quaternion.setFromEuler(eul.set(st.gimbal+Math.sin(clock*13)*j,st.cy,Math.sin(clock*9)*j*.5,'YXZ'));fov=innerWidth<innerHeight?92:72}}
 else if(view===1){drone.visible=true;const y=st.yaw,d=z*3.5,want=tv.set(st.p.x+Math.sin(y)*d,st.p.y+z*1.25,st.p.z+Math.cos(y)*d);
  if(cam.position.distanceTo(want)>9)cam.position.copy(want);else{cam.position.addScaledVector(st.v,dt*.86);cam.position.lerp(want,1-Math.exp(-dt*7))}cam.position.y=Math.max(cam.position.y,surf(cam.position.x,cam.position.z,st.p.y+.5).g+.12);
  cam.lookAt(st.p.x-Math.sin(y)*z*1.5,st.p.y+z*.25,st.p.z-Math.cos(y)*z*1.5);fov=64}
 else{drone.visible=true;cam.position.set(home.x+3,home.y+1.7,home.z+4);cam.lookAt(st.p);fov=clamp(2*Math.atan(1.4/Math.max(1,cam.position.distanceTo(st.p)))/DEG*6,6,65)}
 post.fin.uniforms.uK.value=k;if(Math.abs(fov-cam.fov)>.01||nr!==cam.near){cam.fov=fov;cam.near=nr;cam.updateProjectionMatrix()}cam.updateMatrixWorld()}
let shR=0;function shadowBox(r){if(shR===r)return;shR=r;Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r});sun.shadow.normalBias=r<3?.0008:.06;sun.shadow.bias=r<3?-.000004:-.00016;sun.shadow.camera.updateProjectionMatrix()}
const blob=new THREE.Mesh(new THREE.CircleGeometry(1,28).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{o:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform float o;void main(){gl_FragColor=vec4(0.,0.,0.,o*smoothstep(1.,.25,length(u)));}'}));S.add(blob);
const sR=new V3(),sU=new V3(),sC=new V3();
function updateVisuals(dt){drone.position.copy(st.p);if(st.mode!=='F'&&drone.userData.gimbal)drone.userData.gimbal.rotation.x=st.gimbal-st.pitch;drone.quaternion.copy(st.q);
 const idle=st.motor*(.55+.55*st.load)*DR.spin,spin=idle*165;props.forEach(p=>{const a=p.dir*spin*dt;p.g.rotation.y+=a;p.bell.rotation.y+=a;p.disc.material.opacity=clamp((st.motor-.15)*.62,0,.42);p.bl.visible=st.motor<.55});
 // sjena prati kadar u koracima jednog texela, da ne treperi
 const F=started?tv2.set(0,0,-1).applyQuaternion(cam.quaternion):tv2.set(0,0,0);sC.copy(cam.position);sC.x+=F.x*Q.shR*.55;sC.z+=F.z*Q.shR*.55;if(!started)sC.copy(st.p);const SR=started?Q.shR:.9;shadowBox(SR);const gy=ground(sC.x,sC.z);sC.y=Math.max(gy,Math.min(sC.y,gy+25));
 sR.set(sunDir.z,0,-sunDir.x).normalize();sU.crossVectors(sunDir,sR);const tx=2*SR/Q.shadow,a=Math.round(sC.dot(sR)/tx)*tx-sC.dot(sR),b=Math.round(sC.dot(sU)/tx)*tx-sC.dot(sU);sC.addScaledVector(sR,a).addScaledVector(sU,b);sun.target.position.copy(sC);sun.position.copy(sC).addScaledVector(sunDir,350);U.uShC.value.copy(sC);
 {const sf=surf(st.p.x,st.p.z,st.p.y),ag=Math.max(0,st.p.y-sf.g),z=drone.userData.size;blob.visible=started&&view!==0&&ag<14;blob.position.set(st.p.x-sunDir.x/sunDir.y*ag,sf.g+.018+ag*.004,st.p.z-sunDir.z/sunDir.y*ag);blob.scale.setScalar(z*(.62+ag*.05));blob.material.uniforms.o.value=.62/(1+ag*.35)}
 U.uT.value=(U.uT.value+dt)%3600;U.uWind.value.set(wind.v.x,wind.v.z);if(!started)U.uWind.value.set(2.2,1.2);woods.update(cam.position)}

/* ---------- HUD ---------- */
const H={mode:$('#mode'),dn:$('#dn'),st:$('#st'),rec:$('#rec'),wind:$('#wind'),bat:$('#bat'),tH:$('#tH'),tD:$('#tD'),tS:$('#tS'),tV:$('#tV'),cami:$('#cami'),gk:$('#gk'),gl:$('#gl'),thw:$('#thw'),thb:$('#thb'),hz:$('#hz'),grid:$('#grid'),gate:$('#gate'),race:$('#race'),gim:document.querySelector('.gim')};
let hudF=0;
function updateHUD(){if(++hudF%2)return;const P=MODES[st.mode];
 H.mode.textContent=P.name;H.dn.textContent=DR.n;
 H.st.textContent=st.crashed?'Oštećen':st.auto==='takeoff'?'Poletanje…':st.auto==='land'?'Sletanje…':st.auto==='rth'?'Povratak kući…':st.flying?(st.mode==='F'?(st.level?'FPV · samoporavnanje':'FPV · akro'):'U letu · GPS'):'Spremno za poletanje';
 const mm=Math.floor(st.bat*DR.min*60/100);H.bat.textContent=Math.ceil(st.bat)+'% · '+Math.floor(mm/60)+':'+String(mm%60).padStart(2,'0');H.bat.classList.toggle('low',st.bat<20);
 H.rec.classList.toggle('on',st.rec);if(st.rec){const t=Math.floor(st.recT);H.rec.textContent='REC '+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
 H.wind.textContent='Vjetar: '+['nema','slab','umeren','jak'][wind.lvl]+(wind.lvl?' '+wind.v.length().toFixed(1)+' m/s':'');
 H.tH.textContent=(st.p.y-home.y).toFixed(1);H.tD.textContent=Math.round(Math.hypot(st.p.x-home.x,st.p.z-home.z));
 const hs=Math.hypot(st.v.x,st.v.z);H.tS.textContent=st.mode==='F'?(st.v.length()*3.6).toFixed(0):hs.toFixed(1);H.tS.nextElementSibling.textContent=st.mode==='F'?'km/h':'m/s';H.tV.textContent=st.v.y.toFixed(1);
 H.cami.textContent=(st.mode==='F'&&view===0?'FPV kamera 104°':'4K · 30 fps')+' · Foto '+shots+' · '+['Kamera drona','Iza drona','Pilot'][view];
 const fpv=st.mode==='F';H.gim.style.display=fpv?'none':'';H.gk.style.top=((20-st.gimbal/DEG)/110*100)+'%';H.gl.textContent='Gimbal '+Math.round(st.gimbal/DEG)+'°';
 H.thw.style.display=fpv?'block':'none';H.thb.style.height=clamp(st.thrust/(9.81*2.45)*100,0,100)+'%';
 if(fpv&&view===0&&!st.crashed&&started){const f=innerHeight/2/Math.tan(cam.fov*DEG/2);H.hz.style.display='block';H.hz.style.transform='rotate('+(st.roll/DEG).toFixed(1)+'deg) translateY('+(Math.tan(clamp(st.pitch+drone.userData.tilt*DEG,-1.4,1.4))*f).toFixed(0)+'px)'}else H.hz.style.display='none';
 H.grid.style.display=showGrid&&view===0?'block':'none';
 if(race.on){H.race.style.display='block';H.race.textContent='Kapija '+(race.i+1)+'/'+gates.length+' · '+fmt(race.t)+(race.best?' · rekord '+fmt(race.best):'');
  tv.copy(gates[race.i].m.position).project(cam);let x=tv.x,y=tv.y;if(tv.z>1){x=-x;y=-y;const m=Math.max(Math.abs(x),Math.abs(y))||1;x/=m;y/=m}
  H.gate.style.display='block';H.gate.style.left=((clamp(x,-.94,.94)+1)/2*innerWidth)+'px';H.gate.style.top=((1-clamp(y,-.9,.9))/2*innerHeight)+'px'}else{H.race.style.display='none';H.gate.style.display='none'}
 if(hudF%6===0)drawMap()}
let toastT=0;function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2300)}

/* ---------- minimap ---------- */
const MS=600,MPX=L/MS,mapImg=document.createElement('canvas');mapImg.width=mapImg.height=MS;
function paintMap(){const x=mapImg.getContext('2d'),id=x.createImageData(MS,MS);for(let j=0;j<MS;j++)for(let i=0;i<MS;i++){const wx=-L/2+i*MPX,wz=-L/2+j*MPX,h=ground(wx,wz),k=(j*MS+i)*4,sh=clamp(1+(ground(wx+4,wz)-h+ground(wx,wz+4)-h)*.09,.6,1.35);let r,g,b;
  if(h<0){[r,g,b]=ICE?[176,204,220]:[44,110,145]}else{const t=clamp(h/160,0,1);[r,g,b]=ICE?[222,230,238]:U.uAut.value?[150+t*30,128,70]:[96+t*50,130+t*8,62+t*50];r*=sh;g*=sh;b*=sh}id.data.set([r,g,b,255],k)}
 x.putImageData(id,0,0);const P=v=>(v+L/2)/MPX;x.fillStyle=ICE?'rgba(58,84,78,.75)':U.uAut.value?'rgba(120,74,30,.7)':'rgba(34,66,30,.7)';for(const t of woods.list){x.beginPath();x.arc(P(t.x),P(t.z),1.5,0,7);x.fill()}
 x.strokeStyle='#d9cbb0';x.lineWidth=1.6;for(const r of ROADS){x.beginPath();r.forEach((p,i)=>i?x.lineTo(P(p.x),P(p.z)):x.moveTo(P(p.x),P(p.z)));x.stroke()}
 x.fillStyle='#b5543a';for(const b of boxes){if(b.w<2.2||b.d<2.2)continue;x.save();x.translate(P(b.x),P(b.z));x.rotate(-b.a);x.fillRect(-b.w/MPX,-b.d/MPX,2*b.w/MPX,2*b.d/MPX);x.restore()}}
const mc=$('#map').getContext('2d');
function drawMap(){const W=170,sc=W/300,c=mc;c.save();c.clearRect(0,0,W,W);c.beginPath();c.arc(W/2,W/2,W/2,0,7);c.clip();
 const sx=(st.p.x+L/2)/MPX-150/MPX,sz=(st.p.z+L/2)/MPX-150/MPX;c.imageSmoothingEnabled=true;c.drawImage(mapImg,sx,sz,300/MPX,300/MPX,0,0,W,W);
 const to=(x,z)=>[W/2+(x-st.p.x)*sc,W/2+(z-st.p.z)*sc];
 if(race.on)gates.forEach((g,i)=>{const[a,b]=to(g.m.position.x,g.m.position.z);c.fillStyle=i===race.i?'#35e07a':i<race.i?'#888':'#ff7a1a';c.fillRect(a-2.5,b-2.5,5,5)});
 const[hx,hz]=to(home.x,home.z);c.fillStyle='#ffc93c';c.font='bold 13px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('H',clamp(hx,8,W-8),clamp(hz,8,W-8));
 c.translate(W/2,W/2);c.rotate(-st.yaw);c.fillStyle='#fff';c.strokeStyle='#000';c.lineWidth=1.5;c.beginPath();c.moveTo(0,-9);c.lineTo(6,7);c.lineTo(0,3);c.lineTo(-6,7);c.closePath();c.stroke();c.fill();c.restore()}

/* ---------- audio ---------- */
let AC=null,mg,o1,o2,muted=false;
function audioInit(){if(AC)return;try{AC=new (window.AudioContext||window.webkitAudioContext)();const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1500;mg=AC.createGain();mg.gain.value=0;
 o1=AC.createOscillator();o1.type='sawtooth';o2=AC.createOscillator();o2.type='triangle';const g2=AC.createGain();g2.gain.value=.5;o1.connect(lp);o2.connect(g2);g2.connect(lp);lp.connect(mg);mg.connect(AC.destination);o1.start();o2.start()}catch(e){AC=null}}
function audioUpd(){if(!AC)return;const t=AC.currentTime,f=110+st.motor*(.55+.45*st.load)*240,d=view===2?1/(1+st.p.distanceTo(cam.position)*.08):view===1?.8:.55;
 o1.frequency.setTargetAtTime(f,t,.05);o2.frequency.setTargetAtTime(f*2.02,t,.05);mg.gain.setTargetAtTime(muted||paused||!started?0:st.motor*.07*d,t,.08)}
function beep(f,d){if(!AC||muted)return;try{const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;g.gain.setValueAtTime(.06,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d)}catch(e){}}
function noise(d,v){if(!AC||muted)return;try{const b=AC.createBuffer(1,AC.sampleRate*d|0,AC.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/a.length,3);
 const s=AC.createBufferSource(),g=AC.createGain();g.gain.value=v;s.buffer=b;s.connect(g);g.connect(AC.destination);s.start()}catch(e){}}

/* ---------- photos ---------- */
function takeShot(){shotPending=false;let u='';try{u=cv.toDataURL('image/jpeg',.85)}catch(e){}shots++;noise(.08,.25);
 const f=$('#flash');f.style.transition='none';f.style.opacity=.85;requestAnimationFrame(()=>{f.style.transition='';f.style.opacity=0});
 if(!u)return;const im=new Image();im.src=u;im.alt='Fotografija '+shots;im.onclick=()=>{$('#vimg').src=u;$('#viewer').classList.add('on')};const g=$('#gal');g.prepend(im);while(g.children.length>4)g.lastChild.remove();toast('Fotografija '+shots+' sačuvana u galeriji')}
$('#viewer').onclick=()=>$('#viewer').classList.remove('on');

/* ---------- controller setup ---------- */
const cal={was:false,det:null,learn:false,nAx:-1,devKey:''};
const calIsOpen=()=>$('#cal').classList.contains('on');
const opts=(n,p)=>Array.from({length:n},(_,i)=>`<option value="${i}">${p+i}</option>`).join('');
const setM=(el,v)=>{v=clamp(v,-1,1);el.style.left=(v<0?50+v*50:50)+'%';el.style.width=Math.abs(v)*50+'%'};
$('#cfun').innerHTML=FUN.map(([k,n])=>`<div class="fr"><b>${n}</b><select data-a="${k}" aria-label="Osa za ${n}">${opts(10,'Osa ')}</select><label class="ck"><input type="checkbox" data-inv="${k}">obrni</label><button class="sm" data-da="${k}">Detektuj</button><div class="mt"><i id="m_${k}"></i></div></div>`).join('');
$('#cbtn').innerHTML=BTN.map(([k,n])=>`<div class="fr fb"><b>${n}</b><select data-b="${k}" aria-label="Dugme za ${n}"><option value="-1">—</option>${opts(20,'Dugme ')}</select><button class="sm" data-db="${k}">Detektuj</button><span class="bd" id="b_${k}">pušteno</span></div>`).join('');
document.querySelectorAll('[data-a]').forEach(s=>s.onchange=()=>{PAD.ax[s.dataset.a].i=+s.value});
document.querySelectorAll('[data-inv]').forEach(c=>c.onchange=()=>{PAD.ax[c.dataset.inv].inv=c.checked});
document.querySelectorAll('[data-b]').forEach(s=>s.onchange=()=>{PAD.btn[s.dataset.b]=+s.value});
function snap(gp){return{a:[...gp.axes],b:gp.buttons.map(x=>x.pressed),t:performance.now()}}
document.querySelectorAll('[data-da]').forEach(b=>b.onclick=()=>{const gp=getPad();if(!gp)return hint('Prvo povežite kontroler.');const k=b.dataset.da;
 cal.det={t:'a',k,...snap(gp)};hint('Pomerite '+FUN.find(f=>f[0]===k)[2]+' i držite…')});
document.querySelectorAll('[data-db]').forEach(b=>b.onclick=()=>{const gp=getPad();if(!gp)return hint('Prvo povežite kontroler.');const k=b.dataset.db;
 cal.det={t:'b',k,...snap(gp)};hint('Pritisnite dugme za: '+BTN.find(f=>f[0]===k)[1]+'…')});
function hint(s){$('#chint').textContent=s}
$('#cdev').onchange=e=>{PAD.id=e.target.value;cal.nAx=-1};
$('#cdz').oninput=e=>{PAD.dz=+e.target.value;$('#cdzv').textContent=Math.round(PAD.dz*100)+'%'};
$('#ccenter').onclick=()=>{const gp=getPad();if(!gp)return hint('Prvo povežite kontroler.');gp.axes.forEach((r,i)=>{const c=PAD.cal[i]||{c:0,lo:-1,hi:1};c.c=r;c.lo=Math.min(c.lo,r-.05);c.hi=Math.max(c.hi,r+.05);PAD.cal[i]=c});hint('Centar postavljen za sve ose.')};
$('#crange').onclick=()=>{const gp=getPad();if(!gp)return hint('Prvo povežite kontroler.');cal.learn=!cal.learn;$('#crange').classList.toggle('on',cal.learn);
 if(cal.learn){gp.axes.forEach((r,i)=>{const c=PAD.cal[i]||{c:0,lo:-1,hi:1};c.c=r;c.lo=r;c.hi=r;PAD.cal[i]=c});$('#crange').textContent='Završi snimanje opsega';hint('Pustite palice da budu u centru, pa ih zavrtite do kraja u svim smjerovima, zatim kliknite „Završi”.')}
 else{for(const i in PAD.cal){const c=PAD.cal[i];if(c.hi-c.c<.2)c.hi=c.c+1;if(c.c-c.lo<.2)c.lo=c.c-1}$('#crange').textContent='Snimi opseg';hint('Opseg sačuvan.')}};
$('#cdef').onclick=()=>{PAD=PAD_DEF();cal.det=null;calSync();hint('Vraćena zadana podešavanja (standardni gamepad).')};
$('#csave').onclick=()=>calClose();
document.querySelectorAll('.calbtn').forEach(b=>b.onclick=calOpen);
function calSync(){for(const[k]of FUN){$(`[data-a="${k}"]`).value=PAD.ax[k].i;$(`[data-inv="${k}"]`).checked=PAD.ax[k].inv}
 for(const[k]of BTN)$(`[data-b="${k}"]`).value=PAD.btn[k];$('#cdz').value=PAD.dz;$('#cdzv').textContent=Math.round(PAD.dz*100)+'%';cal.devKey='';cal.nAx=-1}
function calOpen(){cal.was=started&&!paused;paused=true;$('#pause').classList.remove('on');calSync();hint('');$('#cal').classList.add('on')}
function calClose(){if(cal.learn)$('#crange').click();cal.det=null;savePad();$('#cal').classList.remove('on');if(cal.was)setPause(false);else if(started)setPause(true);toast('Podešavanja kontrolera sačuvana')}
function calUpdate(){const ps=pads(),gp=getPad(),dk=ps.map(p=>p.id).join('|');
 if(dk!==cal.devKey){cal.devKey=dk;const s=$('#cdev');s.textContent='';if(!ps.length){const o=document.createElement('option');o.textContent='Nema povezanih kontrolera';s.append(o)}
  ps.forEach(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.id;s.append(o)});if(gp)s.value=gp.id}
 $('#cpad').textContent=gp?'Povezano: '+gp.id+' · '+gp.axes.length+' osa, '+gp.buttons.length+' dugmadi'+(gp.mapping==='standard'?' · standardni raspored':''):'Kontroler nije pronađen — povežite ga i pomjerite palicu ili pritisnite dugme (pregledač ga vidi tek poslije prve akcije).';
 if(!gp)return;
 if(gp.axes.length!==cal.nAx){cal.nAx=gp.axes.length;$('#craw').innerHTML=gp.axes.length?gp.axes.map((_,i)=>`<div><span>Osa ${i}</span><div class="mt"><i></i></div><span>0.00</span></div>`).join(''):'<span class="note">Uređaj nema osa.</span>'}
 const rows=$('#craw').children;gp.axes.forEach((r,i)=>{const row=rows[i];if(!row||!row.children[1])return;setM(row.children[1].firstChild,r);row.children[2].textContent=r.toFixed(2);
  if(cal.learn){const c=PAD.cal[i];if(c){c.lo=Math.min(c.lo,r);c.hi=Math.max(c.hi,r)}}});
 for(const[k]of FUN)setM($('#m_'+k),axVal(gp,PAD.ax[k],true));
 for(const[k]of BTN){const i=PAD.btn[k],on=i>=0&&!!(gp.buttons[i]&&gp.buttons[i].pressed),el=$('#b_'+k);el.textContent=i<0?'nije dodeljeno':on?'pritisnuto':'pušteno';el.classList.toggle('on',on)}
 const d=cal.det;if(!d)return;
 if(performance.now()-d.t>10000){cal.det=null;return hint('Isteklo vrijeme — pokušajte ponovo.')}
 if(d.t==='a'){let bi=-1,bv=0;gp.axes.forEach((r,i)=>{const dv=r-(d.a[i]||0);if(Math.abs(dv)>Math.abs(bv)){bv=dv;bi=i}});
  if(Math.abs(bv)>.5){PAD.ax[d.k]={i:bi,inv:bv<0};cal.det=null;calSync();hint(FUN.find(f=>f[0]===d.k)[1]+' → Osa '+bi+(bv<0?' (obrnuto)':'')+'. Pustite palicu.')}}
 else{const i=gp.buttons.findIndex((b,i)=>b.pressed&&!d.b[i]);if(i>=0){PAD.btn[d.k]=i;cal.det=null;calSync();hint(BTN.find(f=>f[0]===d.k)[1]+' → Dugme '+i)}}}

/* ---------- flow ---------- */
function setPause(p){paused=p;$('#pause').classList.toggle('on',p);if(!p)last=performance.now()}
function start(){if(document.activeElement)document.activeElement.blur();audioInit();try{AC&&AC.resume()}catch(e){}started=true;document.body.classList.add('fly');cam.clearViewOffset();cam.position.set(st.p.x,st.p.y+1,st.p.z+2);$('#start').classList.remove('on');$('#hud').classList.remove('off');setPause(false);toast(st.mode==='F'?(TOUCH?'Lijevu palicu gurni gore za poletanje':'Drži W za poletanje'):(TOUCH?'Dodirni Poleti':'Space za automatsko poletanje'))}
$('#go').onclick=start;$('#resume').onclick=()=>setPause(false);
$('#tomenu').onclick=()=>{started=false;reset();document.body.classList.remove('fly');$('#pause').classList.remove('on');$('#start').classList.add('on');$('#hud').classList.add('off');paused=true;menuView();cam.updateProjectionMatrix()};
$('#again').onclick=()=>{reset();toast('Spremno')};
document.querySelectorAll('#mpick button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
/* ---------- meni ---------- */
$('#dpick').innerHTML=Object.entries(DRONES).map(([k,d])=>`<button data-d="${k}"><b>${d.n}</b><span>${d.s}</span></button>`).join('');
document.querySelectorAll('#dpick button').forEach(b=>b.onclick=()=>setDrone(b.dataset.d));
$('#spick').innerHTML=Object.entries(SEASONS).map(([k,d])=>`<button data-s="${k}">${d.n}</button>`).join('');
document.querySelectorAll('#spick button').forEach(b=>b.onclick=()=>{if(b.dataset.s===CFG.s)return;toastM('Mijenjam godišnje doba…');setTimeout(()=>{setSeason(b.dataset.s);toastM('')},40)});
$('#qpick').innerHTML=Object.entries(QUAL).map(([k,d])=>`<button data-q="${k}" class="${k===CFG.q?'sel':''}">${d.n}</button>`).join('');
document.querySelectorAll('#qpick button').forEach(b=>b.onclick=()=>{if(b.dataset.q===CFG.q)return;CFG.q=b.dataset.q;saveCfg();location.reload()});
function toastM(s){$('#mnote').textContent=s}
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>$(b.dataset.open).classList.add('on'));document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).classList.remove('on'));

/* ---------- palice na ekranu ---------- */
const TS={thr:0,yaw:0,pit:0,rol:0};
for(const[id,X,Y]of[['#sL','yaw','thr'],['#sR','rol','pit']]){const el=$(id),k=el.firstElementChild;let pid=null;const mv=e=>{const r=el.getBoundingClientRect(),m=r.width/2;let x=(e.clientX-r.left-m)/(m*.72),y=(e.clientY-r.top-m)/(m*.72);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}const d=v=>Math.abs(v)<.08?0:(v-Math.sign(v)*.08)/.92;TS[X]=d(x);TS[Y]=d(-y);k.style.transform=`translate(${x*m*.72}px,${y*m*.72}px)`};
 el.addEventListener('pointerdown',e=>{pid=e.pointerId;el.setPointerCapture(pid);mv(e);e.preventDefault()});el.addEventListener('pointermove',e=>{if(e.pointerId===pid)mv(e)});const up=e=>{if(e.pointerId!==pid)return;pid=null;TS[X]=TS[Y]=0;k.style.transform=''};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
document.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.act==='pause'){setPause(true);return}if(!paused)act(b.dataset.act)}));

load(.93,'Još malo');await breathe();
setDrone(CFG.d);setSeason(CFG.s);addEventListener('resize',resize);resize();
let last=performance.now(),fa=16,fn=0;const hideR=[water,flakes];if(grass)hideR.push(grass);
function render(){if(mirror&&U.uImp)mirror.render(S,cam,water,[...hideR,drone,blob]);post.render(S,cam)}
function frame(t){requestAnimationFrame(frame);const raw=t-last,dt=Math.min(.05,raw/1000);last=t;
 if(started&&!paused)step(dt);updateVisuals(dt);updateCam(dt);render();if(shotPending)takeShot();if(started)updateHUD();if(calIsOpen())calUpdate();audioUpd();
 // rezolucija se sama prilagođava da slika ostane tečna
 if(raw<200&&!document.hidden){fa+=(raw-fa)*.05;if(++fn>75){fn=0;if(fa>24&&rs>.55){rs=Math.max(.55,rs*.86);resize()}else if(fa<13.5&&rs<1){rs=Math.min(1,rs*1.1);resize()}}}}
if(location.hash==='#test')window.BF={st,cam,R,S,step,updateVisuals,updateCam,render,setSeason,setDrone,start,woods,THREE,home,ground,sky,post,sun,U,gates,surf,collide,crash,act,setMode,get view(){return view},set view(v){view=v},keys,race};else requestAnimationFrame(frame);
$('#load').classList.add('done');const go=$('#go');go.disabled=false;go.textContent='Poleti';document.body.classList.add('ready');resize();
