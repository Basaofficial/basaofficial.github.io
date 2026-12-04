// #Bash igre – Crtaj & pogađaj (do 5 igrača)
'use strict';
const SK_COLORS=['#111111','#ffffff','#8a8a8a','#e53935','#ff9800','#ffd60a','#7cff01','#1b8f3a','#00c2d1','#2f7bff','#7b3fe4','#ff4fa3','#8d5a3b','#f5c6a5'];
const SK_SIZES=[.006,.013,.026,.05];
// pozadine: bijeli list papira ili crna ploča (bira domaćin u postavkama, a crtač može promijeniti tokom svog reda)
const SK_BGS={paper:{c:'#fdfdf8',n:'📄 Papir',t:'Bijeli list papira'},dark:{c:'#101012',n:'⬛ Ploča',t:'Crna ploča'}};
const SK_MAXFILL=80;
const SK={color:'#111111',size:1,tool:'pen',bg:'paper',strokes:[],cur:null,pid:null,sent:0,flushT:0,timerI:0,lastSec:-1,penAt:0,clrArm:0};
const skBgKey=b=>b==='dark'?'dark':'paper';
const skBgC=()=>SK_BGS[SK.bg].c;
// boja kakva se stvarno crta: gumica = boja pozadine; na crnoj ploči crna i bijela zamijene mjesta (da se crtež uvijek vidi)
function skInk(c){if(c==='e')return skBgC();if(SK.bg==='dark'){if(c==='#111111')return '#f4f4f4';if(c==='#ffffff')return '#111111'}return c}
const r3=v=>Math.round(Math.min(1,Math.max(0,v))*1000)/1000;

function skNorm(s){return String(s).toLowerCase().replace(/đ/g,'dj').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'')}
function skVariants(w){return [...new Set([skNorm(w),skNorm(String(w).toLowerCase().replace(/đ/g,'d'))])].filter(Boolean)}
function lev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>1)return 9;const d=Array.from({length:m+1},(_,i)=>[i]);for(let j=1;j<=n;j++)d[0][j]=j;
 for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n]}
function skMask(word,rev){return [...word].map((ch,i)=>ch===' '?'  ':(rev.includes(i)?ch:'_')).join(' ')}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

// ================= HOST =================
const SK_CAT_OF={};for(const k in WORDS)WORDS[k].forEach(w=>SK_CAT_OF[w]=k);
function skPool(){const lb=App.lobby;let w=[];let cats=(lb.sk.cats||[]).filter(c=>WORDS[c]);if(!cats.length)cats=Object.keys(WORDS);cats.forEach(c=>w.push(...(WORDS[c]||[])));
 const used=new Set(App.sk?App.sk.used:[]);const f=w.filter(x=>!used.has(x));return f.length>=3?f:w}
function skOnline(id){const p=App.lobby&&App.lobby.players[id];return id===App.me.id||!!(p&&p.online)}
function skStop(){clearTimeout(App.H.skT);clearInterval(App.H.skI)}
function skStart(){
 const lb=App.lobby;const ids=shuffle(Object.keys(lb.players).filter(id=>skOnline(id)));skStop();
 App.sk={id:Date.now()+Math.random(),phase:'choose',round:1,rounds:lb.sk.rounds,time:lb.sk.time,hints:lb.sk.hints,order:ids,turn:0,drawer:null,
  word:'',choices:[],revealed:[],scores:{},guessed:{},gain:{},endsAt:0,used:[],strokes:[],hintAt:[],bg:lb.sk.bg?'dark':'paper'};
 ids.forEach(i=>App.sk.scores[i]=0);wake();sysAll('🎨 Crtaj & pogađaj počinje!');skBeginTurn();
}
function skBeginTurn(){
 const s=App.sk;if(!s)return;let tries=0;
 while(tries<=s.order.length&&!skOnline(s.order[s.turn])){s.turn++;if(s.turn>=s.order.length){s.turn=0;s.round++}tries++}
 if(s.round>s.rounds||s.order.filter(skOnline).length<2){skOver();return}
 s.drawer=s.order[s.turn];s.phase='choose';s.word='';s.choices=shuffle(skPool()).slice(0,3);s.revealed=[];s.guessed={};s.gain={};s.strokes=[];s.ar=2;s.reason='';s.bg=App.lobby&&App.lobby.sk&&App.lobby.sk.bg?'dark':'paper';
 s.endsAt=Date.now()+15000;skBcastStrokes();skBroadcast();sysAll(`✏️ Runda ${s.round}/${s.rounds} – crta ${pName(s.drawer)}`);
 skStop();App.H.skT=setTimeout(()=>{if(App.sk===s&&s.phase==='choose')skPick(s.drawer,Math.floor(Math.random()*3))},15200);
}
function skPick(id,i){const s=App.sk;if(!s||s.phase!=='choose'||id!==s.drawer)return;i=Math.max(0,Math.min(2,i|0));
 s.word=s.choices[i];s.used.push(s.word);s.phase='draw';s.endsAt=Date.now()+s.time*1000;s.hintAt=[.45,.65,.82];
 skStop();App.H.skI=setInterval(skTick,500);skBroadcast()}
