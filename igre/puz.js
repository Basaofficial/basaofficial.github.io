// #Bash igre – Slagalica: zajedno slažete istu sliku (co-op, 1–5 igrača)
'use strict';
const PZ_DEF={img:-1,n:48,ghost:1};
const PZ_SIZES={12:[4,3],24:[6,4],48:[8,6],96:[12,8],150:[15,10]};
// sto oko slike: vodoravan (računar, telefon položeno) ili uspravan (telefon) – bira se po ekranu domaćina
let PZ_TW=PZ_W*1.9,PZ_TH=PZ_H*1.9,PZ_BX=(PZ_TW-PZ_W)/2,PZ_BY=(PZ_TH-PZ_H)/2;
function pzTable(tw,th){PZ_TW=tw||PZ_W*1.9;PZ_TH=th||PZ_H*1.9;PZ_BX=(PZ_TW-PZ_W)/2;PZ_BY=(PZ_TH-PZ_H)/2}
const PZ_COLS=['#7cff01','#ff4fa3','#36c5ff','#ffb020','#b388ff','#ff5a3c'];
const PZ_PHOTO={};          // key -> canvas 1500×1000 (tvoja slika)
const PZ_PH_IN={};          // key -> {n,parts,last}
function pzOnline(id){const p=App.lobby&&App.lobby.players[id];return id===App.me.id||!!(p&&p.online)}
function pzName(id){const p=App.lobby&&App.lobby.players[id];return p?p.nick:'?'}
function pzImgName(v){return v.img==='p'?'📷 Vaša slika':(PZ_IMGS[v.img]?PZ_IMGS[v.img].e+' '+PZ_IMGS[v.img].n:'Slika')}

// ================= HOST =================
function pzStop(){clearTimeout(App.H&&App.H.pzT)}
function pzStart(next){
 const lb=App.lobby,cfg=Object.assign({},PZ_DEF,lb.pz);let img=cfg.img;
 if(img==='p'&&!(App.pzPhoto&&App.pzPhoto.key===cfg.pk)){img=-1;toast('📷 Tvoja slika nije učitana – biram nasumičnu')}
 if(img===-1||next){const used=LS.get('pz_used',[]);let pool=PZ_IMGS.map((_,i)=>i).filter(i=>!used.includes(i));if(!pool.length)pool=PZ_IMGS.map((_,i)=>i);
  if(next&&App.pz&&App.pz.img!=='p'){const f=pool.filter(i=>i!==App.pz.img);if(f.length)pool=f}img=pool[Math.floor(Math.random()*pool.length)];LS.set('pz_used',[...used,img].slice(-Math.floor(PZ_IMGS.length*.7)))}
 else if(img!=='p')img=Math.max(0,Math.min(PZ_IMGS.length-1,img|0));
 const [cols,rows]=PZ_SIZES[cfg.n]||PZ_SIZES[48];const N=cols*rows,cw=PZ_W/cols,ch=PZ_H/rows;
 const tw=PZ_W*2,th=PZ_H*1.6;pzTable(tw,th);
 const s={id:(Date.now()%1e9)+Math.floor(Math.random()*1000),img,key:img==='p'?App.pzPhoto.key:null,cols,rows,tw,th,g:[],off:{},hold:{},ht:{},z:[],t0:Date.now(),done:0,tDone:0,by:{},order:Object.keys(lb.players).filter(pzOnline)};
 // rasporedi dijelove oko slike (mreža slobodnih mjesta + malo nasumično)
 const sx=cw*1.12,sy=ch*1.12,slots=[];
 for(let y=10;y+ch<PZ_TH-10;y+=sy)for(let x=10;x+cw<PZ_TW-10;x+=sx){if(x+cw>PZ_BX-cw*.15&&x<PZ_BX+PZ_W+cw*.15&&y+ch>PZ_BY-ch*.15&&y<PZ_BY+PZ_H+ch*.15)continue;slots.push([x,y])}
 const sl=shuffle(slots);
 for(let i=0;i<N;i++){const c=i%cols,r=(i/cols)|0;const p=sl[i%sl.length];const jx=(Math.random()-.5)*(sx-cw),jy=(Math.random()-.5)*(sy-ch);
  s.g.push(i);s.off[i]=[Math.round(p[0]+jx-(PZ_BX+c*cw)),Math.round(p[1]+jy-(PZ_BY+r*ch)),0];s.z.push(i)}
 s.order.forEach(id=>s.by[id]=0);
 App.pz=s;wake();sysAll(`🧩 Slagalica počinje: ${pzImgName(s)} · ${N} dijelova`);
 if(img==='p')App.conns.forEach((c,id)=>pzSendPhoto(id));
 pzBroadcast();
}
function pzView(){const s=App.pz;if(!s)return null;return {id:s.id,img:s.img,key:s.key,cols:s.cols,rows:s.rows,tw:s.tw,th:s.th,g:s.g,off:s.off,hold:s.hold,z:s.z,t0:s.t0,done:s.done,tDone:s.tDone,by:s.by,order:s.order,ev:s.ev||null,now:Date.now()}}
function pzBroadcast(){const v=pzView();if(!v)return;bcast({t:'pz',s:v});pzOnView(JSON.parse(JSON.stringify(v)))}
function pzOnJoin(id){const s=App.pz;if(!s)return;if(!s.order.includes(id)){s.order.push(id);s.by[id]=s.by[id]||0;sysAll(`👋 ${pzName(id)} slaže s vama`)}
 if(s.img==='p')pzSendPhoto(id);sendTo(id,{t:'pz',s:pzView()});pzBroadcast()}
