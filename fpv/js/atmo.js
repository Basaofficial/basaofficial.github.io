// Fizička atmosfera (Rayleigh + Mie + ozon, višestruko raspršenje) izračunata jednom po godišnjem dobu
const RG=6360,RT=6460,BR=[5.802e-3,13.558e-3,33.1e-3],BO=[.650e-3,1.881e-3,.085e-3],HR=8,HM=1.2,PI=Math.PI;
const med=(h,hz,o)=>{const r=Math.exp(-h/HR),m=Math.exp(-h/HM)*hz,z=Math.max(0,1-Math.abs(h-25)/15);for(let c=0;c<3;c++){o.r[c]=BR[c]*r;o.t[c]=o.r[c]+4.44e-3*m+BO[c]*z}o.m=3.996e-3*m;return o};
const exitD=(r,mu)=>{const d=r*r*(mu*mu-1)+RT*RT;return Math.max(0,-r*mu+Math.sqrt(Math.max(0,d)))},hitG=(r,mu)=>mu<0&&r*r*(mu*mu-1)+RG*RG>=0;
export function atmosphere(el,haze=1,alb=.2,W=96,H=64){
 const o={r:[0,0,0],t:[0,0,0],m:0},TW=96,TH=40,TL=new Float32Array(TW*TH*3);
 // propusnost: (visina, kosinus) 
 for(let j=0;j<TH;j++)for(let i=0;i<TW;i++){const h=(j/(TH-1))**2*(RT-RG),r=RG+h,x=i/(TW-1)*2-1,mu=Math.sign(x)*x*x;let D=exitD(r,mu);const n=40,s=[0,0,0];for(let k=0;k<n;k++){const t=(k+.5)/n*D,rr=Math.sqrt(r*r+t*t+2*r*t*mu);med(Math.max(0,rr-RG),haze,o);for(let c=0;c<3;c++)s[c]+=o.t[c]*D/n}for(let c=0;c<3;c++)TL[(j*TW+i)*3+c]=hitG(r,mu)?0:Math.exp(-s[c])}
 const Tr=(h,mu,q)=>{const x=((Math.sign(mu)*Math.sqrt(Math.abs(mu))+1)/2)*(TW-1),y=Math.sqrt(Math.max(0,Math.min(1,h/(RT-RG))))*(TH-1),i=Math.min(TW-2,x|0),j=Math.min(TH-2,y|0),u=x-i,v=y-j;for(let c=0;c<3;c++){const a=TL[(j*TW+i)*3+c],b=TL[(j*TW+i+1)*3+c],d=TL[((j+1)*TW+i)*3+c],e=TL[((j+1)*TW+i+1)*3+c];q[c]=(a+(b-a)*u)*(1-v)+(d+(e-d)*u)*v}return q};
 const S=[Math.cos(el),Math.sin(el)],q=[0,0,0];
 // višestruko raspršenje po visini za ovaj položaj sunca
 const MN=14,MS=[];for(let j=0;j<MN;j++){const h=(j/(MN-1))**2*60+.02,r=RG+h,L=[0,0,0],F=[0,0,0],nd=64;for(let k=0;k<nd;k++){const cz=1-2*(k+.5)/nd,ph=k*2.39996,sz=Math.sqrt(1-cz*cz),dx=sz*Math.cos(ph),g=hitG(r,cz),D=g?(-r*cz-Math.sqrt(Math.max(0,r*r*(cz*cz-1)+RG*RG))):exitD(r,cz),n=18,T=[1,1,1];
   for(let i=0;i<n;i++){const t=(i+.5)/n*D,X=dx*t,Y=r+cz*t,Z=sz*Math.sin(ph)*t,rr=Math.sqrt(X*X+Y*Y+Z*Z),hh=Math.max(0,rr-RG);med(hh,haze,o);const mu=(X*S[0]+Y*S[1])/rr;Tr(hh,mu,q);for(let c=0;c<3;c++){const st=Math.exp(-o.t[c]*D/n),sc=o.r[c]+o.m,I=(1-st)/Math.max(o.t[c],1e-9);L[c]+=T[c]*sc*q[c]*I/(4*PI);F[c]+=T[c]*sc*I;T[c]*=st}}
   if(g){const Y=r+cz*D,X=dx*D;const rr=Math.sqrt(X*X+Y*Y+(sz*Math.sin(ph)*D)**2),mu=(X*S[0]+Y*S[1])/rr;if(mu>0){Tr(0,mu,q);for(let c=0;c<3;c++)L[c]+=T[c]*q[c]*mu*alb/PI}}}
  MS.push([h,...[0,1,2].map(c=>(L[c]/nd)/(1-F[c]/nd))])}
 const ms=(h,c)=>{let j=0;while(j<MN-2&&MS[j+1][0]<h)j++;const a=MS[j],b=MS[j+1],u=Math.max(0,Math.min(1,(h-a[0])/(b[0]-a[0])));return a[c+1]+(b[c+1]-a[c+1])*u};
 const ray=(ca,sa,e,out)=>{const r=RG+.06,mu=Math.sin(e),ce=Math.cos(e),D=Math.min(exitD(r,mu),hitG(r,mu)?-r*mu:1e9),n=36,T=[1,1,1];out[0]=out[1]=out[2]=0;const cs=ce*ca*S[0]+mu*S[1],pr=3/(16*PI)*(1+cs*cs),g=.8,g2=g*g,pm=3/(8*PI)*(1-g2)*(1+cs*cs)/((2+g2)*Math.pow(1+g2-2*g*cs,1.5));let t0=0;
  for(let i=0;i<n;i++){const t1=((i+1)/n)**2*D,dt=t1-t0,t=t0+dt*.5;t0=t1;const X=ce*ca*t,Y=r+mu*t,Z=ce*sa*t,rr=Math.sqrt(X*X+Y*Y+Z*Z),h=Math.max(0,rr-RG);med(h,haze,o);Tr(h,(X*S[0]+Y*S[1])/rr,q);for(let c=0;c<3;c++){const st=Math.exp(-o.t[c]*dt),sr=(o.r[c]*pr+o.m*pm)*q[c]+(o.r[c]+o.m)*ms(h,c);out[c]+=T[c]*sr*(1-st)/Math.max(o.t[c],1e-9);T[c]*=st}}return out};
 const lut=new Float32Array(W*H*4),v=[0,0,0];for(let j=0;j<H;j++)for(let i=0;i<W;i++){const a=i/(W-1)*PI,e=(j/(H-1))**2*PI/2;ray(Math.cos(a),Math.sin(a),e,v);lut.set([v[0],v[1],v[2],1],(j*W+i)*4)}
 const sun=Tr(.06,Math.sin(el),[0,0,0]).slice(),sunHi=Tr(2.2,Math.sin(el),[0,0,0]).slice();
 // boja horizonta kao funkcija ugla prema suncu: a0+a1c+a2c²+a3·e^{8(c-1)}
 const K=4,A=Array.from({length:K},()=>new Float64Array(K+3));for(let i=0;i<=60;i++){const a=i/60*PI,c=Math.cos(a),f=[1,c,c*c,Math.exp(8*(c-1))];ray(c,Math.sin(a),.012,v);for(let x=0;x<K;x++){for(let y=0;y<K;y++)A[x][y]+=f[x]*f[y];for(let y=0;y<3;y++)A[x][K+y]+=f[x]*v[y]}}
 for(let i=0;i<K;i++){const p=A[i][i];for(let j=i;j<K+3;j++)A[i][j]/=p;for(let k=0;k<K;k++)if(k!==i){const f=A[k][i];for(let j=i;j<K+3;j++)A[k][j]-=f*A[i][j]}}
 const fit=A.map(r=>[r[K],r[K+1],r[K+2]]);
 // srednji sjaj neba (za oblake i ambijent)
 const amb=[0,0,0];let ws=0;for(let j=0;j<H;j++)for(let i=0;i<W;i++){const e=(j/(H-1))**2*PI/2,w=Math.cos(e)*Math.sin(e)*(j+.5);ws+=w;for(let c=0;c<3;c++)amb[c]+=lut[(j*W+i)*4+c]*w}for(let c=0;c<3;c++)amb[c]/=ws;
 return{W,H,lut,sun,sunHi,fit,amb}}