function skTick(){const s=App.sk;if(!s||s.phase!=='draw'){clearInterval(App.H.skI);return}
 const rem=s.endsAt-Date.now(),frac=1-rem/(s.time*1000);
 if(s.hints&&s.hintAt.length&&frac>=s.hintAt[0]){s.hintAt.shift();const idx=[...s.word].map((c,i)=>c!==' '&&!s.revealed.includes(i)?i:-1).filter(i=>i>=0);
  const letters=[...s.word].filter(c=>c!==' ').length;if(idx.length>1&&s.revealed.length<Math.floor(letters/2)){s.revealed.push(idx[Math.floor(Math.random()*idx.length)]);skBroadcast()}}
 if(rem<=0)skEndTurn('time')}
function skEndTurn(reason){const s=App.sk;if(!s||(s.phase!=='draw'&&s.phase!=='choose'))return;skStop();
 const n=Object.keys(s.guessed).length;if(s.phase==='draw'&&n){const dp=Math.min(320,n*80);s.gain[s.drawer]=dp;s.scores[s.drawer]=(s.scores[s.drawer]||0)+dp}
 const w=s.word;s.phase='reveal';s.reason=reason;s.endsAt=Date.now()+5500;if(w)sysAll(`💡 Riječ je bila: ${w.toUpperCase()}`);
 skBroadcast();App.H.skT=setTimeout(skNext,5500)}
function skNext(){const s=App.sk;if(!s)return;s.turn++;if(s.turn>=s.order.length){s.turn=0;s.round++}skBeginTurn()}
function skOver(){const s=App.sk;skStop();s.phase='over';s.endsAt=0;s.strokes=s.strokes||[];skBroadcast();
 const best=s.order.slice().sort((a,b)=>(s.scores[b]||0)-(s.scores[a]||0))[0];if(best)sysAll(`🏆 Pobjednik: ${pName(best)} (${s.scores[best]} bodova)`)}
function skGuess(id,text){
 const s=App.sk;if(!s||s.phase!=='draw')return false;
 const g=skNorm(text),vars=skVariants(s.word),has=vars.some(v=>v.length>2&&g.includes(v));
 if(id===s.drawer){if(has){sysTo(id,'🤫 Ne smiješ napisati riječ!');return true}return false}
 if(s.guessed[id]){if(has){sysTo(id,'🤫 Već si pogodio/la – ne odaj riječ!');return true}return false}
 if(vars.includes(g)){const rem=Math.max(0,s.endsAt-Date.now())/(s.time*1000),order=Object.keys(s.guessed).length;
  const pts=Math.round(60+240*rem)+(order===0?40:0);s.guessed[id]=order+1;s.gain[id]=pts;s.scores[id]=(s.scores[id]||0)+pts;
  sysAll(`✅ ${pName(id)} je pogodio/la! +${pts}`);bcast({t:'sk_ok',id});skOk(id);
  const need=s.order.filter(x=>x!==s.drawer&&skOnline(x));if(need.every(x=>s.guessed[x]))skEndTurn('all');else skBroadcast();return true}
 if(g.length>=3&&vars.some(v=>lev(v,g)===1))sysTo(id,`🔥 „${text}” je blizu!`);
 return false;
}
function skView(id){const s=App.sk;if(!s)return null;const see=id===s.drawer||!!s.guessed[id]||s.phase==='reveal'||s.phase==='over';
 return {id:s.id,phase:s.phase,round:Math.min(s.round,s.rounds),rounds:s.rounds,time:s.time,order:s.order,drawer:s.drawer,
  cat:s.word&&SK_CAT_OF[s.word]?WORD_CATS[SK_CAT_OF[s.word]]:'',word:see?s.word:'',mask:s.word?skMask(s.word,s.revealed):'',pat:s.word?[...s.word].map((ch,i)=>ch===' '?' ':(s.revealed.includes(i)?ch:'')):[],len:[...s.word].filter(c=>c!==' ').length,
  choices:id===s.drawer&&s.phase==='choose'?s.choices:null,scores:s.scores,guessed:s.guessed,gain:s.gain,remain:Math.max(0,s.endsAt-Date.now()),reason:s.reason,ar:s.ar||2,bg:s.bg||'paper'}}
function skBroadcast(){const s=App.sk;if(!s)return;App.conns.forEach((c,id)=>{if(c.open)try{c.send({t:'sk',s:skView(id)})}catch(e){}});skOnView(skView(App.me.id))}
function skBcastStrokes(to){const m={t:'sk_strokes',list:App.sk?App.sk.strokes:[]};if(to)sendTo(to,m);else{bcast(m);skSetStrokes(m.list)}}
function skOnJoin(id){const s=App.sk;if(!s)return;if(!s.order.includes(id)){s.order.push(id);s.scores[id]=0;sysAll(`👋 ${pName(id)} se pridružio/la igri`)}
 sendTo(id,{t:'sk',s:skView(id)});skBcastStrokes(id)}
function skOnLeave(id){const s=App.sk;if(!s)return;
 if(s.drawer===id&&(s.phase==='draw'||s.phase==='choose')){sysAll(`⚠️ ${pName(id)} je izašao/la – ide sljedeći`);skEndTurn('left');return}
 if(s.phase==='draw'){const need=s.order.filter(x=>x!==s.drawer&&skOnline(x));if(need.length&&need.every(x=>s.guessed[x])){skEndTurn('all');return}
  if(!need.length){skEndTurn('left');return}}
 skBroadcast()}