function pzOnLeave(id){const s=App.pz;if(!s)return;let ch=false;for(const g in s.hold)if(s.hold[g]===id){delete s.hold[g];ch=true}if(ch)pzBroadcast()}
function pzMembers(s,g){const out=[];for(let i=0;i<s.g.length;i++)if(s.g[i]===g)out.push(i);return out}
function pzHostAction(id,d){
 const s=App.pz;if(!s)return;
 if(d.t==='pz_phneed'){if(s.img==='p'&&Array.isArray(d.miss))pzSendPhoto(id,d.miss.slice(0,60));else if(s.img==='p')pzSendPhoto(id);return}
 if(d.t==='pz_next'){if(id===App.lobby.host&&s.done)pzStart(true);return}
 if(s.done)return;
 const g=d.g|0,o=s.off[g],now=Date.now();
 const deny=()=>{if(id===App.me.id)pzDeny(g);else sendTo(id,{t:'pz_deny',g})};
 if(!o){deny();return}
 if(d.t==='pz_grab'){if(o[2]){deny();return}const h=s.hold[g];if(h&&h!==id&&now-(s.ht[g]||0)<7000&&pzOnline(h)){deny();return}
  s.hold[g]=id;s.ht[g]=now;s.z=s.z.filter(x=>x!==g);s.z.push(g);bcast({t:'pz_hold',g,by:id},id);if(id!==App.me.id)pzApplyHold(g,id);return}
 const x=Math.max(-PZ_TW,Math.min(PZ_TW,+d.x||0)),y=Math.max(-PZ_TH,Math.min(PZ_TH,+d.y||0));
 if(d.t==='pz_mv'){if(s.hold[g]!==id||o[2])return;o[0]=x;o[1]=y;s.ht[g]=now;const m={t:'pz_mv',g,x,y,by:id};bcast(m,id);if(id!==App.me.id)pzApplyMv(m);return}
 if(d.t==='pz_drop'){if(o[2])return;if(s.hold[g]&&s.hold[g]!==id)return;o[0]=x;o[1]=y;delete s.hold[g];delete s.ht[g];pzSnap(s,g,id,+d.tl||0);pzBroadcast();saveGame();return}
}
function pzSnap(s,g,by,tl){
 const cw=PZ_W/s.cols,ch=PZ_H/s.rows,m=Math.min(cw,ch),tol=Math.min(m*.45,Math.max(m*.26,tl||0)),lockedBefore=s.g.filter(x=>s.off[x][2]).length;let joined=false;
 for(let guard=0;guard<500;guard++){let hit=-1;const mem=pzMembers(s,g),a=s.off[g];
  for(const p of mem){const c=p%s.cols,r=(p/s.cols)|0;for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const cc=c+dc,rr=r+dr;if(cc<0||rr<0||cc>=s.cols||rr>=s.rows)continue;
    const q=rr*s.cols+cc,gq=s.g[q];if(gq===g)continue;const b=s.off[gq];if(Math.hypot(a[0]-b[0],a[1]-b[1])<tol){hit=gq;break}}if(hit>=0)break}
  if(hit<0)break;
  // spoji: ovaj komad preuzima položaj grupe na koju je spušten
  const keep=Math.min(hit,g),gone=keep===hit?g:hit,ko=s.off[hit].slice();
  for(let i=0;i<s.g.length;i++)if(s.g[i]===gone||s.g[i]===keep)s.g[i]=keep;
  s.off[keep]=ko;delete s.off[gone];delete s.hold[gone];delete s.ht[gone];s.z=s.z.filter(x=>x!==gone&&x!==keep);s.z.push(keep);g=keep;joined=true}
 const o=s.off[g];if(!o[2]&&Math.hypot(o[0],o[1])<tol){o[0]=0;o[1]=0;o[2]=1}
 if(o[2])s.z=s.z.filter(x=>x!==g);
 const lockedNow=s.g.filter(x=>s.off[x][2]).length,gain=lockedNow-lockedBefore;
 if(gain>0)s.by[by]=(s.by[by]|0)+gain;
 s.ev={k:o[2]?'lock':joined?'join':'',by,n:Math.max(0,gain),g};
 if(lockedNow===s.g.length&&!s.done){s.done=1;s.tDone=Date.now();const t=pzFmt(s.tDone-s.t0);sysAll(`🎉 Slika je složena za ${t}!`)}
}
// ---------- tvoja slika: slanje u komadićima ----------
const PZ_CHUNK=9000;
function pzSendPhoto(to,only){const ph=App.pzPhoto;if(!ph)return;const n=Math.ceil(ph.data.length/PZ_CHUNK);
 for(let i=0;i<n;i++){if(only&&!only.includes(i))continue;sendTo(to,{t:'pz_ph',k:ph.key,i,n,d:ph.data.slice(i*PZ_CHUNK,(i+1)*PZ_CHUNK)})}}
