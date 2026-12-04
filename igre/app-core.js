// #Bash igre – aplikacija (sobe, lobi, chat, ruže, Ne ljuti se UI)
'use strict';
if(location.protocol==='http:'&&!/^(localhost|127\.0\.0\.1|192\.168\.|10\.)/.test(location.hostname))location.replace('https:'+location.href.slice(5));

const APP_VER='20261204d';
(async()=>{try{if(!/^https?:/.test(location.protocol))return;const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});const j=await r.json();
 if(j&&j.v&&j.v!==APP_VER){const k='nljc_rl_'+j.v;if(!sessionStorage.getItem(k)){sessionStorage.setItem(k,'1');location.replace(location.pathname+'?v='+j.v+location.hash)}}}catch(e){}})();
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const LS={get(k,d){try{const v=localStorage.getItem('nljc_'+k);return v?JSON.parse(v):d}catch(e){return d}},
 set(k,v){try{localStorage.setItem('nljc_'+k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem('nljc_'+k)}catch(e){}}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const rand4=()=>String(1000+Math.floor(Math.random()*9000));
const vib=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};
const isEmoji=t=>/^\p{Extended_Pictographic}(️)?$/u.test(t);
const AVATARS=['🦊','🐻','🐼','🐯','🦁','🐸','🐵','🐱','🐶','🐰','🦄','🐙','🐧','🦉','🐺','🐲','👑','😎','🤠','👻','💀','👽','🤖','💃','🕺','👸','🤴','🧛','🥷','🌸','⚡','🔥','🍀','🌙','⭐','🎮','⚽','🏀','🎸','🚗'];
const DEF_AV=['🦊','🐼','🐯','🐸'];
const EMOJIS=['😂','😡','😘','😎','😱','👏','🔥','💔','🙈','🤬','❤️','🍀'];
const PHRASES=['Ne ljuti se! 😄','Čekaj ti mene…','Bravo! 👏','Hajde, baci!','Brže malo 🐢','Ups 😅','Osveta stiže 😈','Sreća ti je 🍀','Dobra igra 🤝','Volim te ❤️','Haha 😂','Nemoj meni!'];
const THROWS=['🍅','🥚','💋','🌹','💩','👊','🧊','🎉','❤️','🍺'];
const PEER_PREFIX='bashigre-';
const ICE={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'},
 {urls:'turn:openrelay.metered.ca:80',username:'openrelayproject',credential:'openrelayproject'},
 {urls:'turn:openrelay.metered.ca:443',username:'openrelayproject',credential:'openrelayproject'},
 {urls:'turn:openrelay.metered.ca:443?transport=tcp',username:'openrelayproject',credential:'openrelayproject'}]};
const STEP=170,MAXP=5;
const maxP=lb=>lb&&lb.game==='bs'?2*([1,2,5].includes(+(lb.bs&&lb.bs.size))?+lb.bs.size:5):MAXP;
const INSTA='https://instagram.com/basa.gtm',DONATE='https://paypal.me/basagtm';
const SK_DEF={rounds:3,time:80,hints:true,bg:0,cv:3,cats:Object.keys(typeof WORD_CATS!=='undefined'?WORD_CATS:{})};

const App={role:null,me:LS.get('me',null),peer:null,conn:null,conns:new Map(),lobby:null,game:null,st:null,shown:null,sk:null,skv:null,
 q:Promise.resolve(),pending:0,chat:[],unread:0,rot:0,lastThrow:0,lastRose:0,H:{},pel:{},code:'',profId:null};
if(!App.me||!App.me.id)App.me={id:uid(),nick:'',av:AVATARS[Math.floor(Math.random()*10)]};
if(!App.me.roses||typeof App.me.roses!=='object')App.me.roses={};
LS.set('me',App.me);

// ================= SOUND =================
const SFX={on:LS.get('snd',true)};let AC=null;
function ac(){if(!SFX.on)return null;try{if(!AC)AC=new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){return null}return AC}
function tone(f,d,type,vol,delay,f2){const c=ac();if(!c)return;const t=c.currentTime+(delay||0);const o=c.createOscillator(),g=c.createGain();
 o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol||.2,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+d+.03)}
function noise(d,vol,delay,freq,q){const c=ac();if(!c)return;const t=c.currentTime+(delay||0);const n=Math.max(1,Math.floor(c.sampleRate*d));
 const b=c.createBuffer(1,n,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
 const s=c.createBufferSource();s.buffer=b;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=freq||2000;f.Q.value=q||1.5;
 const g=c.createGain();g.gain.value=vol||.4;s.connect(f);f.connect(g);g.connect(c.destination);s.start(t)}
const sfx={
 dice(){for(let i=0;i<9;i++)noise(.035,.6,i*.065+Math.random()*.03,1400+Math.random()*2600,2.2);noise(.09,.7,.66,380,1)},
 step(k){tone(520+k*28,.06,'triangle',.11)},exit(){tone(330,.2,'triangle',.2,0,880)},
 cap(){tone(900,.38,'sawtooth',.1,0,90);noise(.16,.8,.05,240,1)},
 home(){[784,988,1175].forEach((f,i)=>tone(f,.28,'sine',.15,i*.09))},
 win(){[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,.32,'triangle',.17,i*.13))},
 turn(){tone(880,.12,'sine',.12);tone(1320,.22,'sine',.1,.1)},pop(){tone(600,.09,'sine',.1,0,1000)},
 join(){tone(660,.1,'sine',.12);tone(990,.16,'sine',.12,.1)},
 rose(){[1047,1319,1568,2093,1568,2093].forEach((f,i)=>tone(f,.4,'sine',.09,i*.11))},
 ok(){[880,1109,1319].forEach((f,i)=>tone(f,.2,'triangle',.14,i*.07))},tick(){tone(1000,.04,'square',.04)},
 click(){tone(1200,.03,'sine',.05)}};
document.addEventListener('pointerdown',()=>ac(),{once:true});

// ================= UI HELPERS =================
function toast(t,ms){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('on'),ms||2600)}
function showScreen(id){$$('.screen').forEach(s=>s.classList.toggle('on',s.id===id));ovl('drawer',false);window.scrollTo(0,0)}
function onScreen(id){return $('#'+id).classList.contains('on')}
function ovl(id,on){$('#'+id).classList.toggle('on',on)}
function setNet(ok){App.netOk=ok;const e=$('#gNet');if(e)e.classList.toggle('bad',!ok)}
function logoSVG(){return `<svg viewBox="0 0 400 160" aria-label="#Bash igre"><text x="6" y="98" font-size="100">#Bash</text>
 <text class="t2" x="268" y="140" font-size="52">igre</text><path class="ul" d="M24 120 C 110 108, 190 112, 252 118"/></svg>`}
function drawLogo(el){if(!el)return;el.innerHTML=logoSVG();el.classList.remove('draw','done');void el.offsetWidth;el.classList.add('draw')}
document.addEventListener('click',e=>{const c=e.target.closest('[data-close]');if(c){ovl(c.dataset.close,false);return}
 const m=e.target.closest('[data-menu]');if(m){openDrawer();return}
 if(e.target.classList&&e.target.classList.contains('ovl')&&e.target.id!=='count')ovl(e.target.id,false)});