function skHostAction(id,d){const s=App.sk;if(!s)return;
 if(d.t==='sk_pick'){skPick(id,d.i);return}
 if(d.t==='sk_ar'){if(id===s.drawer&&(s.phase==='draw'||s.phase==='choose')&&!s.strokes.length){const a=Math.min(SK_ARMAX,Math.max(SK_ARMIN,+d.ar||2));if(Math.abs(a-(s.ar||2))>.005){s.ar=Math.round(a*1000)/1000;skBroadcast()}}return}
 if(d.t==='sk_bg'){if(id===s.drawer&&(s.phase==='draw'||s.phase==='choose')){const b=skBgKey(d.bg);if(b!==s.bg){s.bg=b;skBroadcast()}}return}
 if(id!==s.drawer||s.phase!=='draw')return;
 if(d.t==='sk_draw'){if(!d.id||!Array.isArray(d.p))return;let st=s.strokes.find(x=>x.id===d.id);
  if(!st){if(s.strokes.length>3000)return;const f=d.f?1:0;if(f&&s.strokes.filter(x=>x.f).length>=SK_MAXFILL)return;
   st={id:String(d.id).slice(0,20),c:d.c==='e'&&!f?'e':/^#[0-9a-f]{6}$/i.test(d.c)?d.c:'#111111',w:Math.min(.12,Math.max(.002,+d.w||.01)),p:[]};if(f)st.f=1;s.strokes.push(st)}
  if(st.p.length>20000||(st.f&&st.p.length>=2))return;const pts=d.p.slice(0,st.f?2:400).map(v=>r3(+v||0));if(pts.length%2)pts.pop();if(!pts.length)return;st.p.push(...pts);
  const m={t:'sk_draw',id:st.id,c:st.c,w:st.w,p:pts};if(st.f)m.f=1;bcast(m,id);if(id!==App.me.id)skApplyDraw(m);return}
 if(d.t==='sk_undo'){s.strokes.pop();skBcastStrokes();return}
 if(d.t==='sk_clear'){s.strokes=[];skBcastStrokes();return}
}

// ================= CLIENT =================
const cv=$('#skCv'),cx=cv.getContext('2d');
function skOnMsg(d){if(d.t==='sk'){if(d.s)skOnView(d.s)}else if(d.t==='sk_strokes')skSetStrokes(d.list||[]);else if(d.t==='sk_draw')skApplyDraw(d);else if(d.t==='sk_ok')skOk(d.id)}
function skOnView(v){
 const prev=App.skv;v._recv=Date.now();App.skv=v;
 if(!onScreen('sSketch')){hideWin();showScreen('sSketch');requestAnimationFrame(skLayout);renderChat();
  if(SK_IOS&&!SK_STANDALONE&&!SK.iosTip){SK.iosTip=1;setTimeout(()=>toast('📱 iPhone: Podijeli ⬆️ → „Dodaj na početni ekran” = crtanje preko cijelog ekrana',4200),1200)}}
 if(!SK.timerI)SK.timerI=setInterval(skTimer,250);
 const me=App.me.id,ph=!prev||prev.phase!==v.phase||prev.drawer!==v.drawer;
 if(ph){
  if(v.phase==='choose'&&v.drawer===me){sfx.turn();vib([50,40,50])}
  if(v.phase==='draw'&&v.drawer===me){SK.tool='pen';SK.clrArm=0;const pref=LS.get('sk_bgpref',null);if(pref&&skBgKey(pref)!==skBgKey(v.bg))act('sk_bg',{bg:pref});skTools()}
  if(v.phase==='reveal')tone(520,.25,'triangle',.12);
  if(v.phase==='over'){setTimeout(()=>skWin(v),600)}
  if(v.phase!=='draw'){SK.cur=null}
 }
 if(!prev||(prev.ar||SK_AR)!==(v.ar||SK_AR)||ph)requestAnimationFrame(skLayout);
 if(skBgKey(v.bg)!==SK.bg){SK.bg=skBgKey(v.bg);skApplyBg();skRedraw();skTools()}
 skRender();
}
function skApplyBg(){$('#sSketch').style.setProperty('--skbg',skBgC());$('#sSketch').classList.toggle('dk',SK.bg==='dark');$('#skCw').classList.toggle('dark',SK.bg==='dark')}
function skRender(){
 const v=App.skv;if(!v)return;const me=App.me.id,dr=v.drawer===me;
 const dp=App.lobby&&App.lobby.players[v.drawer]||{};
 $('#skRound').innerHTML=v.phase==='over'?'<span class="pill">KRAJ IGRE</span>':`<span class="pill">RUNDA ${v.round}/${v.rounds}</span>${v.phase==='draw'&&v.cat?`<span class="cat">${esc(v.cat)}</span>`:''}`;
 $('#skDr').innerHTML=v.phase==='over'?'🏆 Rezultati':dr?`<span class="a">✏️</span>Ti crtaš${v.phase==='choose'?' <em>· izaberi riječ</em>':''}`:`<span class="a">${esc(dp.av||'✏️')}</span>${esc(pName(v.drawer))} <em>${v.phase==='choose'?'bira riječ…':'crta'}</em>`;
 skWordRender();
 $('#skCw').classList.toggle('me',dr&&v.phase==='draw');$('#sSketch').classList.toggle('drw',dr&&v.phase==='draw');
 const tOn=dr&&v.phase==='draw',tEl=$('#skTools');if(tEl.classList.contains('on')!==tOn){tEl.classList.toggle('on',tOn);$('#sSketch').classList.toggle('tools',tOn);requestAnimationFrame(skLayout)}
 const ov=$('#skOv');let h='';
 if(v.phase==='choose'){
  if(dr&&v.choices)h=`<h3>Tvoj red! Šta ćeš crtati?</h3><div class="skpick">${v.choices.map((c,i)=>`<button type="button" data-pick="${i}">${esc(c)}<small>${esc((WORD_CATS[SK_CAT_OF[c]]||'').split(' ')[0])}</small></button>`).join('')}</div><p class="muted" id="skCnt"></p>`;
  else h=`<div class="big">${esc(dp.av||'✏️')}</div><h3>${esc(pName(v.drawer))} bira riječ…</h3><p class="muted">Spremi se – riječ upisuješ dole ⬇️</p>`;
 }else if(v.phase==='reveal'){
  const rs={all:'Svi su pogodili! 🎉',time:'Isteklo je vrijeme ⏱',left:'Crtač je izašao 😕'}[v.reason]||'';
  const g=Object.entries(v.gain||{}).sort((a,b)=>b[1]-a[1]).map(([id,p])=>`${esc(pName(id))} <b style="color:var(--g)">+${p}</b>${id===v.drawer?' ✏️':''}`).join('<br>');
  h=`<p class="muted">${rs}</p><h3>Riječ je bila</h3><div class="big">${esc(v.word||'')}</div><div class="skgain">${g||'Niko nije pogodio 😅'}</div>`;
 }else if(v.phase==='over')h=`<div class="big">🏆</div><h3>Kraj igre!</h3>`;
 if(ov.dataset.h!==h){ov.dataset.h=h;ov.innerHTML=h}ov.classList.toggle('on',!!h);
 const rank=v.order.slice().sort((a,b)=>(v.scores[b]||0)-(v.scores[a]||0));
 $('#skPl').innerHTML=v.order.map(id=>{const p=App.lobby&&App.lobby.players[id];if(!p)return '';const ok=v.guessed&&v.guessed[id],r=rank.indexOf(id)+1;
  return `<div class="skp${id===v.drawer?' dr':''}${ok?' ok':''}${p.online?'':' offp'}" data-pid="${esc(id)}" style="${p.online?'':'opacity:.4'}"><span class="a">${esc(p.av)}</span><div><b>${esc(p.nick)}${id===me?' (ti)':''}</b><small>${v.scores[id]||0}</small></div>${id===v.drawer?'<span class="st">✏️</span>':ok?'<span class="st">✅</span>':''}${v.scores[id]?`<span class="rk">#${r}</span>`:''}</div>`}).join('');
 const inp=$('#skIn');inp.placeholder=dr&&v.phase==='draw'?'Ti crtaš – chat 💬':v.guessed&&v.guessed[me]?'Pogodio/la si! 🎉 Chat…':v.phase==='draw'?'Upiši riječ – šalje se sama ✍️':'Chat…';
}
// riječ u poljima: pogađač vidi kako mu se slova upisuju u polja dok kuca (to je ujedno i chat)
function skWordRender(){
 const v=App.skv,w=$('#skWord');if(!v)return;const me=App.me.id,dr=v.drawer===me;
 if(v.phase==='choose'||v.phase==='over'||(!v.word&&!v.len)){w.className='skw plain';w.innerHTML=v.phase==='choose'?(dr?'Izaberi riječ na platnu ☝️':'Čeka se riječ…'):'';return}
 const known=v.word&&(dr||v.guessed[me]||v.phase!=='draw');
 const pat=known?[...v.word]:(v.pat&&v.pat.length?v.pat:[...String(v.mask||'').replace(/ {3}/g,'\u0000').replace(/ /g,'').replace(/\u0000/g,' ')].map(c=>c==='_'?'':c));
 const typed=!known&&v.phase==='draw'?[...$('#skIn').value.toUpperCase().replace(/[^\p{L}\p{N}]/gu,'')]:[];
 let k=0,html='';
 pat.forEach(ch=>{if(ch===' '){html+='<span class="gp"></span>';return}
  const t=typed[k++];
  if(known)html+=`<span class="lt ok">${esc(ch)}</span>`;
  else if(t)html+=`<span class="lt ty">${esc(t)}</span>`;
  else if(ch)html+=`<span class="lt rv">${esc(ch)}</span>`;
  else html+='<span class="lt"></span>'});
 const n=pat.filter(c=>c!==' ').length;
 html+=`<span class="ln">${known?(dr&&v.phase==='draw'?'tvoja riječ – nacrtaj je':'riječ'):typed.length?`${typed.length}/${n} slova`:`${n} slova · dodirni i piši`}</span>`;
 const keep=w.classList.contains('bad')?' bad':w.classList.contains('win')?' win':'';
 w.className='skw'+(typed.length>n?' near':typed.length===n&&n?' full':'')+keep;w.innerHTML=html}
// popunjavanje riječi: kad su sva polja puna, pokušaj se šalje sam (preko istog chata kao i prije)
function skAuto(){const v=App.skv;if(!v||v.phase!=='draw')return;const me=App.me.id;if(v.drawer===me||(v.guessed&&v.guessed[me]))return;
 const inp=$('#skIn'),raw=inp.value,letters=[...raw.replace(/[^\p{L}\p{N}]/gu,'')],n=v.len|0;if(!n||letters.length!==n)return;
 const pat=v.pat&&v.pat.length?v.pat:null,wsp=pat?pat.filter(c=>c===' ').length:0,sp=(raw.trim().match(/\s+/g)||[]).length;if(sp>wsp)return; // rečenica = obični chat
 let k=0,out='';if(pat)pat.forEach(ch=>{out+=ch===' '?' ':(letters[k++]||'')});else out=letters.join('');
 const bar=inp.closest('.cbar');chatSend(bar,out);inp.value='';skWordRender();sfx.click();
 const at=SK.tryAt=Date.now();setTimeout(()=>{const vv=App.skv;if(SK.tryAt!==at||!vv||vv.phase!=='draw'||(vv.guessed&&vv.guessed[App.me.id]))return;
  const w=$('#skWord');w.classList.remove('bad');void w.offsetWidth;w.classList.add('bad');vib(60);setTimeout(()=>w.classList.remove('bad'),450)},1100)}
$('#skIn').addEventListener('input',()=>{skWordRender();skAuto()});
$('#skWord').addEventListener('click',()=>{const i=$('#skIn');i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(_){}});
['click','keydown'].forEach(ev=>document.addEventListener(ev,e=>{if(e.target&&e.target.closest&&e.target.closest('.sk-in'))setTimeout(skWordRender,0)}));
function skTimer(){
 const v=App.skv;if(!v||!onScreen('sSketch'))return;const el=$('#skTime');
 if(v.phase==='over'){$('#skSec').textContent='🏁';$('#skRing').style.strokeDashoffset=0;el.classList.remove('low');return}
 const rem=Math.max(0,v.remain-(Date.now()-v._recv)),sec=Math.ceil(rem/1000);$('#skSec').textContent=sec;
 const tot=v.phase==='draw'?v.time*1000:v.phase==='choose'?15000:5500;$('#skRing').style.strokeDashoffset=100-Math.max(0,Math.min(100,rem/tot*100));
 el.classList.toggle('low',v.phase==='draw'&&sec<=10);
 const c=$('#skCnt');if(c)c.textContent=`Automatski izbor za ${sec}s`;
 if(v.phase==='draw'&&sec<=5&&sec>0&&sec!==SK.lastSec)sfx.tick();SK.lastSec=sec;
}
function skOk(id){if(id===App.me.id){sfx.ok();vib([40,30,80]);SK.tryAt=0;const w=$('#skWord');w.classList.add('win');setTimeout(()=>w.classList.remove('win'),600);$('#skIn').blur()}else tone(880,.12,'triangle',.08)}
function skWin(v){
 if(!App.skv||App.skv.phase!=='over')return;const me=App.me.id;
 const rk=v.order.map(id=>({id,s:v.scores[id]||0})).sort((a,b)=>b.s-a.s);const w=rk[0];
 $('#wTro').textContent=w&&w.id===me?'🏆':'🎨';$('#wTitle').textContent=w&&w.id===me?'Pobjeda! 🎉':`${pName(w&&w.id)} pobjeđuje!`;
 $('#wRank').innerHTML=rk.map((r,i)=>{const p=App.lobby.players[r.id]||{};return `<div class="rk"><span class="pn">${['🥇','🥈','🥉'][i]||i+1+'.'}</span><span style="font-size:20px">${esc(p.av||'')}</span><b>${esc(p.nick||'?')}${r.id===me?' (ti)':''}</b><small style="color:var(--g);font-weight:800">${r.s} bod.</small></div>`}).join('');
 winButtons();ovl('win',true);sfx.win();confetti();
}
// poruke: pojave se na sredini ekrana i nestanu (npr. "Meli je pogodio/la!")
function skFeed(){const el=$('#skChat');if(!el)return;const seen=SK.seen||(SK.seen=new Set());const first=!SK.feedInit;SK.feedInit=1;const me=App.me.id;
 for(const m of App.chat){if(!m||m.sys==='priv'||seen.has(m.id))continue;seen.add(m.id);if(first)continue;
  const d=document.createElement('div');d.className='skt'+(m.sys?' sys '+m.sys:'')+(m.from===me?' me':'')+(m.sys&&/pogodi/i.test(m.text||'')?' hit':'');
  d.innerHTML=m.sys?esc(m.text):`<span class="fa">${esc(m.av||'')}</span><b>${esc(m.nick||'')}</b> ${esc(m.text)}`;
  el.appendChild(d);while(el.children.length>4)el.firstChild.remove();setTimeout(()=>d.classList.add('out'),m.sys?3600:3000);setTimeout(()=>d.remove(),m.sys?4100:3500)}}
function skResetUI(){$('#skChat').innerHTML='';SK.feedInit=0;clearInterval(SK.timerI);SK.timerI=0;SK.strokes=[];SK.cur=null;SK.pid=null;App.skv=null;$('#skOv').classList.remove('on')}
// ---------- canvas ----------
function skResize(){const r=cv.getBoundingClientRect();if(!r.width)return;const dpr=Math.min(2,window.devicePixelRatio||1);
 const W=Math.round(r.width*dpr),H=Math.round(r.height*dpr);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}skRedraw()}
// ---------- preko cijelog ekrana ----------
// platno = ekran onoga ko crta: crtač dobije cijeli slobodni ekran, a njegov oblik (širina/visina) se šalje ostalima,
// koji isto platno vide uklopljeno u svoj ekran (crtež izgleda isto na svakom uređaju).
const SK_AR=2,SK_ARMIN=.45,SK_ARMAX=2.6;
const SK_IOS=/iP(hone|od|ad)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const SK_STANDALONE=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches;
function skAvail(scr,W,H,port){
 if(!port){const tl=scr.classList.contains('tools')?($('#skTools').getBoundingClientRect().right||0):0;return {x:tl,y:0,w:Math.max(80,W-tl),h:H}}
 const top=scr.querySelector('.sk-top').getBoundingClientRect().bottom+6;let bot=H;const t=$('#skTools'),b=scr.querySelector('.sk-bot');
 if(t.classList.contains('on'))bot=t.getBoundingClientRect().top-6;
 else if(b&&getComputedStyle(b).display!=='none')bot=b.getBoundingClientRect().top-6;
 return {x:0,y:top,w:W,h:Math.max(80,bot-top)}}
function skLayout(){
 const scr=$('#sSketch');if(!scr||!onScreen('sSketch'))return;
 const inp=$('#skIn');if(document.activeElement===inp&&SK.lastH&&window.innerHeight<SK.lastH)return skResize(); // otvorena tastatura – ne smanjuj crtež
 SK.lastH=window.innerHeight;
 const W=scr.clientWidth||innerWidth,H=scr.clientHeight||innerHeight,port=H>W*1.05;scr.classList.toggle('port',port);
 const a=skAvail(scr,W,H,port),v=App.skv;
 let ar=(v&&v.ar)||SK_AR;
 // crtač: platno = njegov ekran (dok još ništa nije nacrtano), i javi oblik ostalima
 if(v&&v.drawer===App.me.id&&(v.phase==='choose'||v.phase==='draw')&&!SK.strokes.length){
  const own=Math.round(Math.min(SK_ARMAX,Math.max(SK_ARMIN,a.w/a.h))*1000)/1000;ar=own;
  if(Math.abs(own-(v.ar||SK_AR))>.005){v.ar=own;clearTimeout(SK.arT);SK.arT=setTimeout(()=>act('sk_ar',{ar:own}),150)}}
 let cw=a.w,ch=cw/ar;if(ch>a.h){ch=a.h;cw=ch*ar}
 const cx0=a.x+(a.w-cw)/2,cy0=port?a.y:a.y+(a.h-ch)/2;
 scr.classList.toggle('tall',ch>H*.5);
 scr.style.setProperty('--cw',Math.floor(cw)+'px');scr.style.setProperty('--ch',Math.floor(ch)+'px');
 scr.style.setProperty('--cx',Math.floor(cx0)+'px');scr.style.setProperty('--cy',Math.floor(cy0)+'px');
 skResize()}
// tastatura (iPhone/Android): podigni polja i unos iznad nje
if(window.visualViewport){const vv=window.visualViewport,kb=()=>{const k=Math.max(0,Math.round(innerHeight-vv.height-vv.offsetTop));$('#sSketch').style.setProperty('--kb',(k>60?k:0)+'px')};vv.addEventListener('resize',kb);vv.addEventListener('scroll',kb)}
window.addEventListener('resize',()=>{if(onScreen('sSketch'))skLayout()});
window.addEventListener('orientationchange',()=>setTimeout(skLayout,250));
$('#skIn').addEventListener('blur',()=>setTimeout(skLayout,300));
const skFsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
const skFsOk=()=>!!(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);
function skFsIcon(){const on=!!skFsEl();$('#skFs').innerHTML=on?'<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>':'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
 $('#skFs').title=on?'Izađi iz punog ekrana':'Preko cijelog ekrana';
 if(navigator.standalone===true||matchMedia('(display-mode: standalone)').matches&&!skFsOk())$('#skFs').style.display='none'}
function skFsToggle(){const d=document,el=d.documentElement;
 if(skFsEl()){try{screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock()}catch(_){}(d.exitFullscreen||d.webkitExitFullscreen).call(d);return}
 const r=el.requestFullscreen||el.webkitRequestFullscreen;
 if(!r){toast('📱 iPhone: Podijeli ⬆️ → „Dodaj na početni ekran”, pa se igra otvara preko cijelog ekrana');return}
 try{const pr=r.call(el,{navigationUI:'hide'});const lock=()=>{try{const o=screen.orientation;if(o&&o.lock)o.lock('landscape').catch(()=>{})}catch(_){}};if(pr&&pr.then)pr.then(lock,()=>toast('Pun ekran nije dozvoljen u ovom pregledniku'));else lock()}catch(e){toast('Pun ekran nije dozvoljen u ovom pregledniku')}}
$('#skFs').addEventListener('click',()=>{sfx.click();skFsToggle()});
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{skFsIcon();setTimeout(skLayout,120)}));
skFsIcon();
function skRedraw(){cx.globalCompositeOperation='source-over';cx.fillStyle=skBgC();cx.fillRect(0,0,cv.width,cv.height);SK.strokes.forEach(st=>skDrawStroke(st,0))}
// glatke linije: kvadratne krivulje kroz sredine tačaka (S Pen i prst izgledaju kao pravo pero)
function skDrawStroke(st,from){
 const W=cv.width,H=cv.height,p=st.p,n=p.length/2;if(!n)return;
 if(st.f){if(!from)skFill(st);return}
 const col=skInk(st.c),lw=Math.max(1,st.w*W);
 cx.strokeStyle=col;cx.fillStyle=col;cx.lineWidth=lw;cx.lineCap='round';cx.lineJoin='round';
 if(n===1){cx.beginPath();cx.arc(p[0]*W,p[1]*H,Math.max(.5,lw/2),0,Math.PI*2);cx.fill();return}
 const X=i=>p[i*2]*W,Y=i=>p[i*2+1]*H;
 const a=Math.max(0,from-2);cx.beginPath();
 if(a===0)cx.moveTo(X(0),Y(0));else cx.moveTo((X(a)+X(a+1))/2,(Y(a)+Y(a+1))/2);
 for(let i=a+1;i<n-1;i++)cx.quadraticCurveTo(X(i),Y(i),(X(i)+X(i+1))/2,(Y(i)+Y(i+1))/2);
 cx.lineTo(X(n-1),Y(n-1));cx.stroke();
}
// kantica: popuni zatvoreni dio (tolerancija za mekane ivice linija + 1px proširenje da ne ostane bijeli rub)
function skHex(c){const h=c.replace('#','');return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]}
function skFill(st){
 const W=cv.width,H=cv.height;if(!W||!H)return;
 const x0=Math.min(W-1,Math.max(0,Math.floor(st.p[0]*W))),y0=Math.min(H-1,Math.max(0,Math.floor(st.p[1]*H)));
 let img;try{img=cx.getImageData(0,0,W,H)}catch(e){return}
 const d=img.data,k0=(y0*W+x0)*4,tr=d[k0],tg=d[k0+1],tb=d[k0+2];
 const [fr,fg,fb]=skHex(skInk(st.c));
 if(Math.abs(tr-fr)+Math.abs(tg-fg)+Math.abs(tb-fb)<12)return;
 const TOL=70,same=k=>Math.abs(d[k]-tr)<=TOL&&Math.abs(d[k+1]-tg)<=TOL&&Math.abs(d[k+2]-tb)<=TOL;
 const m=new Uint8Array(W*H),stack=[x0,y0];
 while(stack.length){const y=stack.pop();let x=stack.pop();
  let i=y*W+x;while(x>=0&&!m[i]&&same(i*4)){x--;i--}x++;i++;
  let up=false,dn=false;
  while(x<W&&!m[i]&&same(i*4)){m[i]=1;
   if(y>0){const u=i-W;if(!m[u]&&same(u*4)){if(!up){stack.push(x,y-1);up=true}}else up=false}
   if(y<H-1){const b=i+W;if(!m[b]&&same(b*4)){if(!dn){stack.push(x,y+1);dn=true}}else dn=false}
   x++;i++}
 }
 const paint=i=>{const k=i*4;d[k]=fr;d[k+1]=fg;d[k+2]=fb;d[k+3]=255};
 for(let y=0;y<H;y++){const r=y*W;for(let x=0;x<W;x++){const i=r+x;if(m[i]===1){paint(i);
  if(x>0&&!m[i-1])paint(i-1);if(x<W-1&&!m[i+1])paint(i+1);if(y>0&&!m[i-W])paint(i-W);if(y<H-1&&!m[i+W])paint(i+W)}}}
 cx.putImageData(img,0,0);
}
function skApplyDraw(m){let st=SK.strokes.find(x=>x.id===m.id);if(!st){st={id:m.id,c:m.c,w:m.w,p:[]};if(m.f)st.f=1;SK.strokes.push(st)}
 if(st.f&&st.p.length)return;const from=st.p.length/2;st.p.push(...(m.p||[]));skDrawStroke(st,from)}