function pzLoadPhoto(file){if(!file)return;if(!/^image\//.test(file.type)){toast('To nije slika 🙂');return}
 const url=URL.createObjectURL(file),im=new Image();im.onload=()=>{URL.revokeObjectURL(url);
  const enc=(w,q)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=Math.round(w*PZ_H/PZ_W);const c=cv.getContext('2d');const ar=PZ_W/PZ_H,iar=im.width/im.height;
   let sw=im.width,sh=im.height,sx=0,sy=0;if(iar>ar){sw=im.height*ar;sx=(im.width-sw)/2}else{sh=im.width/ar;sy=(im.height-sh)/2}c.drawImage(im,sx,sy,sw,sh,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',q)};
  let data=enc(1200,.72);if(data.length>170000)data=enc(1050,.62);if(data.length>170000)data=enc(900,.55);
  const key=uid();pzPhotoFromData(key,data,()=>{App.pzPhoto={key,data};if(App.lobby){App.lobby.pz=Object.assign({},PZ_DEF,App.lobby.pz,{img:'p',pk:key});lobbyChanged()}toast('📷 Slika spremna – kreni!')})};
 im.onerror=()=>{URL.revokeObjectURL(url);toast('Ne mogu otvoriti tu sliku')};im.src=url}
function pzPhotoFromData(key,data,cb){const im=new Image();im.onload=()=>{const cv=document.createElement('canvas');cv.width=PZ_W;cv.height=PZ_H;cv.getContext('2d').drawImage(im,0,0,PZ_W,PZ_H);PZ_PHOTO[key]=cv;cb&&cb()};im.src=data}

// ================= CLIENT =================
const PZ={v:null,spr:null,sprKey:'',cam:{s:1,x:0,y:0},fit:1,ptr:new Map(),drag:null,pan:null,pinch:null,disp:{},sent:0,raf:0,ghost:true,prev:false,lastEv:'',dirty:true,shake:0,fx:[]};
const pzCv=$('#pzCv'),pzCx=pzCv.getContext('2d');
function pzOnMsg(d){
 if(d.t==='pz'){if(d.s)pzOnView(d.s)}
 else if(d.t==='pz_mv')pzApplyMv(d);
 else if(d.t==='pz_hold')pzApplyHold(d.g,d.by);
 else if(d.t==='pz_deny')pzDeny(d.g);
 else if(d.t==='pz_ph'){const k=String(d.k||'');if(PZ_PHOTO[k])return;const b=PZ_PH_IN[k]||(PZ_PH_IN[k]={n:d.n|0,parts:[],last:0});b.parts[d.i|0]=String(d.d||'');b.last=Date.now();
  let ok=b.n>0;for(let i=0;i<b.n;i++)if(b.parts[i]==null){ok=false;break}
  if(ok){pzPhotoFromData(k,b.parts.join(''),()=>{delete PZ_PH_IN[k];PZ.sprKey='';PZ.dirty=true});}
  else{clearTimeout(b.t);b.t=setTimeout(()=>pzNeed(k),2500)}}
}
function pzNeed(k){const b=PZ_PH_IN[k];if(!b||PZ_PHOTO[k])return;const miss=[];for(let i=0;i<b.n;i++)if(b.parts[i]==null)miss.push(i);if(miss.length)act('pz_phneed',{k,miss});clearTimeout(b.t);b.t=setTimeout(()=>pzNeed(k),4000)}
function pzOnView(v){
 const prev=PZ.v;v._recv=Date.now();v._skew=Date.now()-(v.now||Date.now());
 // moj komad koji upravo vučem ostaje kod mene
 if(PZ.drag&&v.off[PZ.drag.g]&&!v.off[PZ.drag.g][2]){v.off[PZ.drag.g]=[PZ.drag.x,PZ.drag.y,0]}else if(PZ.drag)PZ.drag=null;
 pzTable(v.tw,v.th);PZ.v=v;App.pzv=v;
 if(!onScreen('sPuz')){hideWin();showScreen('sPuz');renderChat();requestAnimationFrame(()=>{pzResize();pzFitCam()});pzLoop()}
 if(!prev||prev.id!==v.id){PZ.disp={};PZ.sprKey='';PZ.drag=null;$('#pzDone').classList.remove('on');requestAnimationFrame(()=>{pzResize();pzFitCam()});
  if(v.img==='p'&&!PZ_PHOTO[v.key]){PZ_PH_IN[v.key]=PZ_PH_IN[v.key]||{n:0,parts:[],last:0};setTimeout(()=>pzNeed(v.key),3500)}}
 // efekti: zvuk kad neko spoji / zaključa dio
 const ev=v.ev;if(ev&&prev&&prev.id===v.id){const key=v.id+':'+JSON.stringify(ev)+':'+v.g.filter(x=>v.off[x]&&v.off[x][2]).length;if(key!==PZ.lastEv){PZ.lastEv=key;
  if(ev.k==='lock'){tone(880,.09,'triangle',.12);setTimeout(()=>tone(1320,.12,'triangle',.1),80);vib(25);PZ.fx.push({g:ev.g,t:performance.now()})}else if(ev.k==='join'){tone(620,.07,'sine',.1);vib(12)}}}
 if(v.done&&!(prev&&prev.done&&prev.id===v.id)){sfx.win&&sfx.win();vib([60,40,60]);setTimeout(()=>pzDoneShow(),700)}
 if(!v.done)$('#pzDone').classList.remove('on');
 pzHud();PZ.dirty=true;
}
function pzApplyMv(d){const v=PZ.v;if(!v||!v.off[d.g])return;if(PZ.drag&&PZ.drag.g===d.g)return;v.off[d.g]=[+d.x,+d.y,0];v.hold[d.g]=d.by;PZ.dirty=true}
function pzApplyHold(g,by){const v=PZ.v;if(!v||!v.off[g])return;v.hold[g]=by;v.z=v.z.filter(x=>x!==g);v.z.push(g);if(PZ.drag&&PZ.drag.g===g&&by!==App.me.id)pzDeny(g);PZ.dirty=true}
function pzDeny(g){if(PZ.drag&&PZ.drag.g===g){const v=PZ.v;if(v&&v.off[g])v.off[g]=[PZ.drag.ox,PZ.drag.oy,0];PZ.drag=null;const h=v&&v.hold[g];toast(h&&h!==App.me.id?`✋ To trenutno drži ${pzName(h)}`:'✋ Taj dio je zauzet');PZ.dirty=true}}
function pzResetUI(){if(PZ.v)pzFs(false);PZ.fsTried=0;$('#sPuz').classList.remove('rot');$('#sPuz').style.width='';$('#sPuz').style.height='';PZ.v=null;App.pzv=null;PZ.drag=null;PZ.pan=null;PZ.pinch=null;PZ.ptr.clear();cancelAnimationFrame(PZ.raf);PZ.raf=0;$('#pzDone').classList.remove('on');$('#pzChat').innerHTML='';PZ.feedInit=0}
function pzFmt(ms){const s=Math.max(0,Math.floor(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

// ---------- dijelovi (oblik s ispupčenjima) ----------
function pzEdges(v){const R=pzRng(v.id*31+7),H=[],V=[];
 for(let r=0;r<=v.rows;r++){H[r]=[];for(let c=0;c<v.cols;c++)H[r][c]=r===0||r===v.rows?null:{s:R()<.5?1:-1,o:(R()-.5)*.1,k:.9+R()*.2}}
 for(let r=0;r<v.rows;r++){V[r]=[];for(let c=0;c<=v.cols;c++)V[r][c]=c===0||c===v.cols?null:{s:R()<.5?1:-1,o:(R()-.5)*.1,k:.9+R()*.2}}
 return {H,V}}
const PZ_TAB=[[0,0],[.35,0],[[.42,0],[.40,.10],[.37,.15]],[[.30,.28],[.42,.34],[.50,.34]],[[.58,.34],[.70,.28],[.63,.15]],[[.60,.10],[.58,0],[.65,0]],[1,0]];
function pzEdgePts(ax,ay,bx,by,e,m){
 const L=Math.hypot(bx-ax,by-ay),ux=(bx-ax)/L,uy=(by-ay)/L;if(!e)return [[ax,ay],[bx,by]];
 const nx=-uy*e.s,ny=ux*e.s,M=m*e.k,ctr=L/2+e.o*m;
 const P=(x,y)=>{const a=ctr+(x-.5)*M;return [ax+ux*a+nx*y*M,ay+uy*a+ny*y*M]};
 const out=[[ax,ay],P(.35,0)];let cur=[.35,0];
 for(let k=2;k<6;k++){const [c1,c2,p]=PZ_TAB[k];for(let t=1;t<=8;t++){const T=t/8,mt=1-T;
   const x=mt*mt*mt*cur[0]+3*mt*mt*T*c1[0]+3*mt*T*T*c2[0]+T*T*T*p[0],y=mt*mt*mt*cur[1]+3*mt*mt*T*c1[1]+3*mt*T*T*c2[1]+T*T*T*p[1];out.push(P(x,y))}cur=p}
 out.push([bx,by]);return out}
function pzOutline(v,E,i){const cw=PZ_W/v.cols,ch=PZ_H/v.rows,c=i%v.cols,r=(i/v.cols)|0,m=Math.min(cw,ch),x0=c*cw,y0=r*ch,x1=x0+cw,y1=y0+ch;
 const top=pzEdgePts(x0,y0,x1,y0,E.H[r][c],m),right=pzEdgePts(x1,y0,x1,y1,E.V[r][c+1],m),
  bot=pzEdgePts(x0,y1,x1,y1,E.H[r+1][c],m).reverse(),left=pzEdgePts(x0,y0,x0,y1,E.V[r][c],m).reverse();
 return [...top,...right.slice(1),...bot.slice(1),...left.slice(1)]}
function pzImg(v){return v.img==='p'?PZ_PHOTO[v.key]:pzPaint(v.img)}
function pzBuild(v){
 const img=pzImg(v),key=v.id+':'+(img?1:0);if(PZ.sprKey===key&&PZ.spr)return;PZ.sprKey=key;
 const E=pzEdges(v),cw=PZ_W/v.cols,ch=PZ_H/v.rows,pad=Math.ceil(Math.min(cw,ch)*.4)+4;PZ.pad=pad;PZ.cw=cw;PZ.ch=ch;
 PZ.spr=[];PZ.paths=[];
 for(let i=0;i<v.cols*v.rows;i++){const c=i%v.cols,r=(i/v.cols)|0,pts=pzOutline(v,E,i);
  const cv=document.createElement('canvas');cv.width=Math.ceil(cw+2*pad);cv.height=Math.ceil(ch+2*pad);const x=cv.getContext('2d');
  x.translate(pad-c*cw,pad-r*ch);const path=new Path2D();path.moveTo(pts[0][0],pts[0][1]);for(let k=1;k<pts.length;k++)path.lineTo(pts[k][0],pts[k][1]);path.closePath();
  x.save();x.clip(path);if(img)x.drawImage(img,0,0);else{x.fillStyle='#3a3a44';x.fillRect(c*cw-pad,r*ch-pad,cw+2*pad,ch+2*pad)}
  x.lineWidth=5;x.strokeStyle='rgba(255,255,255,.28)';x.translate(-1.2,-1.2);x.stroke(path);x.translate(2.4,2.4);x.strokeStyle='rgba(0,0,0,.35)';x.stroke(path);x.restore();
  x.lineWidth=1.4;x.strokeStyle='rgba(0,0,0,.55)';x.stroke(path);
  PZ.spr.push(cv);PZ.paths.push(path)}
 // zasjenjena verzija za "duh" slike na ploči
 PZ.ghostCv=null;if(img){const g=document.createElement('canvas');g.width=PZ_W/2;g.height=PZ_H/2;const x=g.getContext('2d');x.filter='grayscale(.6)';x.drawImage(img,0,0,g.width,g.height);PZ.ghostCv=g}
}

// ---------- kamera: sto stoji mirno (pomjera se samo zum sa dva prsta) ----------
// telefon uspravno: cijela igra se okrene vodoravno (CSS), dodir se preračuna
function pzOrient(){const el=$('#sPuz');const rot=innerHeight>innerWidth;PZ.rot=rot;el.classList.toggle('rot',rot);
 if(rot){el.style.width=innerHeight+'px';el.style.height=innerWidth+'px'}else{el.style.width='';el.style.height=''}}
function pzResize(){pzOrient();const el=$('#sPuz');const w=el.clientWidth,h=el.clientHeight;if(!w)return;const dpr=Math.min(2,window.devicePixelRatio||1);PZ.dpr=dpr;
 const W=Math.round(w*dpr),H=Math.round(h*dpr);if(pzCv.width!==W||pzCv.height!==H){pzCv.width=W;pzCv.height=H}PZ.vw=w;PZ.vh=h;PZ.dirty=true}
function pzFitCam(){if(!PZ.vw)pzResize();const top=50,W=PZ.vw-8,H=PZ.vh-top-6;const s=Math.min(W/PZ_TW,H/PZ_TH);PZ.fit=s;
 PZ.cam={s,x:4+W/2-(PZ_TW/2)*s,y:top+H/2-(PZ_TH/2)*s};PZ.dirty=true;pzZoomUI()}
function pzToWorld(px,py){const c=PZ.cam;return [(px-c.x)/c.s,(py-c.y)/c.s]}
function pzZoomAt(px,py,f){const c=PZ.cam,ns=Math.max(PZ.fit,Math.min(PZ.fit*5,c.s*f));const [wx,wy]=pzToWorld(px,py);c.s=ns;c.x=px-wx*ns;c.y=py-wy*ns;pzClampCam();PZ.dirty=true;pzZoomUI()}
function pzClampCam(){const c=PZ.cam;if(c.s<=PZ.fit*1.01){const s=c.s;pzFitCam();return}const W=PZ.vw,H=PZ.vh,tw=PZ_TW*c.s,th=PZ_TH*c.s;
 c.x=Math.min(0,Math.max(W-tw,c.x));c.y=Math.min(50,Math.max(H-th,c.y))}
function pzZoomUI(){const b=$('#pzFit');if(b)b.style.display=PZ.cam.s>PZ.fit*1.02?'':'none'}
// preko cijelog ekrana + vodoravno (Android/računar; iPhone: okrenemo sami)
if(!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen))$('#pzFsB').style.display='none';
const pzFsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
function pzFs(on){const d=document,el=d.documentElement;
 if(on===false||(on==null&&pzFsEl())){if(pzFsEl()){try{screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock()}catch(_){}try{(d.exitFullscreen||d.webkitExitFullscreen).call(d)}catch(_){}}return}
 if(pzFsEl())return;const rq=el.requestFullscreen||el.webkitRequestFullscreen;if(!rq)return;
 try{const pr=rq.call(el,{navigationUI:'hide'});const lock=()=>{try{screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})}catch(_){}};if(pr&&pr.then)pr.then(lock,()=>{});else lock()}catch(_){}}
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{const b=$('#pzFsB');if(b)b.classList.toggle('on',!!pzFsEl());setTimeout(()=>{if(onScreen('sPuz')){pzResize();pzFitCam()}},150)}));

