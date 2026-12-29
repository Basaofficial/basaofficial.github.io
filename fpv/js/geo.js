// Spajanje geometrija istog materijala u jednu (manje poziva crtanja)
import * as T from 'three';
export function mergeVertices(list){let nv=0,ni=0;for(const g of list){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}const names=['position','normal','uv'],o=new T.BufferGeometry(),ix=new (nv>65535?Uint32Array:Uint16Array)(ni);
 for(const k of names){const n=k==='uv'?2:3,a=new Float32Array(nv*n);let p=0;for(const g of list){const s=g.attributes[k],c=g.attributes.position.count;if(s)for(let i=0;i<c*n;i++)a[p+i]=s.array[i];p+=c*n}o.setAttribute(k,new T.BufferAttribute(a,n))}
 let v=0,i=0;for(const g of list){const c=g.attributes.position.count;if(g.index)for(const x of g.index.array)ix[i++]=x+v;else for(let k=0;k<c;k++)ix[i++]=k+v;v+=c}o.setIndex(new T.BufferAttribute(ix,1));return o}
// nepomični dijelovi modela spajaju se po materijalu; grupe iz "keep" ostaju zasebne jer se okreću
export function mergeStatic(root,keep){root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),by=new Map(),kill=[],m4=new T.Matrix4();
 const walk=o=>{if(keep.has(o))return;if(o.isMesh){const mats=Array.isArray(o.material)?o.material:[o.material],g=o.geometry,gr=Array.isArray(o.material)&&g.groups.length?g.groups:[{start:0,count:Infinity,materialIndex:0}];m4.multiplyMatrices(inv,o.matrixWorld);
   for(const r of gr){const mt=mats[r.materialIndex||0],src=g.index?g.index.array:null,n=src?src.length:g.attributes.position.count,a=r.start,b=Math.min(n,r.start+r.count),map=new Map(),pi=[],ii=[];for(let i=a;i<b;i++){const v=src?src[i]:i;let k=map.get(v);if(k===undefined){k=pi.length;map.set(v,k);pi.push(v)}ii.push(k)}
    const q=new T.BufferGeometry();for(const[k,s]of[['position',3],['normal',3],['uv',2]]){const A=g.attributes[k],f=new Float32Array(pi.length*s);if(A)pi.forEach((v,i)=>{for(let c=0;c<s;c++)f[i*s+c]=A.array[v*s+c]});q.setAttribute(k,new T.BufferAttribute(f,s))}q.setIndex(ii);q.applyMatrix4(m4);if(m4.determinant()<0){const x=q.index.array;for(let i=0;i<x.length;i+=3){const t=x[i];x[i]=x[i+1];x[i+1]=t}}by.has(mt)||by.set(mt,[]);by.get(mt).push(q)}kill.push(o)}
  for(const c of[...o.children])walk(c)};
 for(const c of[...root.children])walk(c);for(const o of kill)o.parent&&o.parent.remove(o);for(const[mt,l]of by){const m=new T.Mesh(mergeVertices(l),mt);root.add(m)}return root}