function skSetStrokes(list){SK.strokes=JSON.parse(JSON.stringify(list||[]));if(SK.cur&&!SK.strokes.some(s=>s.id===SK.cur.id)){SK.cur=null;SK.pid=null}skRedraw()}
function skPt(e){const r=cv.getBoundingClientRect();return [r3((e.clientX-r.left)/r.width),r3((e.clientY-r.top)/r.height)]}
function canDraw(){const v=App.skv;return v&&v.phase==='draw'&&v.drawer===App.me.id}
cv.addEventListener('pointerdown',e=>{if(!canDraw())return;
 if(e.pointerType==='pen')SK.penAt=Date.now();
 else if(e.pointerType==='touch'&&Date.now()-SK.penAt<2500)return; // dlan na ekranu dok pišeš S Penom
 if(e.button>0)return;
 if(SK.cur&&SK.pid!==e.pointerId)return; // drugi prst ne prekida potez
 e.preventDefault();const [x,y]=skPt(e);
 if(SK.tool==='fill'){if(SK.strokes.filter(s=>s.f).length>=SK_MAXFILL){toast('Previše popunjavanja – očisti ili vrati korak');return}
  const st={id:uid().slice(0,12),c:SK.color,w:.01,p:[x,y],f:1};SK.strokes.push(st);skFill(st);act('sk_draw',{id:st.id,c:st.c,w:st.w,p:[x,y],f:1});sfx.click();return}
 try{cv.setPointerCapture(e.pointerId)}catch(_){}
 const er=SK.tool==='eraser';const st={id:uid().slice(0,12),c:er?'e':SK.color,w:SK_SIZES[SK.size]*(er?2.2:1),p:[x,y]};
 SK.strokes.push(st);SK.cur=st;SK.pid=e.pointerId;SK.sent=0;skDrawStroke(st,0);skQueue()});