// ---------- crtanje ----------
function pzPos(v,i){const g=v.g[i],o=PZ.disp[g]||v.off[g]||[0,0];return [PZ_BX+(i%v.cols)*PZ.cw+o[0],PZ_BY+((i/v.cols)|0)*PZ.ch+o[1]]}
function pzLoop(){cancelAnimationFrame(PZ.raf);const step=()=>{if(!onScreen('sPuz')){PZ.raf=0;return}PZ.raf=requestAnimationFrame(step);pzFrame()};PZ.raf=requestAnimationFrame(step)}
function pzFrame(){
 const v=PZ.v;if(!v)return;pzBuild(v);
 // glatko pomjeranje tuđih komada
 let moving=false;for(const g in v.off){const o=v.off[g];let d=PZ.disp[g];if(!d){PZ.disp[g]=[o[0],o[1]];continue}
  if(PZ.drag&&+g===PZ.drag.g){d[0]=o[0];d[1]=o[1];continue}const dx=o[0]-d[0],dy=o[1]-d[1];if(Math.abs(dx)+Math.abs(dy)>.5){d[0]+=dx*.35;d[1]+=dy*.35;moving=true}else{d[0]=o[0];d[1]=o[1]}}
 for(const g in PZ.disp)if(!v.off[g])delete PZ.disp[g];
 const fxOn=PZ.fx.length>0;if(!PZ.dirty&&!moving&&!fxOn)return;PZ.dirty=false;
 const c=pzCx,dpr=PZ.dpr||1,cam=PZ.cam;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,pzCv.width,pzCv.height);
 c.setTransform(dpr*cam.s,0,0,dpr*cam.s,dpr*cam.x,dpr*cam.y);
 // sto
 c.fillStyle='#1c1d24';c.beginPath();c.roundRect?c.roundRect(0,0,PZ_TW,PZ_TH,40):c.rect(0,0,PZ_TW,PZ_TH);c.fill();
 // ploča za sliku
 c.fillStyle='#0d0e12';c.fillRect(PZ_BX,PZ_BY,PZ_W,PZ_H);
 if(PZ.ghost&&PZ.ghostCv){c.globalAlpha=.16;c.drawImage(PZ.ghostCv,PZ_BX,PZ_BY,PZ_W,PZ_H);c.globalAlpha=1}
 c.lineWidth=3/cam.s;c.strokeStyle='rgba(124,255,1,.45)';c.strokeRect(PZ_BX,PZ_BY,PZ_W,PZ_H);
 const pad=PZ.pad,N=v.g.length;
 // zaključani (na mjestu)
 for(let i=0;i<N;i++){const o=v.off[v.g[i]];if(o&&o[2]){const [x,y]=pzPos(v,i);c.drawImage(PZ.spr[i],x-pad,y-pad)}}
 // slobodni, po redoslijedu (zadnji pomjereni gore)
 const order=v.z.filter(g=>v.off[g]&&!v.off[g][2]);const inZ=new Set(order);for(const g in v.off)if(!v.off[g][2]&&!inZ.has(+g))order.unshift(+g);
 const myG=PZ.drag?PZ.drag.g:-1;const mem={};for(let i=0;i<N;i++)(mem[v.g[i]]=mem[v.g[i]]||[]).push(i);
 const drawGroup=(g,lift)=>{const list=mem[g]||[];if(lift){c.save();c.shadowColor='rgba(0,0,0,.55)';c.shadowBlur=18*cam.s*dpr;c.shadowOffsetY=8*cam.s*dpr}
  for(const i of list){const [x,y]=pzPos(v,i);c.drawImage(PZ.spr[i],x-pad,y-pad)}if(lift)c.restore()};
 order.forEach(g=>{if(g===myG)return;const h=v.hold[g];drawGroup(g,!!h)});
 // tuđi komadi koje neko drži: obrub u boji igrača + ime
 order.forEach(g=>{const h=v.hold[g];if(!h||g===myG||h===App.me.id)return;const col=pzColor(v,h);const list=mem[g]||[];if(!list.length)return;
  c.save();c.lineWidth=4/cam.s;c.strokeStyle=col;for(const i of list){const [x,y]=pzPos(v,i);c.translate(x-(i%v.cols)*PZ.cw,y-((i/v.cols)|0)*PZ.ch);c.stroke(PZ.paths[i]);c.setTransform(dpr*cam.s,0,0,dpr*cam.s,dpr*cam.x,dpr*cam.y)}c.restore();
  const [x,y]=pzPos(v,list[0]);const p=App.lobby&&App.lobby.players[h]||{};pzTag(c,x+PZ.cw/2,y-10/cam.s,(p.av||'')+' '+(p.nick||''),col,cam.s)});
 if(myG>=0&&v.off[myG])drawGroup(myG,true);
 // bljesak kad dio legne na mjesto
 const now=performance.now();PZ.fx=PZ.fx.filter(f=>now-f.t<650);PZ.fx.forEach(f=>{const a=1-(now-f.t)/650;c.save();c.globalAlpha=a*.8;c.lineWidth=(6+10*(1-a))/cam.s;c.strokeStyle='#7cff01';
  for(const i of (mem[f.g]||[])){const [x,y]=pzPos(v,i);c.translate(x-(i%v.cols)*PZ.cw,y-((i/v.cols)|0)*PZ.ch);c.stroke(PZ.paths[i]);c.setTransform(dpr*cam.s,0,0,dpr*cam.s,dpr*cam.x,dpr*cam.y)}c.restore()});
}
function pzColor(v,id){const i=(v.order||[]).indexOf(id);return PZ_COLS[(i<0?0:i)%PZ_COLS.length]}
function pzTag(c,x,y,text,col,s){c.save();c.font=`800 ${14/s}px system-ui,sans-serif`;const w=c.measureText(text).width+16/s,h=22/s;c.fillStyle=col;c.globalAlpha=.92;
 c.beginPath();c.roundRect?c.roundRect(x-w/2,y-h,w,h,8/s):c.rect(x-w/2,y-h,w,h);c.fill();c.globalAlpha=1;c.fillStyle='#000';c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y-h/2);c.restore()}

