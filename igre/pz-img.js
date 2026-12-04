// #Bash igre – Slagalica: galerija slika koje se crtaju kodom (iste na svakom uređaju, bez preuzimanja)
'use strict';
const PZ_W=1500,PZ_H=1000;
function pzRng(seed){let s=(seed>>>0)||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const PZ_G={
 lin(c,x0,y0,x1,y1,st){const g=c.createLinearGradient(x0,y0,x1,y1);st.forEach(([o,col])=>g.addColorStop(o,col));return g},
 rad(c,x,y,r0,r1,st){const g=c.createRadialGradient(x,y,r0,x,y,r1);st.forEach(([o,col])=>g.addColorStop(o,col));return g},
 sky(c,W,H,st){c.fillStyle=PZ_G.lin(c,0,0,0,H,st);c.fillRect(0,0,W,H)},
 sun(c,x,y,r,col,glow){c.fillStyle=PZ_G.rad(c,x,y,r*.2,r*(glow||4),[[0,col],[.25,col+'88'],[1,col+'00']]);c.fillRect(x-r*5,y-r*5,r*10,r*10);c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()},
 // greben planina: niz tačaka sa šumom
 ridge(c,R,W,H,base,amp,rough,col,steps){steps=steps||90;const pts=[];let y=base,v=0;for(let i=0;i<=steps;i++){v+=(R()-.5)*rough;v*=.86;y+=v;y=Math.min(base+amp,Math.max(base-amp,y));pts.push([i/steps*W,y])}
  c.fillStyle=col;c.beginPath();c.moveTo(0,H);pts.forEach(p=>c.lineTo(p[0],p[1]));c.lineTo(W,H);c.closePath();c.fill();return pts},
 peaks(c,R,W,H,base,hgt,n,col,snow){c.fillStyle=col;c.beginPath();c.moveTo(0,H);c.lineTo(0,base);const tops=[];
  for(let i=0;i<n;i++){const x=(i+.5)/n*W+(R()-.5)*W/n*.6,h=hgt*(.55+R()*.45);tops.push([x,base-h]);c.lineTo(x-W/n*.5,base-h*.25*R());c.lineTo(x,base-h)}
  c.lineTo(W,base);c.lineTo(W,H);c.closePath();c.fill();
  if(snow){c.fillStyle=snow;tops.forEach(([x,y])=>{const s=40+R()*30;c.beginPath();c.moveTo(x,y);c.lineTo(x-s,y+s*1.1);c.lineTo(x-s*.4,y+s*.8);c.lineTo(x,y+s*1.2);c.lineTo(x+s*.5,y+s*.85);c.lineTo(x+s*.9,y+s*1.05);c.closePath();c.fill()})}},
 cloud(c,x,y,s,col){c.fillStyle=col;[[0,0,1],[.8,-.25,.8],[1.6,0,.9],[.5,.25,.85],[1.2,.25,.8],[-.6,.15,.7],[2.2,.2,.6]].forEach(([dx,dy,r])=>{c.beginPath();c.arc(x+dx*s,y+dy*s,r*s*.75,0,7);c.fill()})},
 stars(c,R,W,H,n,maxY){for(let i=0;i<n;i++){const a=R();c.fillStyle=`rgba(255,255,255,${.3+R()*.7})`;c.beginPath();c.arc(R()*W,R()*maxY,a<.95?R()*1.6+.3:2.4,0,7);c.fill()}},
 pine(c,x,y,h,col){c.fillStyle=col;const w=h*.38;for(let k=0;k<4;k++){const yy=y-h*(k*.22),ww=w*(1-k*.2);c.beginPath();c.moveTo(x,yy-h*.42);c.lineTo(x-ww,yy);c.lineTo(x+ww,yy);c.closePath();c.fill()}c.fillRect(x-h*.04,y-2,h*.08,h*.1)},
 tree(c,x,y,h,trunk,leaf,R){c.fillStyle=trunk;c.fillRect(x-h*.05,y-h*.55,h*.1,h*.55);const n=6;for(let i=0;i<n;i++){c.fillStyle=leaf[i%leaf.length];c.beginPath();c.arc(x+(R()-.5)*h*.5,y-h*.6-(R())*h*.35,h*(.18+R()*.12),0,7);c.fill()}},
 water(c,R,y,W,H,top,bot,lines){c.fillStyle=PZ_G.lin(c,0,y,0,H,[[0,top],[1,bot]]);c.fillRect(0,y,W,H-y);if(lines){c.strokeStyle=lines;for(let i=0;i<70;i++){const yy=y+Math.pow(R(),1.6)*(H-y),w=20+R()*90*(1+(yy-y)/(H-y));c.lineWidth=1+(yy-y)/(H-y)*2.5;c.beginPath();const x=R()*W;c.moveTo(x,yy);c.lineTo(x+w,yy);c.stroke()}}},
 reflect(c,R,x,y,w,col){for(let i=0;i<26;i++){const yy=y+i*9+R()*4,ww=w*(1-i/30)*(.5+R()*.6);c.fillStyle=col;c.globalAlpha=.75-i*.025;c.fillRect(x-ww/2+(R()-.5)*20,yy,ww,3+R()*3)}c.globalAlpha=1},
 house(c,x,y,w,h,wall,roof,win){c.fillStyle=wall;c.fillRect(x,y-h,w,h);c.fillStyle=roof;c.beginPath();c.moveTo(x-w*.12,y-h);c.lineTo(x+w/2,y-h-w*.55);c.lineTo(x+w*1.12,y-h);c.closePath();c.fill();
  if(win){c.fillStyle=win;c.fillRect(x+w*.15,y-h*.72,w*.25,h*.28);c.fillRect(x+w*.6,y-h*.72,w*.25,h*.28);c.fillStyle='#5a3a22';c.fillRect(x+w*.4,y-h*.42,w*.2,h*.42)}},
 flower(c,x,y,r,pet,mid,n){n=n||6;c.fillStyle=pet;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;c.beginPath();c.ellipse(x+Math.cos(a)*r*.7,y+Math.sin(a)*r*.7,r*.55,r*.32,a,0,7);c.fill()}c.fillStyle=mid;c.beginPath();c.arc(x,y,r*.38,0,7);c.fill()},
 blob(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()},
 noise(c,R,W,H,n,a){for(let i=0;i<n;i++){c.fillStyle=`rgba(${R()<.5?'255,255,255':'0,0,0'},${a*R()})`;c.fillRect(R()*W,R()*H,2,2)}}
};
const PZ_IMGS=[
 {n:'Zalazak u planinama',e:'🏔',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#2b1055'],[.45,'#d1495b'],[.7,'#f7a35c'],[1,'#ffe8a1']]);G.sun(c,W*.62,H*.56,70,'#fff1b8',5);
  G.peaks(c,R,W,H,H*.62,330,6,'#5b2a6e','#f6d6e8');G.peaks(c,R,W,H,H*.72,220,8,'#3b1b4f');G.ridge(c,R,W,H,H*.8,60,22,'#24123a');G.ridge(c,R,W,H,H*.9,40,18,'#150a24');
  for(let i=0;i<40;i++)G.pine(c,R()*W,H*.93+R()*H*.07,50+R()*70,'#0b0614')}},
 {n:'Plaža i palme',e:'🏝',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#3fa9f5'],[.6,'#a8e0ff'],[1,'#fff']]);G.sun(c,W*.18,H*.18,60,'#fffbe0',3);
  for(let i=0;i<5;i++)G.cloud(c,R()*W,60+R()*200,30+R()*30,'rgba(255,255,255,.85)');
  G.water(c,R,H*.55,W,H,'#0a8fc9','#38d1c9','rgba(255,255,255,.35)');
  c.fillStyle=G.lin(c,0,H*.72,0,H,[[0,'#f3d9a4'],[1,'#e2b76b']]);c.beginPath();c.moveTo(0,H*.78);c.bezierCurveTo(W*.3,H*.7,W*.7,H*.82,W,H*.74);c.lineTo(W,H);c.lineTo(0,H);c.fill();
  c.strokeStyle='rgba(255,255,255,.8)';c.lineWidth=5;c.beginPath();c.moveTo(0,H*.775);c.bezierCurveTo(W*.3,H*.695,W*.7,H*.815,W,H*.735);c.stroke();
  const palm=(x,y,h,lean)=>{c.strokeStyle='#7a4e2a';c.lineWidth=18;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+lean*.4,y-h*.6,x+lean,y-h);c.stroke();
   const tx=x+lean,ty=y-h;for(let i=0;i<8;i++){const a=i/8*Math.PI*2;c.strokeStyle=i%2?'#1f8a3b':'#2fb24c';c.lineWidth=14;c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo(tx+Math.cos(a)*90,ty+Math.sin(a)*40-50,tx+Math.cos(a)*170,ty+Math.sin(a)*60+40);c.stroke()}
   G.blob(c,tx+8,ty+14,13,'#6b3f1d');G.blob(c,tx-10,ty+16,12,'#6b3f1d')};
  palm(W*.8,H*.95,520,-120);palm(W*.9,H*.98,380,60);palm(W*.12,H*.97,300,80)}},
 {n:'Noćni grad',e:'🌃',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#050816'],[.6,'#1b1f4a'],[1,'#5a2d82']]);G.stars(c,R,W,H,250,H*.5);G.blob(c,W*.82,H*.16,48,'#f5f3ce');G.blob(c,W*.82+18,H*.16-10,44,'#121540');
  const layer=(n,hmin,hmax,col,win,wp)=>{let x=-20;while(x<W){const w=50+R()*110,h=hmin+R()*(hmax-hmin);c.fillStyle=col;c.fillRect(x,H-h,w,h);
   if(R()<.3){c.fillRect(x+w*.4,H-h-50,6,50)}
   for(let yy=H-h+14;yy<H-10;yy+=22)for(let xx=x+8;xx<x+w-12;xx+=16)if(R()<wp){c.fillStyle=win[Math.floor(R()*win.length)];c.fillRect(xx,yy,9,12)}x+=w+R()*8}};
  layer(0,250,520,'#141834',['#2c3a7a'],.3);layer(0,150,420,'#0c0f22',['#ffd76a','#ffe9a8','#8fd3ff','#ff9de2'],.45);
  c.fillStyle='#07080f';c.fillRect(0,H*.94,W,H*.06)}},
 {n:'Jezero u šumi',e:'🌲',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#8ec5fc'],[1,'#e0f7ff']]);G.peaks(c,R,W,H,H*.5,260,5,'#6f8fb5','#ffffff');
  G.ridge(c,R,W,H,H*.5,30,14,'#2f5d50');for(let i=0;i<120;i++)G.pine(c,R()*W,H*.52+R()*20,60+R()*80,R()<.5?'#1c4436':'#255a45');
  G.water(c,R,H*.56,W,H,'#4f8fb8','#1d4a63','rgba(255,255,255,.25)');
  c.save();c.globalAlpha=.35;c.translate(0,H*1.12);c.scale(1,-1);for(let i=0;i<60;i++)G.pine(c,R()*W,H*.56+R()*10,50+R()*60,'#1c4436');c.restore();
  c.fillStyle='#3b6b2a';c.beginPath();c.moveTo(0,H);c.lineTo(0,H*.82);c.quadraticCurveTo(W*.2,H*.78,W*.35,H);c.fill();
  for(let i=0;i<14;i++)G.pine(c,R()*W*.25,H*.9+R()*H*.1,120+R()*80,'#0f2d22')}},
 {n:'Pustinja i kaktusi',e:'🌵',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#ff7e5f'],[.5,'#feb47b'],[1,'#ffe3b3']]);G.sun(c,W*.5,H*.42,110,'#fff4d6',2.6);
  G.ridge(c,R,W,H,H*.55,50,10,'#d9895b');G.ridge(c,R,W,H,H*.66,60,12,'#c46a3e');
  c.fillStyle=G.lin(c,0,H*.7,0,H,[[0,'#e9a361'],[1,'#b8622f']]);c.beginPath();c.moveTo(0,H*.78);c.bezierCurveTo(W*.35,H*.66,W*.6,H*.9,W,H*.74);c.lineTo(W,H);c.lineTo(0,H);c.fill();
  const cact=(x,y,h)=>{c.fillStyle='#2e7d4f';c.strokeStyle='#2e7d4f';c.lineCap='round';c.lineWidth=h*.16;c.beginPath();c.moveTo(x,y);c.lineTo(x,y-h);c.stroke();
   c.lineWidth=h*.11;c.beginPath();c.moveTo(x,y-h*.45);c.lineTo(x-h*.28,y-h*.45);c.lineTo(x-h*.28,y-h*.75);c.stroke();c.beginPath();c.moveTo(x,y-h*.6);c.lineTo(x+h*.25,y-h*.6);c.lineTo(x+h*.25,y-h*.88);c.stroke()};
  cact(W*.2,H*.93,300);cact(W*.75,H*.88,220);cact(W*.9,H*.97,160);cact(W*.45,H*.86,110)}},
 {n:'Polarna svjetlost',e:'🌌',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#020b1c'],[1,'#0c2a3f']]);G.stars(c,R,W,H,400,H*.8);
  c.globalCompositeOperation='lighter';for(let k=0;k<3;k++){const col=['#29ff9d','#36d4ff','#b06bff'][k];for(let i=0;i<120;i++){const x=i/120*W,y=H*(.25+.1*k)+Math.sin(i*.09+k)*70+Math.sin(i*.031)*50;
   c.fillStyle=G.lin(c,x,y-200,x,y+30,[[0,col+'00'],[.75,col+'55'],[1,col+'00']]);c.fillRect(x,y-200,W/120+1,230)}}c.globalCompositeOperation='source-over';
  G.peaks(c,R,W,H,H*.78,180,7,'#06121f','#9fb6cc');G.water(c,R,H*.86,W,H,'#08192b','#030a14',null);for(let i=0;i<30;i++)G.pine(c,R()*W,H*.87,40+R()*40,'#02060c')}},
 {n:'Baloni na nebu',e:'🎈',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#6ec6ff'],[1,'#fde2ff']]);for(let i=0;i<7;i++)G.cloud(c,R()*W,R()*H*.7,25+R()*35,'rgba(255,255,255,.8)');
  G.ridge(c,R,W,H,H*.82,40,10,'#8bc34a');G.ridge(c,R,W,H,H*.9,30,10,'#5f9e2f');
  const cols=[['#ff595e','#ffca3a'],['#1982c4','#8ac926'],['#6a4c93','#ff924c'],['#ff4fa3','#fff'],['#00c2a8','#ffd166'],['#ef476f','#118ab2']];
  for(let i=0;i<9;i++){const x=80+R()*(W-160),y=120+R()*(H*.6),r=40+R()*70,[a,b]=cols[i%cols.length];
   for(let s=0;s<6;s++){c.fillStyle=s%2?a:b;c.beginPath();c.ellipse(x,y,r*(1-s/6),r*1.15,0,0,7);c.fill()}
   c.strokeStyle='#5a3a22';c.lineWidth=2;c.beginPath();c.moveTo(x-r*.5,y+r);c.lineTo(x-r*.2,y+r*1.6);c.moveTo(x+r*.5,y+r);c.lineTo(x+r*.2,y+r*1.6);c.stroke();c.fillStyle='#8d5a3b';c.fillRect(x-r*.22,y+r*1.55,r*.44,r*.3)}}},
 {n:'Podvodni svijet',e:'🐠',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#3fd0f5'],[.5,'#1279b8'],[1,'#062a5a']]);
  c.globalAlpha=.12;c.fillStyle='#fff';for(let i=0;i<8;i++){c.beginPath();const x=R()*W;c.moveTo(x,0);c.lineTo(x+60,0);c.lineTo(x+260,H);c.lineTo(x+140,H);c.fill()}c.globalAlpha=1;
  c.fillStyle='#e8c77d';c.beginPath();c.moveTo(0,H*.85);c.quadraticCurveTo(W*.5,H*.75,W,H*.88);c.lineTo(W,H);c.lineTo(0,H);c.fill();
  const coral=['#ff6f91','#ff9671','#ffc75f','#d65db1','#f9f871'];for(let i=0;i<18;i++){const x=R()*W,y=H*.85+R()*H*.1,col=coral[i%5];c.strokeStyle=col;c.lineCap='round';
   const br=(x,y,a,l,w)=>{if(l<12)return;const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();br(x2,y2,a-.4-R()*.3,l*.72,w*.75);br(x2,y2,a+.4+R()*.3,l*.72,w*.75)};br(x,y,-Math.PI/2,50+R()*40,12)}
  for(let i=0;i<14;i++){const x=R()*W,y=H*.15+R()*H*.6,s=20+R()*30,d=R()<.5?1:-1,col=['#ff8c1a','#ffd400','#00e0ff','#ff3d7f','#7cff01'][i%5];
   c.fillStyle=col;c.beginPath();c.ellipse(x,y,s,s*.55,0,0,7);c.fill();c.beginPath();c.moveTo(x-d*s*.8,y);c.lineTo(x-d*s*1.6,y-s*.6);c.lineTo(x-d*s*1.6,y+s*.6);c.fill();
   c.fillStyle='#fff';c.fillRect(x-s*.1,y-s*.5,s*.18,s);G.blob(c,x+d*s*.5,y-s*.12,s*.12,'#111')}
  c.fillStyle='rgba(255,255,255,.5)';for(let i=0;i<40;i++){c.beginPath();c.arc(R()*W,R()*H,2+R()*6,0,7);c.fill()}}},
 {n:'Svemir i planete',e:'🪐',f(c,W,H,R){const G=PZ_G;c.fillStyle='#03030c';c.fillRect(0,0,W,H);
  c.globalCompositeOperation='lighter';[['#ff2fa0',.3,.4],['#3a6bff',.7,.6],['#7b2fff',.5,.2]].forEach(([col,x,y])=>{c.fillStyle=G.rad(c,W*x,H*y,10,500,[[0,col+'66'],[1,col+'00']]);c.fillRect(0,0,W,H)});c.globalCompositeOperation='source-over';
  G.stars(c,R,W,H,600,H);
  c.fillStyle=G.rad(c,W*.3,H*.62,30,260,[[0,'#ffd28a'],[.6,'#e07b39'],[1,'#7a2e12']]);c.beginPath();c.arc(W*.33,H*.65,240,0,7);c.fill();
  c.strokeStyle='rgba(255,220,170,.7)';c.lineWidth=16;c.beginPath();c.ellipse(W*.33,H*.65,420,70,-.25,0,7);c.stroke();
  c.fillStyle=G.rad(c,W*.78,H*.25,10,110,[[0,'#9ff'],[.7,'#2a7fff'],[1,'#123']]);c.beginPath();c.arc(W*.78,H*.25,100,0,7);c.fill();
  G.blob(c,W*.9,H*.75,40,'#b9b9c9');G.blob(c,W*.9-10,H*.75-8,10,'#9a9aac');G.blob(c,W*.9+14,H*.75+12,7,'#9a9aac')}},
 {n:'Polje suncokreta',e:'🌻',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#4fb3ff'],[1,'#d9f1ff']]);for(let i=0;i<6;i++)G.cloud(c,R()*W,40+R()*220,30+R()*30,'#fff');
  G.ridge(c,R,W,H,H*.45,30,8,'#6aa84f');c.fillStyle='#3f7d20';c.fillRect(0,H*.5,W,H*.5);
  const arr=[];for(let i=0;i<260;i++){const y=H*.48+Math.pow(R(),1.7)*H*.6;arr.push([R()*W,y])}arr.sort((a,b)=>a[1]-b[1]);
  arr.forEach(([x,y])=>{const s=8+(y-H*.48)/(H*.5)*70;c.strokeStyle='#2d6a17';c.lineWidth=s*.12;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+s*2);c.stroke();G.flower(c,x,y,s,'#ffc300','#6b3e12',12)})}},
 {n:'Jesenja šuma',e:'🍁',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#ffd39b'],[1,'#fff3e0']]);G.ridge(c,R,W,H,H*.55,40,10,'#d98e4a');
  c.fillStyle='#a5672f';c.fillRect(0,H*.7,W,H*.3);c.fillStyle='#c98b46';c.beginPath();c.moveTo(W*.45,H);c.quadraticCurveTo(W*.5,H*.8,W*.52,H*.7);c.lineTo(W*.55,H*.7);c.quadraticCurveTo(W*.6,H*.8,W*.75,H);c.fill();
  for(let i=0;i<34;i++){const x=R()*W,y=H*.62+R()*H*.35;G.tree(c,x,y,120+(y-H*.6)*1.2,'#4a2a14',['#e85d04','#f48c06','#dc2f02','#ffba08','#9d0208'],R)}
  for(let i=0;i<200;i++)G.blob(c,R()*W,H*.72+R()*H*.28,3+R()*5,['#e85d04','#ffba08','#dc2f02'][i%3])}},
 {n:'Zimsko selo',e:'❄️',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#1e2a5a'],[1,'#7a8cc4']]);G.stars(c,R,W,H,150,H*.4);G.blob(c,W*.15,H*.15,40,'#fffbe6');
  G.peaks(c,R,W,H,H*.6,230,6,'#a9b8dc','#fff');c.fillStyle='#eef3ff';c.beginPath();c.moveTo(0,H*.72);c.quadraticCurveTo(W*.5,H*.6,W,H*.7);c.lineTo(W,H);c.lineTo(0,H);c.fill();
  for(let i=0;i<9;i++){const x=W*.08+i*W*.1+R()*30,y=H*.78+R()*H*.12;G.house(c,x,y,90+R()*40,70+R()*30,['#b5523b','#d9a066','#7a8aa3'][i%3],'#f5f8ff','#ffd76a')}
  for(let i=0;i<25;i++)G.pine(c,R()*W,H*.72+R()*H*.25,60+R()*70,'#1f4e45');
  c.fillStyle='#fff';for(let i=0;i<350;i++){c.globalAlpha=.4+R()*.6;c.beginPath();c.arc(R()*W,R()*H,1+R()*3,0,7);c.fill()}c.globalAlpha=1}},
 {n:'Svjetionik',e:'🗼',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#2c3e7a'],[.55,'#f28b82'],[1,'#ffd5a5']]);G.sun(c,W*.3,H*.58,60,'#ffe9c4',3);
  G.water(c,R,H*.6,W,H,'#3a5a99','#152447','rgba(255,220,200,.35)');G.reflect(c,R,W*.3,H*.6,170,'#ffd9b0');
  c.fillStyle='#3b3b4a';c.beginPath();c.moveTo(W*.55,H);c.lineTo(W*.6,H*.68);c.quadraticCurveTo(W*.78,H*.62,W*.95,H*.7);c.lineTo(W,H*.72);c.lineTo(W,H);c.fill();
  const x=W*.75,top=H*.2,bot=H*.66;for(let i=0;i<6;i++){c.fillStyle=i%2?'#d62828':'#f8f9fa';const y0=top+(bot-top)*i/6,y1=top+(bot-top)*(i+1)/6,w0=36+i*6,w1=36+(i+1)*6;c.beginPath();c.moveTo(x-w0,y0);c.lineTo(x+w0,y0);c.lineTo(x+w1,y1);c.lineTo(x-w1,y1);c.fill()}
  c.fillStyle='#222';c.fillRect(x-44,top-60,88,60);c.fillStyle='#ffe066';c.fillRect(x-32,top-52,64,44);c.fillStyle='#222';c.beginPath();c.moveTo(x-50,top-60);c.lineTo(x,top-100);c.lineTo(x+50,top-60);c.fill();
  c.globalCompositeOperation='lighter';c.fillStyle=G.lin(c,x,0,0,0,[[0,'rgba(255,240,170,.55)'],[1,'rgba(255,240,170,0)']]);c.beginPath();c.moveTo(x,top-30);c.lineTo(0,top-140);c.lineTo(0,top+90);c.fill();c.globalCompositeOperation='source-over'}},
 {n:'Jedrilice',e:'⛵',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#56ccf2'],[1,'#e0f7fa']]);for(let i=0;i<5;i++)G.cloud(c,R()*W,40+R()*200,30+R()*40,'#fff');G.ridge(c,R,W,H,H*.5,25,8,'#7aa39a');
  G.water(c,R,H*.52,W,H,'#2a9df4','#0b4f8a','rgba(255,255,255,.4)');
  const boat=(x,y,s,col)=>{c.fillStyle='#5a3a22';c.beginPath();c.moveTo(x-s,y);c.lineTo(x+s,y);c.lineTo(x+s*.75,y+s*.3);c.lineTo(x-s*.75,y+s*.3);c.fill();c.fillStyle='#3d2b1f';c.fillRect(x-2,y-s*1.8,4,s*1.8);
   c.fillStyle=col;c.beginPath();c.moveTo(x+4,y-s*1.75);c.lineTo(x+s*.95,y-s*.12);c.lineTo(x+4,y-s*.12);c.fill();c.fillStyle='#fff';c.beginPath();c.moveTo(x-4,y-s*1.5);c.lineTo(x-s*.8,y-s*.12);c.lineTo(x-4,y-s*.12);c.fill()};
  [[.2,.62,60,'#ff595e'],[.5,.7,90,'#ffca3a'],[.8,.6,50,'#8ac926'],[.68,.85,130,'#f8f9fa'],[.35,.58,35,'#1982c4']].sort((a,b)=>a[1]-b[1]).forEach(([x,y,s,col])=>boat(W*x,H*y,s,col))}},
 {n:'Dugine livade',e:'🌈',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#89f7fe'],[1,'#e8fdff']]);
  ['#ff595e','#ff924c','#ffca3a','#8ac926','#1982c4','#6a4c93'].forEach((col,i)=>{c.strokeStyle=col;c.globalAlpha=.8;c.lineWidth=34;c.beginPath();c.arc(W*.5,H*.95,560-i*34,Math.PI,0);c.stroke()});c.globalAlpha=1;
  for(let i=0;i<4;i++)G.cloud(c,R()*W,60+R()*160,35+R()*25,'#fff');
  ['#a3e048','#7ac943','#57a639','#3c8a2e'].forEach((col,i)=>{c.fillStyle=col;c.beginPath();c.moveTo(0,H);const y=H*(.62+i*.09);c.lineTo(0,y);for(let x=0;x<=W;x+=50)c.lineTo(x,y+Math.sin(x*.004+i*2)*45);c.lineTo(W,H);c.fill()});
  for(let i=0;i<120;i++)G.flower(c,R()*W,H*.75+R()*H*.25,6+R()*8,['#fff','#ff4fa3','#ffd60a','#c77dff'][i%4],'#ffb703',5)}},
 {n:'Mandala',e:'🔆',f(c,W,H,R){const G=PZ_G;c.fillStyle=G.rad(c,W/2,H/2,0,W*.7,[[0,'#2b0a3d'],[1,'#0a0414']]);c.fillRect(0,0,W,H);const cx=W/2,cy=H/2;
  const pal=['#ff006e','#fb5607','#ffbe0b','#8338ec','#3a86ff','#06d6a0'];
  for(let ring=11;ring>=1;ring--){const n=6+ring*3,r=ring*44,col=pal[ring%pal.length],col2=pal[(ring+2)%pal.length];
   for(let i=0;i<n;i++){const a=i/n*Math.PI*2;c.save();c.translate(cx+Math.cos(a)*r,cy+Math.sin(a)*r);c.rotate(a);c.fillStyle=col;c.beginPath();c.ellipse(0,0,26,12+ring,0,0,7);c.fill();c.fillStyle=col2;c.beginPath();c.arc(0,0,6,0,7);c.fill();c.restore()}}
  G.blob(c,cx,cy,34,'#ffbe0b');G.blob(c,cx,cy,16,'#ff006e');
  for(let i=0;i<4;i++){const x=i%2?W*.06:W*.94,y=i<2?H*.1:H*.9;for(let k=0;k<12;k++){const a=k/12*Math.PI*2;c.fillStyle=pal[k%6];c.beginPath();c.arc(x+Math.cos(a)*60,y+Math.sin(a)*60,12,0,7);c.fill()}}}},
 {n:'Vitraž',e:'🪟',f(c,W,H,R){const pal=['#e63946','#f1c453','#2a9d8f','#264653','#e76f51','#8ecae6','#9b5de5','#06d6a0','#ffb703'];
  const pts=[];for(let i=0;i<70;i++)pts.push([R()*W,R()*H]);const S=12;
  for(let y=0;y<H;y+=S)for(let x=0;x<W;x+=S){let b=0,bd=1e18;pts.forEach((p,i)=>{const d=(p[0]-x)**2+(p[1]-y)**2;if(d<bd){bd=d;b=i}});c.fillStyle=pal[b%pal.length];c.fillRect(x,y,S,S)}
  c.globalAlpha=.25;c.fillStyle=PZ_G.rad(c,W*.3,H*.2,10,W,[[0,'#fff'],[1,'#000']]);c.fillRect(0,0,W,H);c.globalAlpha=1;
  c.strokeStyle='#15151a';c.lineWidth=5;for(let y=0;y<H;y+=S)for(let x=0;x<W;x+=S){const own=xx=>{let b=0,bd=1e18;pts.forEach((p,i)=>{const d=(p[0]-xx[0])**2+(p[1]-xx[1])**2;if(d<bd){bd=d;b=i}});return b};
   const a=own([x,y]);if(x+S<W&&own([x+S,y])!==a){c.beginPath();c.moveTo(x+S,y);c.lineTo(x+S,y+S);c.stroke()}if(y+S<H&&own([x,y+S])!==a){c.beginPath();c.moveTo(x,y+S);c.lineTo(x+S,y+S);c.stroke()}}}},
 {n:'Trešnjin cvijet',e:'🌸',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#ffd6e8'],[1,'#fff6fb']]);G.sun(c,W*.7,H*.35,120,'#ffffff',2);G.peaks(c,R,W,H,H*.7,260,1,'#b8a6d9','#fff');
  c.fillStyle='#a7d39b';c.fillRect(0,H*.82,W,H*.18);
  c.strokeStyle='#4a2c2a';c.lineCap='round';const br=(x,y,a,l,w,d)=>{const x2=x+Math.cos(a)*l,y2=y+Math.sin(a)*l;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
   if(d>5||l<20){for(let i=0;i<14;i++)G.flower(c,x2+(R()-.5)*90,y2+(R()-.5)*70,6+R()*9,R()<.5?'#ffb7d5':'#ff8fc0','#fff0f6',5);return}
   br(x2,y2,a-.35-R()*.35,l*.78,w*.7,d+1);br(x2,y2,a+.35+R()*.35,l*.75,w*.7,d+1)};br(W*.2,H,-Math.PI/2+.15,230,40,0);br(W*.95,H*.9,-Math.PI/2-.4,180,30,1);
  for(let i=0;i<120;i++){c.fillStyle='#ffb7d5';c.beginPath();c.ellipse(R()*W,R()*H,5,3,R()*3,0,7);c.fill()}}},
 {n:'Vulkan',e:'🌋',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#1a0b0b'],[.6,'#5c1a0b'],[1,'#c2410c']]);
  for(let i=0;i<40;i++)G.cloud(c,W*.5+(R()-.5)*W*.5,H*.25-R()*H*.3,30+R()*50,`rgba(${40+R()*40|0},${30+R()*20|0},${30+R()*20|0},.6)`);
  c.fillStyle='#2b1d1a';c.beginPath();c.moveTo(W*.1,H);c.lineTo(W*.42,H*.36);c.lineTo(W*.58,H*.36);c.lineTo(W*.9,H);c.fill();
  c.strokeStyle='#ff6a00';c.lineWidth=14;c.lineCap='round';for(let i=0;i<5;i++){c.beginPath();let x=W*(.45+i*.025),y=H*.37;c.moveTo(x,y);for(let k=0;k<10;k++){x+=(R()-.5)*60+(i-2)*14;y+=60;c.lineTo(x,y)}c.stroke()}
  c.globalCompositeOperation='lighter';c.fillStyle=G.rad(c,W*.5,H*.36,10,260,[[0,'rgba(255,200,60,.9)'],[1,'rgba(255,80,0,0)']]);c.fillRect(0,0,W,H*.8);
  for(let i=0;i<70;i++)G.blob(c,W*.5+(R()-.5)*300,H*.35-R()*300,2+R()*6,'#ffb347');c.globalCompositeOperation='source-over';
  G.ridge(c,R,W,H,H*.9,30,10,'#120807')}},
 {n:'Mostovi i stari grad',e:'🌉',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#7ec8e3'],[1,'#fdf5e6']]);for(let i=0;i<4;i++)G.cloud(c,R()*W,50+R()*120,30+R()*30,'#fff');
  G.ridge(c,R,W,H,H*.4,40,12,'#6c8f5a');
  const town=(x0,x1,y)=>{for(let x=x0;x<x1;){const w=60+R()*50,h=70+R()*90;G.house(c,x,y-R()*40,w,h,['#f2e8cf','#e9d8a6','#ddd2bc'][R()*3|0],'#9c4a2f','#3d5a80');x+=w+10}};
  town(-20,W*.38,H*.62);town(W*.62,W+20,H*.62);
  c.fillStyle='#ece6d8';c.fillRect(W*.6,H*.25,40,H*.4);c.beginPath();c.moveTo(W*.6-6,H*.25);c.lineTo(W*.6+20,H*.15);c.lineTo(W*.6+46,H*.25);c.fill();c.fillStyle='#ece6d8';c.beginPath();c.arc(W*.6+20,H*.15,6,0,7);c.fill();
  G.water(c,R,H*.7,W,H,'#4fb39b','#1f6f6a','rgba(255,255,255,.35)');
  c.fillStyle='#d8cfbf';c.beginPath();c.moveTo(W*.28,H*.63);c.quadraticCurveTo(W*.5,H*.42,W*.72,H*.63);c.lineTo(W*.72,H*.68);c.quadraticCurveTo(W*.5,H*.5,W*.28,H*.68);c.fill();
  c.fillStyle='#bfb5a3';c.fillRect(W*.25,H*.6,W*.04,H*.15);c.fillRect(W*.71,H*.6,W*.04,H*.15);
  c.globalAlpha=.35;c.fillStyle='#d8cfbf';c.beginPath();c.moveTo(W*.28,H*.77);c.quadraticCurveTo(W*.5,H*.98,W*.72,H*.77);c.lineTo(W*.72,H*.74);c.quadraticCurveTo(W*.5,H*.92,W*.28,H*.74);c.fill();c.globalAlpha=1}},
 {n:'Neonski retro',e:'🕹',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#0d0221'],[.55,'#2d1b69'],[.62,'#ff2a6d']]);G.stars(c,R,W,H,200,H*.5);
  const sx=W/2,sy=H*.5;for(let i=0;i<14;i++){c.fillStyle=G.lin(c,0,sy-240,0,sy,[[0,'#ffe66d'],[1,'#ff2a6d']]);}c.beginPath();c.arc(sx,sy,240,Math.PI,0);c.fill();
  c.fillStyle='#0d0221';for(let i=0;i<7;i++){const y=sy-20-i*26;c.fillRect(sx-260,y,520,4+i*1.6)}
  G.peaks(c,R,W,H,sy+2,150,6,'#1b0b3b');c.fillStyle='#120326';c.fillRect(0,sy,W,H-sy);c.strokeStyle='#ff2a6d';c.lineWidth=3;c.shadowColor='#ff2a6d';c.shadowBlur=12;
  for(let i=-20;i<=20;i++){c.beginPath();c.moveTo(sx+i*20,sy);c.lineTo(sx+i*160,H);c.stroke()}for(let k=0;k<14;k++){const y=sy+Math.pow(k/14,2)*(H-sy);c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke()}c.shadowBlur=0}},
 {n:'Mačići',e:'🐱',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#ffe5ec'],[1,'#ffc2d1']]);for(let i=0;i<30;i++)G.blob(c,R()*W,R()*H,10+R()*30,'rgba(255,255,255,.35)');
  c.fillStyle='#b5838d';c.fillRect(0,H*.78,W,H*.22);
  const cat=(x,y,s,fur,eye)=>{c.fillStyle=fur;c.beginPath();c.ellipse(x,y+s*.9,s*.95,s*.75,0,0,7);c.fill();c.beginPath();c.arc(x,y,s*.7,0,7);c.fill();
   c.beginPath();c.moveTo(x-s*.65,y-s*.25);c.lineTo(x-s*.5,y-s*1.05);c.lineTo(x-s*.1,y-s*.6);c.fill();c.beginPath();c.moveTo(x+s*.65,y-s*.25);c.lineTo(x+s*.5,y-s*1.05);c.lineTo(x+s*.1,y-s*.6);c.fill();
   c.fillStyle='#ffb3c6';c.beginPath();c.moveTo(x-s*.55,y-s*.4);c.lineTo(x-s*.48,y-s*.85);c.lineTo(x-s*.22,y-s*.58);c.fill();c.beginPath();c.moveTo(x+s*.55,y-s*.4);c.lineTo(x+s*.48,y-s*.85);c.lineTo(x+s*.22,y-s*.58);c.fill();
   G.blob(c,x-s*.27,y-s*.05,s*.15,eye);G.blob(c,x+s*.27,y-s*.05,s*.15,eye);G.blob(c,x-s*.27,y-s*.05,s*.07,'#111');G.blob(c,x+s*.27,y-s*.05,s*.07,'#111');G.blob(c,x-s*.24,y-s*.1,s*.035,'#fff');G.blob(c,x+s*.3,y-s*.1,s*.035,'#fff');
   c.fillStyle='#ff8fab';c.beginPath();c.moveTo(x-s*.08,y+s*.15);c.lineTo(x+s*.08,y+s*.15);c.lineTo(x,y+s*.25);c.fill();c.strokeStyle='#333';c.lineWidth=2;
   for(const d of[-1,1])for(let k=0;k<3;k++){c.beginPath();c.moveTo(x+d*s*.2,y+s*.25);c.lineTo(x+d*s*.75,y+s*.15+k*s*.1);c.stroke()}};
  cat(W*.25,H*.52,170,'#f4a259','#7cb518');cat(W*.55,H*.58,140,'#e5e5e5','#4cc9f0');cat(W*.8,H*.5,160,'#3d3d3d','#ffd60a');
  for(let i=0;i<4;i++){const x=W*(.1+i*.27),y=H*.9;G.blob(c,x,y,28,['#ff595e','#8ac926','#1982c4','#ffca3a'][i]);c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(x,y,20,0,4);c.stroke()}}},
 {n:'Kuće na obali',e:'🏘',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#48cae4'],[1,'#caf0f8']]);G.sun(c,W*.85,H*.15,50,'#fffde7',3);
  c.fillStyle='#8d99ae';c.beginPath();c.moveTo(0,H*.75);c.lineTo(0,H*.35);c.quadraticCurveTo(W*.4,H*.2,W*.75,H*.55);c.lineTo(W,H*.7);c.lineTo(W,H*.8);c.fill();
  const cols=['#ffadad','#ffd6a5','#fdffb6','#caffbf','#9bf6ff','#a0c4ff','#bdb2ff','#ffc6ff','#fff'];
  for(let row=0;row<6;row++)for(let i=0;i<12;i++){const x=i*W/11-20+(row%2)*40+R()*20,y=H*.38+row*H*.065+(x/W)*H*.16;if(y>H*.78||x>W*.8+row*30)continue;
   c.fillStyle=cols[(i*3+row)%cols.length];c.fillRect(x,y-55,80,62);c.fillStyle=R()<.5?'#c1121f':'#e85d04';c.beginPath();c.moveTo(x-6,y-55);c.lineTo(x+40,y-85);c.lineTo(x+86,y-55);c.fill();c.fillStyle='#023e8a';c.fillRect(x+12,y-40,16,18);c.fillRect(x+50,y-40,16,18)}
  G.water(c,R,H*.8,W,H,'#0096c7','#023e8a','rgba(255,255,255,.4)')}},
 {n:'Vodopad',e:'💦',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#b8f2e6'],[1,'#e0fbfc']]);
  c.fillStyle='#4a5759';c.fillRect(W*.25,0,W*.5,H*.7);c.fillStyle='#3a4a3f';c.fillRect(0,0,W*.3,H*.75);c.fillRect(W*.7,0,W*.3,H*.75);
  for(let i=0;i<90;i++)G.blob(c,R()<.5?R()*W*.32:W*.68+R()*W*.32,R()*H*.75,20+R()*40,['#2d6a4f','#40916c','#52b788','#1b4332'][i%4]);
  c.fillStyle=G.lin(c,0,0,0,H*.7,[[0,'#caf0f8'],[1,'#90e0ef']]);c.fillRect(W*.36,0,W*.28,H*.72);
  c.strokeStyle='rgba(255,255,255,.7)';for(let i=0;i<60;i++){c.lineWidth=1+R()*3;const x=W*.36+R()*W*.28;c.beginPath();c.moveTo(x,R()*H*.3);c.lineTo(x+(R()-.5)*6,H*.4+R()*H*.32);c.stroke()}
  G.water(c,R,H*.7,W,H,'#48cae4','#0077b6','rgba(255,255,255,.4)');for(let i=0;i<60;i++)G.blob(c,W*.5+(R()-.5)*W*.35,H*.72+(R()-.3)*40,10+R()*25,'rgba(255,255,255,.8)');
  for(let i=0;i<10;i++)G.blob(c,R()*W,H*.85+R()*H*.15,20+R()*30,'#6c757d')}},
 {n:'Farma',e:'🚜',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#74c0fc'],[1,'#e7f5ff']]);G.sun(c,W*.12,H*.14,55,'#fff3bf',3);for(let i=0;i<4;i++)G.cloud(c,R()*W,60+R()*140,30+R()*30,'#fff');
  ['#94d82d','#82c91e','#74b816','#66a80f'].forEach((col,i)=>{c.fillStyle=col;c.beginPath();c.moveTo(0,H);const y=H*(.5+i*.1);c.lineTo(0,y);c.quadraticCurveTo(W*.5,y-80+i*30,W,y+20);c.lineTo(W,H);c.fill()});
  c.strokeStyle='rgba(0,0,0,.12)';c.lineWidth=4;for(let i=0;i<20;i++){c.beginPath();c.moveTo(i*80-200,H);c.lineTo(W*.5,H*.65);c.stroke()}
  const bx=W*.62,by=H*.62;c.fillStyle='#c92a2a';c.fillRect(bx,by-200,260,200);c.fillStyle='#862e2e';c.beginPath();c.moveTo(bx-20,by-200);c.lineTo(bx+130,by-300);c.lineTo(bx+280,by-200);c.fill();
  c.strokeStyle='#fff';c.lineWidth=8;c.strokeRect(bx+80,by-120,100,120);c.beginPath();c.moveTo(bx+80,by-120);c.lineTo(bx+180,by);c.moveTo(bx+180,by-120);c.lineTo(bx+80,by);c.stroke();
  c.fillStyle='#ced4da';c.fillRect(bx+290,by-260,70,260);c.beginPath();c.arc(bx+325,by-260,35,Math.PI,0);c.fill();
  const cow=(x,y)=>{c.fillStyle='#fff';c.fillRect(x,y,110,55);c.fillRect(x+100,y-20,40,40);c.fillStyle='#212529';G.blob(c,x+30,y+20,14,'#212529');G.blob(c,x+75,y+30,12,'#212529');c.fillRect(x+8,y+55,10,30);c.fillRect(x+90,y+55,10,30)};cow(W*.15,H*.75);cow(W*.38,H*.82)}},
 {n:'Geometrija',e:'🔷',f(c,W,H,R){const pal=['#ef476f','#ffd166','#06d6a0','#118ab2','#073b4c','#f78c6b','#9b5de5'];const S=125;
  for(let y=0;y<H;y+=S)for(let x=0;x<W;x+=S){c.fillStyle=pal[R()*7|0];c.fillRect(x,y,S,S);c.fillStyle=pal[R()*7|0];const t=R()*4|0;c.beginPath();
   if(t===0){c.arc(x,y,S,0,Math.PI/2);c.lineTo(x,y)}else if(t===1){c.moveTo(x,y);c.lineTo(x+S,y);c.lineTo(x,y+S)}else if(t===2){c.arc(x+S/2,y+S/2,S*.38,0,7)}else{c.rect(x+S*.2,y+S*.2,S*.6,S*.6)}c.fill();
   if(R()<.35){c.fillStyle=pal[R()*7|0];c.beginPath();c.arc(x+S/2,y+S/2,S*.14,0,7);c.fill()}}}},
 {n:'Pejzaž s rijekom',e:'🏞',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#5aa9e6'],[1,'#d8f3ff']]);for(let i=0;i<5;i++)G.cloud(c,R()*W,50+R()*170,30+R()*35,'#fff');
  G.peaks(c,R,W,H,H*.5,250,4,'#7f8fa6','#f1f2f6');G.ridge(c,R,W,H,H*.55,40,12,'#4f772d');G.ridge(c,R,W,H,H*.68,50,14,'#31572c');
  c.fillStyle=G.lin(c,0,H*.55,0,H,[[0,'#90e0ef'],[1,'#0077b6']]);c.beginPath();c.moveTo(W*.48,H*.56);c.bezierCurveTo(W*.35,H*.7,W*.75,H*.75,W*.25,H);c.lineTo(W*.75,H);c.bezierCurveTo(W*.9,H*.75,W*.5,H*.7,W*.53,H*.56);c.fill();
  for(let i=0;i<40;i++){const x=R()*W,y=H*.62+R()*H*.35;if(Math.abs(x-W*.5)<W*.15)continue;G.tree(c,x,y,70+(y-H*.6)*.8,'#5c3d2e',['#2d6a4f','#40916c','#74c69d'],R)}}},
 {n:'Akvarel apstrakt',e:'🎨',f(c,W,H,R){c.fillStyle='#fffaf0';c.fillRect(0,0,W,H);const pal=['#ff6b6b','#feca57','#48dbfb','#1dd1a1','#5f27cd','#ff9ff3','#54a0ff'];
  c.globalCompositeOperation='multiply';for(let i=0;i<70;i++){const x=R()*W,y=R()*H,r=60+R()*200,col=pal[i%pal.length];c.fillStyle=PZ_G.rad(c,x,y,0,r,[[0,col+'aa'],[.7,col+'55'],[1,col+'00']]);c.beginPath();c.arc(x,y,r,0,7);c.fill()}
  c.globalCompositeOperation='source-over';c.strokeStyle='rgba(30,30,40,.6)';c.lineWidth=3;for(let i=0;i<9;i++){c.beginPath();let x=R()*W,y=R()*H;c.moveTo(x,y);for(let k=0;k<6;k++){c.quadraticCurveTo(x+(R()-.5)*400,y+(R()-.5)*400,x+=(R()-.5)*300,y+=(R()-.5)*300)}c.stroke()}}},
 {n:'Lisica u snijegu',e:'🦊',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#cde8ff'],[1,'#ffffff']]);for(let i=0;i<30;i++)G.pine(c,R()*W,H*.6+R()*30,120+R()*120,R()<.5?'#2f5d62':'#3e7c7f');
  c.fillStyle='#f8fbff';c.beginPath();c.moveTo(0,H*.62);c.quadraticCurveTo(W*.5,H*.55,W,H*.64);c.lineTo(W,H);c.lineTo(0,H);c.fill();
  const x=W*.5,y=H*.72;c.fillStyle='#e8590c';c.beginPath();c.ellipse(x,y,170,95,0,0,7);c.fill();c.beginPath();c.ellipse(x+230,y-20,140,55,-.5,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.ellipse(x+330,y-75,50,30,-.5,0,7);c.fill();
  c.fillStyle='#e8590c';c.beginPath();c.arc(x-170,y-70,85,0,7);c.fill();c.beginPath();c.moveTo(x-235,y-115);c.lineTo(x-220,y-225);c.lineTo(x-160,y-140);c.fill();c.beginPath();c.moveTo(x-130,y-140);c.lineTo(x-100,y-235);c.lineTo(x-90,y-110);c.fill();
  c.fillStyle='#fff';c.beginPath();c.moveTo(x-240,y-60);c.quadraticCurveTo(x-300,y-20,x-280,y-30);c.quadraticCurveTo(x-200,y+10,x-130,y-40);c.fill();G.blob(c,x-285,y-35,12,'#111');
  c.strokeStyle='#111';c.lineWidth=6;c.beginPath();c.arc(x-190,y-85,10,Math.PI*1.1,Math.PI*1.9);c.stroke();c.beginPath();c.arc(x-135,y-90,10,Math.PI*1.1,Math.PI*1.9);c.stroke();
  c.fillStyle='#fff';for(let i=0;i<250;i++){c.globalAlpha=.5+R()*.5;c.beginPath();c.arc(R()*W,R()*H,1+R()*3,0,7);c.fill()}c.globalAlpha=1}},
 {n:'Kafić na trgu',e:'☕',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#1d3557'],[1,'#e76f51']]);G.stars(c,R,W,H,80,H*.3);
  c.fillStyle='#f4a261';c.fillRect(0,H*.2,W*.45,H*.6);c.fillStyle='#e9c46a';c.fillRect(W*.55,H*.15,W*.45,H*.65);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){c.fillStyle=R()<.7?'#ffe8a3':'#3d405b';c.fillRect(W*.03+x*W*.1,H*.25+y*H*.1,W*.06,H*.07);c.fillRect(W*.58+x*W*.1,H*.2+y*H*.1,W*.06,H*.07)}
  c.fillStyle='#2a9d8f';c.beginPath();c.moveTo(0,H*.5);c.lineTo(W*.47,H*.5);c.lineTo(W*.42,H*.58);c.lineTo(0,H*.58);c.fill();for(let i=0;i<10;i++){c.fillStyle=i%2?'#fff':'#2a9d8f';c.fillRect(i*W*.045,H*.58,W*.045,16)}
  c.fillStyle='#6d597a';c.fillRect(0,H*.8,W,H*.2);c.strokeStyle='#584b62';c.lineWidth=3;for(let i=0;i<30;i++){c.beginPath();c.moveTo(i*60,H*.8);c.lineTo(i*90-400,H);c.stroke()}
  const tbl=(x,y)=>{c.fillStyle='#264653';c.fillRect(x-4,y-60,8,60);c.beginPath();c.ellipse(x,y-60,55,14,0,0,7);c.fill();c.fillStyle='#fff';c.fillRect(x-12,y-82,18,16);c.fillStyle='#e63946';c.beginPath();c.moveTo(x,y-220);c.lineTo(x-110,y-150);c.lineTo(x+110,y-150);c.fill();c.fillStyle='#ddd';c.fillRect(x-2,y-220,4,160)};
  tbl(W*.2,H*.95);tbl(W*.5,H*.92);tbl(W*.8,H*.96);
  c.strokeStyle='#333';c.lineWidth=2;c.beginPath();c.moveTo(0,H*.12);c.quadraticCurveTo(W/2,H*.25,W,H*.1);c.stroke();for(let i=0;i<16;i++){const t=i/15,x=t*W,y=(1-t)*(1-t)*H*.12+2*t*(1-t)*H*.25+t*t*H*.1;G.blob(c,x,y+10,9,['#ffd166','#ef476f','#06d6a0','#118ab2'][i%4])}}},
 {n:'Tropska ptica',e:'🦜',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#d8f3dc'],[1,'#95d5b2']]);
  for(let i=0;i<26;i++){const x=R()*W,y=R()*H,a=R()*6;c.save();c.translate(x,y);c.rotate(a);c.fillStyle=['#1b4332','#2d6a4f','#40916c','#52b788'][i%4];c.beginPath();c.ellipse(0,0,180,55,0,0,7);c.fill();c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=3;c.beginPath();c.moveTo(-170,0);c.lineTo(170,0);c.stroke();c.restore()}
  c.fillStyle='#6b4226';c.save();c.translate(W*.5,H*.75);c.rotate(-.08);c.fillRect(-W*.5,-15,W,30);c.restore();
  const x=W*.5,y=H*.48;c.fillStyle='#d00000';c.beginPath();c.ellipse(x,y,90,150,.15,0,7);c.fill();c.beginPath();c.arc(x-15,y-150,75,0,7);c.fill();
  c.fillStyle='#ffba08';c.beginPath();c.ellipse(x+40,y+10,55,120,.35,0,7);c.fill();c.fillStyle='#3a86ff';c.beginPath();c.ellipse(x+60,y+70,45,110,.4,0,7);c.fill();
  c.fillStyle='#d00000';c.beginPath();c.moveTo(x-30,y+120);c.lineTo(x+40,y+330);c.lineTo(x+10,y+120);c.fill();c.fillStyle='#3a86ff';c.beginPath();c.moveTo(x,y+120);c.lineTo(x+80,y+320);c.lineTo(x+40,y+110);c.fill();
  c.fillStyle='#fff';c.beginPath();c.ellipse(x-50,y-160,30,24,0,0,7);c.fill();G.blob(c,x-50,y-160,10,'#111');
  c.fillStyle='#2b2d42';c.beginPath();c.moveTo(x-80,y-150);c.quadraticCurveTo(x-150,y-140,x-120,y-80);c.quadraticCurveTo(x-100,y-110,x-70,y-115);c.fill()}},
 {n:'Kosmičke meduze',e:'🎐',f(c,W,H,R){const G=PZ_G;G.sky(c,W,H,[[0,'#03045e'],[1,'#000814']]);for(let i=0;i<90;i++)G.blob(c,R()*W,R()*H,1+R()*2,'rgba(180,220,255,.6)');
  c.globalCompositeOperation='lighter';const jel=(x,y,s,col)=>{c.fillStyle=G.rad(c,x,y,5,s,[[0,col+'ee'],[.6,col+'66'],[1,col+'00']]);c.beginPath();c.arc(x,y,s,Math.PI,0);c.quadraticCurveTo(x,y+s*.35,x-s,y);c.fill();
   c.strokeStyle=col+'aa';c.lineWidth=3;for(let k=0;k<7;k++){c.beginPath();let xx=x-s*.7+k*s*.23,yy=y+s*.1;c.moveTo(xx,yy);for(let j=0;j<8;j++){xx+=Math.sin(j+k)*12;yy+=s*.3;c.lineTo(xx,yy)}c.stroke()}};
  jel(W*.3,H*.35,170,'#ff4fd8');jel(W*.68,H*.25,120,'#4cc9f0');jel(W*.78,H*.65,90,'#b8f2e6');jel(W*.15,H*.75,70,'#ffd60a');c.globalCompositeOperation='source-over'}}
];
// slika po indeksu → canvas 1500×1000 (keširano)
const PZ_CACHE={};
function pzPaint(i){if(PZ_CACHE[i])return PZ_CACHE[i];const d=PZ_IMGS[i];if(!d)return null;const cv=document.createElement('canvas');cv.width=PZ_W;cv.height=PZ_H;const c=cv.getContext('2d');
 try{d.f(c,PZ_W,PZ_H,pzRng(1000+i*7919))}catch(e){console.error(e);c.fillStyle='#333';c.fillRect(0,0,PZ_W,PZ_H)}
 const v=c.createRadialGradient(PZ_W/2,PZ_H/2,PZ_H*.5,PZ_W/2,PZ_H/2,PZ_W*.75);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.18)');c.fillStyle=v;c.fillRect(0,0,PZ_W,PZ_H);
 PZ_CACHE[i]=cv;return cv}
function pzThumb(i,w){const src=pzPaint(i);const cv=document.createElement('canvas');cv.width=w;cv.height=Math.round(w*PZ_H/PZ_W);cv.getContext('2d').drawImage(src,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.75)}