cv.addEventListener('pointermove',e=>{const st=SK.cur;if(!st||e.pointerId!==SK.pid||!canDraw())return;e.preventDefault();
 if(e.pointerType==='pen')SK.penAt=Date.now();
 const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];const from=st.p.length/2;
 for(const ev of (evs.length?evs:[e])){const [x,y]=skPt(ev),n=st.p.length;if(Math.abs(st.p[n-2]-x)+Math.abs(st.p[n-1]-y)<.002)continue;st.p.push(x,y)}
 if(st.p.length/2>from)skDrawStroke(st,from);skQueue()});
const skUp=e=>{if(SK.cur&&(!e||e.pointerId===SK.pid)){skFlush();SK.cur=null;SK.pid=null}};
cv.addEventListener('pointerup',skUp);cv.addEventListener('pointercancel',skUp);cv.addEventListener('lostpointercapture',skUp);
cv.addEventListener('contextmenu',e=>e.preventDefault());
function skQueue(){if(!SK.flushT)SK.flushT=setTimeout(skFlush,70)}
function skFlush(){clearTimeout(SK.flushT);SK.flushT=0;const st=SK.cur;if(!st)return;const pts=st.p.slice(SK.sent);if(!pts.length)return;SK.sent=st.p.length;
 act('sk_draw',{id:st.id,c:st.c,w:st.w,p:pts})}