// ---------- unos: dio se hvata po pravom obliku, a za prst i malo pored ----------
const pzHitCx=document.createElement('canvas').getContext('2d');
function pzGroupsTop(v){const order=v.z.filter(g=>v.off[g]&&!v.off[g][2]);const inZ=new Set(order);for(const g in v.off)if(!v.off[g][2]&&!inZ.has(+g))order.unshift(+g);return order}
function pzHit(v,wx,wy,touch){const N=v.g.length,mem={};for(let i=0;i<N;i++)(mem[v.g[i]]=mem[v.g[i]]||[]).push(i);
 const order=pzGroupsTop(v);
 // 1) tačno po obliku dijela (najgornji prvo)
 for(let k=order.length-1;k>=0;k--){const g=order[k];for(const i of (mem[g]||[])){const [x,y]=pzPos(v,i),c=i%v.cols,r=(i/v.cols)|0;
   const lx=wx-(x-c*PZ.cw),ly=wy-(y-r*PZ.ch);if(lx<c*PZ.cw-PZ.pad||lx>(c+1)*PZ.cw+PZ.pad||ly<r*PZ.ch-PZ.pad||ly>(r+1)*PZ.ch+PZ.pad)continue;
   if(PZ.paths&&pzHitCx.isPointInPath(PZ.paths[i],lx,ly))return g}}
 // 2) promašaj za malo: najbliži dio (prst je debeo)
 const R=Math.max(Math.min(PZ.cw,PZ.ch)*.35,(touch?30:14)/PZ.cam.s);let best=-1,bd=R;
 for(let k=order.length-1;k>=0;k--){const g=order[k];for(const i of (mem[g]||[])){const [x,y]=pzPos(v,i);
   const dx=Math.max(x-wx,0,wx-(x+PZ.cw)),dy=Math.max(y-wy,0,wy-(y+PZ.ch)),d=Math.hypot(dx,dy);if(d<bd){bd=d;best=g}}}
 return best}