function skUndo(){if(!canDraw()||!SK.strokes.length)return;skUp();act('sk_undo')}
function skTools(){
 const T=(k,ic,ti)=>`<button type="button" class="tb${SK.tool===k?' on':''}" data-tool="${k}" title="${ti}" aria-label="${ti}">${ic}</button>`;
 $('#skTools').innerHTML=
  `<div class="cols">${SK_COLORS.map(c=>`<span class="col${SK.tool!=='eraser'&&SK.color===c?' on':''}" data-col="${c}" style="background:${skInk(c)}" title="Boja"></span>`).join('')}</div><span class="sep"></span>`+
  `<div class="tbs">${T('pen','✏️','Olovka')}${T('fill','🪣','Kantica – popuni dio')}${T('eraser','🧽','Gumica')}`+
  `<button type="button" class="tb" data-act="undo" title="Vrati korak (Ctrl+Z)" aria-label="Vrati korak">↶</button>`+
  `<button type="button" class="tb${SK.clrArm>Date.now()?' warn':''}" data-act="clear" title="Obriši sve" aria-label="Obriši sve">${SK.clrArm>Date.now()?'SIGUR?':'🗑'}</button>`+
  `${SK_SIZES.map((x,i)=>`<button type="button" class="tb${SK.size===i?' on':''}" data-size="${i}" title="Debljina ${i+1}" aria-label="Debljina ${i+1}"><span class="dot" style="width:${3+i*4}px;height:${3+i*4}px"></span></button>`).join('')}`+
  `<button type="button" class="tb bgt" data-bg="${SK.bg==='dark'?'paper':'dark'}" title="Pozadina: ${SK_BGS[SK.bg].t} – klikni za promjenu" aria-label="Promijeni pozadinu"><i style="background:${SK_BGS[SK.bg].c}"></i></button></div>`}
skTools();skApplyBg();
$('#skTools').addEventListener('click',e=>{const c=e.target.closest('[data-col]'),s=e.target.closest('[data-size]'),t=e.target.closest('[data-tool]'),a=e.target.closest('[data-act]'),b=e.target.closest('[data-bg]');
 if(c){SK.color=c.dataset.col;if(SK.tool==='eraser')SK.tool='pen'}
 else if(s){SK.size=+s.dataset.size;if(SK.tool==='fill')SK.tool='pen'}
 else if(t)SK.tool=t.dataset.tool;
 else if(a&&a.dataset.act==='undo')skUndo();
 else if(a&&a.dataset.act==='clear'){if(!canDraw()||!SK.strokes.length)return;
  if(SK.clrArm>Date.now()){SK.clrArm=0;skUp();act('sk_clear')}else{SK.clrArm=Date.now()+2500;setTimeout(()=>{if(SK.clrArm&&SK.clrArm<=Date.now()){SK.clrArm=0;skTools()}},2600)}}
 else if(b){const k=skBgKey(b.dataset.bg);LS.set('sk_bgpref',k);toast(SK_BGS[k].n.replace('Ploča','Crna ploča'));if(canDraw()||(App.skv&&App.skv.phase==='choose'&&App.skv.drawer===App.me.id))act('sk_bg',{bg:k})}
 else return;
 sfx.click();skTools()});
document.addEventListener('keydown',e=>{if(!onScreen('sSketch')||!canDraw())return;const tg=e.target&&e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA')return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();skUndo()}});
$('#skOv').addEventListener('click',e=>{const b=e.target.closest('[data-pick]');if(b){$$('#skOv [data-pick]').forEach(x=>x.disabled=true);act('sk_pick',{i:+b.dataset.pick})}});
$('#skPl').addEventListener('click',e=>{const p=e.target.closest('[data-pid]');if(p)openProfile(p.dataset.pid)});