function pzPt(e){if(PZ.rot)return [e.clientY,innerWidth-e.clientX];const r=pzCv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
pzCv.addEventListener('pointerdown',e=>{const v=PZ.v;if(!v)return;e.preventDefault();try{pzCv.setPointerCapture(e.pointerId)}catch(_){}
 if(!PZ.fsTried&&e.pointerType==='touch'){PZ.fsTried=1;pzFs(true)}
 const p=pzPt(e);PZ.ptr.set(e.pointerId,p);
 if(PZ.ptr.size===2){if(PZ.drag)pzEndDrag();const [a,b]=[...PZ.ptr.values()];PZ.pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return}
 if(PZ.ptr.size>2)return;
 const [wx,wy]=pzToWorld(p[0],p[1]);const g=v.done?-1:pzHit(v,wx,wy,e.pointerType==='touch');
 if(g<0)return; // prazno mjesto: sto se NE pomjera
 const h=v.hold[g];if(h&&h!==App.me.id&&pzOnline(h)){toast(`✋ To trenutno drži ${pzName(h)}`);return}
 const o=v.off[g];PZ.drag={g,id:e.pointerId,sx:wx,sy:wy,ox:o[0],oy:o[1],x:o[0],y:o[1]};v.hold[g]=App.me.id;v.z=v.z.filter(x=>x!==g);v.z.push(g);act('pz_grab',{g});vib(8);PZ.dirty=true});
pzCv.addEventListener('pointermove',e=>{if(!PZ.ptr.has(e.pointerId))return;const p=pzPt(e);PZ.ptr.set(e.pointerId,p);
 if(PZ.pinch&&PZ.ptr.size>=2){const [a,b]=[...PZ.ptr.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  if(PZ.cam.s>PZ.fit*1.01){PZ.cam.x+=m[0]-PZ.pinch.m[0];PZ.cam.y+=m[1]-PZ.pinch.m[1]}if(PZ.pinch.d>10)pzZoomAt(m[0],m[1],d/PZ.pinch.d);PZ.pinch={d,m};pzClampCam();PZ.dirty=true;return}
 const dr=PZ.drag;if(dr&&dr.id===e.pointerId){const [wx,wy]=pzToWorld(p[0],p[1]);
  // dio ne može van stola
  const v=PZ.v;let nx=Math.round(dr.ox+wx-dr.sx),ny=Math.round(dr.oy+wy-dr.sy);
  if(v){const b=pzGroupBox(v,dr.g);if(b){const dx=nx-dr.ox,dy=ny-dr.oy;nx-=Math.min(0,b[0]+dx)+Math.max(0,b[2]+dx-PZ_TW);ny-=Math.min(0,b[1]+dy)+Math.max(0,b[3]+dy-PZ_TH)}}
  dr.x=nx;dr.y=ny;if(v&&v.off[dr.g])v.off[dr.g]=[dr.x,dr.y,0];PZ.dirty=true;
  const now=Date.now();if(now-PZ.sent>55){PZ.sent=now;act('pz_mv',{g:dr.g,x:dr.x,y:dr.y})}}});
// okvir grupe na početku vučenja (za držanje unutar stola)
function pzGroupBox(v,g){const dr=PZ.drag;if(dr&&dr.box&&dr.g===g)return dr.box;let b=null;const o=[dr?dr.ox:0,dr?dr.oy:0];
 for(let i=0;i<v.g.length;i++)if(v.g[i]===g){const x=PZ_BX+(i%v.cols)*PZ.cw+o[0],y=PZ_BY+((i/v.cols)|0)*PZ.ch+o[1];b=b?[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x+PZ.cw),Math.max(b[3],y+PZ.ch)]:[x,y,x+PZ.cw,y+PZ.ch]}
 if(dr&&dr.g===g)dr.box=b;return b}
function pzEndDrag(){const dr=PZ.drag;if(!dr)return;PZ.drag=null;act('pz_drop',{g:dr.g,x:dr.x,y:dr.y,tl:Math.round(26/PZ.cam.s)});PZ.dirty=true}
const pzUp=e=>{if(!PZ.ptr.has(e.pointerId))return;PZ.ptr.delete(e.pointerId);if(PZ.drag&&PZ.drag.id===e.pointerId)pzEndDrag();if(PZ.ptr.size<2)PZ.pinch=null};
pzCv.addEventListener('pointerup',pzUp);pzCv.addEventListener('pointercancel',pzUp);pzCv.addEventListener('lostpointercapture',pzUp);
pzCv.addEventListener('wheel',e=>{e.preventDefault();const p=pzPt(e);pzZoomAt(p[0],p[1],Math.exp(-e.deltaY*.0015))},{passive:false});
window.addEventListener('resize',()=>{if(onScreen('sPuz')){pzResize();pzFitCam()}});
window.addEventListener('orientationchange',()=>setTimeout(()=>{if(onScreen('sPuz')){pzResize();pzFitCam()}},300));

// ---------- HUD ----------
function pzHud(){const v=PZ.v;if(!v)return;const N=v.g.length,done=v.g.filter(x=>v.off[x]&&v.off[x][2]).length;
 $('#pzName').textContent=pzImgName(v);$('#pzProg').textContent=`${done}/${N}`;$('#pzBar').style.width=(done/N*100)+'%';
 $('#pzPl').innerHTML=(v.order||[]).filter(id=>App.lobby&&App.lobby.players[id]).map(id=>{const p=App.lobby.players[id];
  return `<div class="pzp${p.online||id===App.me.id?'':' off'}" style="--c:${pzColor(v,id)}"><span class="a">${esc(p.av)}</span><b>${esc(id===App.me.id?'ti':p.nick)}</b><small>${v.by[id]|0}</small></div>`}).join('');
 $('#pzPrev').classList.toggle('on',PZ.prev);$('#pzGh').classList.toggle('on',PZ.ghost);
 const pi=$('#pzPrevImg');if(PZ.prev){const img=pzImg(v);if(img&&pi.dataset.k!==String(v.id)){pi.dataset.k=v.id;const t=document.createElement('canvas');t.width=360;t.height=240;t.getContext('2d').drawImage(img,0,0,360,240);pi.src=t.toDataURL('image/jpeg',.8)}}
 pi.parentNode.classList.toggle('on',PZ.prev)}
setInterval(()=>{const v=PZ.v;if(!v||!onScreen('sPuz'))return;const t=v.done?v.tDone-v.t0:Date.now()-v._skew-v.t0;$('#pzTime').textContent='⏱ '+pzFmt(t)},500);
function pzDoneShow(){const v=PZ.v;if(!v||!v.done)return;const host=App.role!=='guest';
 const rk=(v.order||[]).map(id=>[id,v.by[id]|0]).sort((a,b)=>b[1]-a[1]);
 $('#pzDoneB').innerHTML=`<div class="pzbig">🎉 Složeno!</div><p class="muted">${esc(pzImgName(v))} · ${v.g.length} dijelova · ⏱ ${pzFmt(v.tDone-v.t0)}</p>
  <div class="pzrk">${rk.map(([id,n],i)=>{const p=App.lobby&&App.lobby.players[id]||{};return `<div><span>${['🥇','🥈','🥉'][i]||i+1+'.'}</span><span>${esc(p.av||'')}</span><b>${esc(id===App.me.id?'Ti':p.nick||'?')}</b><small>${n} dij.</small></div>`}).join('')}</div>
  ${host?'<button class="btn fill" data-pz="next">🧩 Nova slika</button><button class="btn ghost" data-pz="lobby">🏠 Nazad u sobu</button>':'<p class="muted"><span class="spin"></span> Domaćin bira sljedeću sliku…</p>'}
  <button class="btn ghost" data-pz="look">👀 Pogledaj sliku</button>`;
 $('#pzDone').classList.add('on')}
$('#sPuz').addEventListener('click',e=>{const b=e.target.closest('[data-pz]');if(!b)return;const a=b.dataset.pz;sfx.click&&sfx.click();
 if(a==='fit')pzFitCam();else if(a==='ghost'){PZ.ghost=!PZ.ghost;LS.set('pz_ghost',PZ.ghost);PZ.dirty=true;pzHud()}else if(a==='prev'){PZ.prev=!PZ.prev;pzHud()}
 else if(a==='fs')pzFs();
 else if(a==='next')act('pz_next');else if(a==='lobby')backToLobby();else if(a==='look'){$('#pzDone').classList.remove('on');pzFitCam()}
 else if(a==='chat'){const w=$('#pzIn').closest('.pzin');w.classList.toggle('on');if(w.classList.contains('on'))$('#pzIn').focus()}});
PZ.ghost=LS.get('pz_ghost',true)!==false;
// poruke iz sobe: kratko na sredini ekrana pa nestanu
function pzFeed(){const el=$('#pzChat');if(!el)return;const seen=PZ.seen||(PZ.seen=new Set());const first=!PZ.feedInit;PZ.feedInit=1;const me=App.me.id;
 for(const m of App.chat){if(!m||m.sys==='priv'||seen.has(m.id))continue;seen.add(m.id);if(first)continue;
  const d=document.createElement('div');d.className='skt'+(m.sys?' sys '+m.sys:'')+(m.from===me?' me':'');
  d.innerHTML=m.sys?esc(m.text):`<span class="fa">${esc(m.av||'')}</span><b>${esc(m.nick||'')}</b> ${esc(m.text)}`;
  el.appendChild(d);while(el.children.length>4)el.firstChild.remove();setTimeout(()=>d.classList.add('out'),3600);setTimeout(()=>d.remove(),4100)}}
function pzHelp(){return `<h4>🧩 Slagalica</h4><ul><li>Svi slažete <b>istu sliku zajedno</b> – vidiš uživo kad drugi pomjera dio (obojen obrub s imenom).</li>
 <li>Prevuci dio prstom ili mišem. Kad ga spustiš blizu pravog mjesta ili pored dijela koji mu pristaje, <b>sam se zalijepi</b>.</li>
 <li>Spojeni dijelovi se pomjeraju zajedno. Dio koji legne na svoje mjesto u okviru se zaključa.</li>
 <li>Dva prsta: zum i pomjeranje stola. Na računaru točkić miša. ⤢ vraća cijeli sto.</li>
 <li>🖼 pokazuje cijelu sliku u ćošku, 👻 uključuje blijedu sliku u okviru kao pomoć.</li>
 <li>Domaćin u ⚙️ bira sliku (${PZ_IMGS.length} slika ili 📷 svoju sa telefona) i broj dijelova (12–150).</li></ul>`}
// izbor slike u postavkama
function pzSettingsHTML(lb,dis){const p=lb.pz=Object.assign({},PZ_DEF,lb.pz);
 let h=`<label class="l">🧩 Broj dijelova</label><div class="seg" data-pzn="1">${Object.keys(PZ_SIZES).map(v=>`<button${p.n===+v?' class="on"':''} data-v="${v}"${dis}>${v}</button>`).join('')}</div>`;
 h+=`<label class="l">🖼 Slika (${PZ_IMGS.length} + tvoja)</label><div class="pzgal">`;
 h+=`<button type="button" class="pzth${p.img===-1?' on':''}" data-pzi="-1"${dis}><span class="rnd">🎲</span><small>Nasumična</small></button>`;
 h+=`<button type="button" class="pzth${p.img==='p'?' on':''}" data-pzi="p"${dis}>${App.pzPhoto&&p.pk===App.pzPhoto.key?`<img src="${App.pzPhoto.data}" alt="">`:'<span class="rnd">📷</span>'}<small>${dis?'Slika domaćina':'Tvoja slika'}</small></button>`;
 h+=PZ_IMGS.map((d,i)=>`<button type="button" class="pzth${p.img===i?' on':''}" data-pzi="${i}"${dis}><img data-pzt="${i}" alt=""><small>${d.e} ${esc(d.n)}</small></button>`).join('')+'</div>';
 h+=`<input type="file" id="pzFile" accept="image/*" hidden>`;
 h+=`<p class="muted">Co-op: svi slažu istu sliku u isto vrijeme. Može i sam/a. 📷 Tvoja slika se šalje ostalima u sobi.</p>`;
 return h}
function pzThumbs(){const els=[...document.querySelectorAll('img[data-pzt]')];let k=0;const run=()=>{const t0=performance.now();while(k<els.length&&performance.now()-t0<30){const el=els[k++];
  const i=+el.dataset.pzt;el.src=(PZ_THUMBS[i]=PZ_THUMBS[i]||pzThumb(i,180))}if(k<els.length)setTimeout(run,0)};run()}
const PZ_THUMBS={};
function pzSettingsClick(e){const t=e.target.closest('[data-pzi]');if(!t||App.role==='guest'||!App.lobby)return false;const lb=App.lobby;lb.pz=Object.assign({},PZ_DEF,lb.pz);
 const v=t.dataset.pzi;if(v==='p'){$('#pzFile').click();return true}lb.pz.img=+v;sfx.click();lobbyChanged();return true}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='pzFile'){pzLoadPhoto(e.target.files&&e.target.files[0]);e.target.value=''}});
