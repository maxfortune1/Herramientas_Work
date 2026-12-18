/* Modelo 3D de inventario: web version of "Modelo3DLayout_WMS_2026.html".
   The WMS report (REPORTEINVENTARIO SP, .xlsx) is read here without libraries (CSP), the yard is drawn with
   three.js (/vendor), and the physical count is kept in localStorage. Same rules as the original file:
   Zxx-Fxx-Pxx → zone/row/position in the ANF yard, PORTERIA → CAD container yard, MESON/TRUCK → CAD areas. */
"use strict";
{
const $=s=>document.querySelector(s), V3=THREE.Vector3;
const STORE="inventario3d-v1", PFX="inventario3d-", WHO="anf-nombre";
const PAL=['#2f80ed','#f2994a','#27ae60','#e05a8a','#9b51e0','#f2c94c','#56ccf2','#a1887f','#4db6ac'], OTHER='#8a97a6', FREE='#a9c6de', DUP='#ee9a92', SLAB='#aea89f', EDGE='#e39a55', WHITE=new THREE.Color('#ffffff'), CONTC='#6f8193';
const FS=5, PS=1.9, GAP=14;
const COLS=['id','cod','desc','ubic','bod','frec','dias','nave','bl','peso','trat','fexp','etq','serie'];
const S={recs:[],meta:{},mode:'medida',labels:true,mats:false,hidden:new Set(),sel:null,L:null,cats:[]};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const fmt=n=>n.toLocaleString('es-CL');
function lsGet(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}

function tireDims(desc){
 const m=desc.match(/(\d{2}(?:\.\d{2})?)\s*(?:\/\s*(\d{2}))?\s*R\s*(\d{2})/i);
 if(!m) return {medida:'Sin medida',D:3,W:1.2};
 const a=+m[1],asp=m[2]?+m[2]:null,rim=+m[3],sec=a*0.0254,h=sec*(asp?asp/100:0.95);
 return {medida:(asp?`${m[1]}/${asp}`:m[1])+` R${rim}`,D:rim*0.0254+2*h,W:sec};
}
function ingest(rows,meta){
 S.meta=meta; S.raw=rows.map(r=>COLS.map((c,j)=>String(r[j]??'')));
 S.recs=rows.map((r,i)=>{const o={n:i+1};COLS.forEach((c,j)=>o[c]=String(r[j]??'').trim());o.dias=parseInt(o.dias)||0;
  o.isCont=o.cod.toUpperCase()==='CONT40'||/^contenedor/i.test(o.desc);
  const m=o.ubic.match(/^Z(\d+)-F(\d+)-P(\d+)$/i); if(m&&!o.isCont){o.z=+m[1];o.f=+m[2];o.p=+m[3]}
  if(!o.isCont) Object.assign(o,tireDims(o.desc)); return o});
 S.hidden.clear(); S.sel=null; S.caiRows=[]; S.dups=[]; anim=null;
 S.mode='medida'; $('#mode').value='medida';
 $('#card').hidden=true; $('#card').innerHTML='';
 $('#q').value=''; $('#res').innerHTML=''; $('#res').hidden=true; $('#qx').hidden=true; $('#p-sum').innerHTML='';
 rebuild();
 initVer();
}

/* ---------- three ---------- */
const cv=$('#cv'), stage=$('#stage');
let renderer=null;
try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true})}catch(e){}
const SMALL=matchMedia('(max-width:980px)');
if(renderer) renderer.setPixelRatio(Math.min(devicePixelRatio,SMALL.matches?1.5:2));
const scene=new THREE.Scene(); scene.background=new THREE.Color('#d3e1eb'); scene.fog=new THREE.Fog('#d3e1eb',800,1900);
const cam=new THREE.PerspectiveCamera(40,1,1,5000);
const ctl=new THREE.OrbitControls(cam,cv); ctl.enableDamping=true; ctl.maxPolarAngle=Math.PI*0.495; ctl.minDistance=6; ctl.maxDistance=1400; ctl.screenSpacePanning=false;
scene.add(new THREE.HemisphereLight(0xffffff,0x8d7b58,0.55));
const sun=new THREE.DirectionalLight(0xffffff,0.62); sun.position.set(-300,500,250); scene.add(sun);
const dyn=new THREE.Group(); scene.add(dyn);
const resize=()=>{if(!renderer)return;const w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);cam.aspect=w/Math.max(h,1);cam.updateProjectionMatrix()};
new ResizeObserver(resize).observe(stage);

const matCache={};
const mat=(c,o={})=>{const k=c+JSON.stringify(o);return matCache[k]??=new THREE.MeshStandardMaterial({color:c,roughness:.85,metalness:0,...o})};
function box(w,h,d,c,x,y,z,o){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c,o));m.position.set(x+w/2,y+h/2,z+d/2);dyn.add(m);return m}
function dashes(x0,x1,z,y){for(let x=x0;x<x1-4;x+=9)box(4.5,.02,.35,'#f4f4f0',x,y,z-.17)}

let tireMesh,hubMesh,tileMesh,contMesh,marker,tireRecs=[],contRecs=[],tiles=[],pins=[];
const ZERO=new THREE.Matrix4().makeScale(0,0,0), dmy=new THREE.Object3D();

function layout(){
 const zm={};
 for(const r of S.recs) if(r.z!=null){const z=zm[r.z]??={z:r.z,F:0,P:0,cells:new Set(),n:0};z.F=Math.max(z.F,r.f);z.P=Math.max(z.P,r.p);z.cells.add(r.f+'-'+r.p);z.n++}
 const zones=Object.values(zm).sort((a,b)=>a.z-b.z);
 let x=0; for(const z of zones){z.w=z.P*PS;z.d=z.F*FS;z.x0=x;x+=z.w+GAP;z.cap=z.F*z.P;z.occ=z.cells.size;z.name='Z'+String(z.z).padStart(2,'0')}
 const w=Math.max(x-GAP,40), d=Math.max(40,...zones.map(z=>z.d)), ox=-w/2, oz=-d/2;
 zones.forEach(z=>{z.x0+=ox;z.z0=oz});
 return {zones,zmap:Object.fromEntries(zones.map(z=>[z.z,z])),anf:{x:ox,z:oz,w,d},cad:{x:ox+w+90,z:oz+10}};
}

function rebuild(){
 dyn.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)[].concat(o.material).forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}); dyn.clear(); for(const k in matCache)delete matCache[k]; tireMesh=hubMesh=contMesh=tileMesh=marker=floorTxt=null; tireRecs=[];contRecs=[];tiles=[]; pins=[]; $('#lbl').innerHTML='';
 const L=S.L=layout(), A=L.anf;
 const tires=S.recs.filter(r=>!r.isCont), conts=S.recs.filter(r=>r.isCont);
 // duplicates
 const byU={}; tires.filter(r=>r.z!=null).forEach(r=>(byU[r.ubic]??=[]).push(r));
 S.dups=Object.entries(byU).filter(([,g])=>g.length>1);
 S.dups.forEach(([,g])=>g.forEach((r,i)=>{r.dupIdx=i;r.dupN=g.length}));
 // ground + ANF
 const g=new THREE.Mesh(new THREE.PlaneGeometry(6000,6000),mat('#cfbf9c'));g.rotation.x=-Math.PI/2;g.position.y=-.05;dyn.add(g);
 box(A.w+50,.1,A.d+95,'#bdb8ae',A.x-25,0,A.z-70);
 for(const z of L.zones){
  box(z.w+2.4,.12,z.d+2.4,EDGE,z.x0-1.2,.02,z.z0-1.2);
  box(z.w+1.6,.14,z.d+1.6,SLAB,z.x0-.8,.03,z.z0-.8);
  addPin(new V3(z.x0+z.w/2,7,z.z0-5),'Z'+z.z,`Zona ${z.z} · ${z.n}`,'o');
 }
 // warehouse + office (schematic)
 const wx=A.x+10, wz=A.z-62;
 box(80,13,32,'#1f2f6b',wx,0,wz); box(82,.8,34,'#f3f5f7',wx-1,13,wz-1); box(16,7,.3,'#e8ecef',wx+10,0,wz+32);
 for(let i=0;i<6;i++) box(10,.2,.25,'#0f1a40',wx+5+i*12.5,9,wz+32.05);
 addPin(new V3(wx+40,18,wz+16),'B','Bodega ANF','');
 box(18,4,10,'#e9edf1',wx+92,0,wz+12); box(18.6,.4,10.6,'#1f2f6b',wx+91.7,4,wz+11.7);
 addPin(new V3(wx+101,8,wz+17),'O','Oficina de operaciones','g');
 // road to CAD
 const C=L.cad, rz=A.z+A.d+14;
 box(C.x-(A.x+A.w+25)+10,.06,14,'#3d4146',A.x+A.w+25,0,rz); dashes(A.x+A.w+28,C.x+8,rz+7,.07);
 box(14,.06,rz-C.z+20,'#3d4146',C.x-20,0,C.z-5);
 // ---- CAD
 const bays=Math.max(1,Math.ceil(conts.length/16)), yardD=bays*2.9;
 const mesonZ=C.z+yardD+16, truckZ=mesonZ+18, stageZ=truckZ+18;
 const meson=tires.filter(r=>norm(r.ubic)==='meson'), truck=tires.filter(r=>norm(r.ubic)==='truck');
 const other=tires.filter(r=>r.z==null&&!meson.includes(r)&&!truck.includes(r));
 const mesonLen=Math.max(20,meson.reduce((s,r)=>s+r.D+.8,1));
 const cadW=Math.max(60,mesonLen+10,other.reduce((s,r)=>s+r.W+.6,10)), cadD=(other.length?stageZ+10:truckZ+12)-C.z+14;
 box(cadW+30,.1,cadD+10,'#bdb8ae',C.x-6,0,C.z-12);
 addPin(new V3(C.x+28,16,C.z-4),'P',`Portería CAD · ${conts.length} cont.`,'');
 // gate + booth
 box(4,3,4,'#f1f3f5',C.x-30,0,C.z+cadD-14); box(4.4,.3,4.4,'#1f2f6b',C.x-30.2,3,C.z+cadD-14.2);
 box(12,.25,.25,'#d63a3a',C.x-26,1.2,C.z+cadD-12.2);
 // tires
 tireRecs=tires; const nT=tires.length;
 if(nT){
  const tg=new THREE.CylinderGeometry(1,1,1,36,1); tg.rotateZ(Math.PI/2);
  const hg=new THREE.CylinderGeometry(.46,.46,1.04,24); hg.rotateZ(Math.PI/2);
  tireMesh=new THREE.InstancedMesh(tg,new THREE.MeshStandardMaterial({color:'#212327',roughness:.78}),nT);
  hubMesh=new THREE.InstancedMesh(hg,new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.5,metalness:.2}),nT);
  let mx=C.x, ox=C.x;
  tires.forEach((r,i)=>{
   const R=r.D/2; dmy.rotation.set(0,0,0); dmy.scale.set(r.W,R,R);
   if(r.z!=null){const z=L.zmap[r.z]; dmy.position.set(z.x0+(r.p-.5)*PS+(r.dupIdx||0)*.7,R+.17,z.z0+(r.f-.5)*FS+(r.dupIdx||0)*1.4)}
   else if(meson.includes(r)){dmy.rotation.z=Math.PI/2; dmy.position.set(mx+R+.4,1.2+r.W/2,mesonZ+3.5); mx+=r.D+.8}
   else if(truck.includes(r)){const k=truck.indexOf(r); dmy.rotation.y=Math.PI/2; dmy.position.set(C.x+8+k*(r.D+.3)+R,2.2+R,truckZ+1.3)}
   else{dmy.position.set(ox+r.W/2,R,stageZ); ox+=r.W+.6}
   dmy.updateMatrix(); r.m=dmy.matrix.clone(); r.pos=dmy.position.clone(); r.top=dmy.position.y+(dmy.rotation.z?r.W/2:R);
   tireMesh.setMatrixAt(i,r.m); hubMesh.setMatrixAt(i,r.m); hubMesh.setColorAt(i,new THREE.Color('#fff'));
  });
  dyn.add(tireMesh,hubMesh);
 } else {tireMesh=hubMesh=null}
 if(meson.length){box(mesonLen,1.2,7,'#9aa3ad',C.x,0,mesonZ);box(mesonLen,.08,.3,'#f2c94c',C.x,1.2,mesonZ+6.7);addPin(new V3(C.x+mesonLen/2,8,mesonZ),'M',`Mesón · ${meson.length}`,'g')}
 if(truck.length){const tl=Math.max(14,truck.reduce((s,r)=>s+r.D+.3,2));box(tl,1,2.6,'#5b6570',C.x+7,1.2,truckZ);box(3.4,3.4,2.6,'#1e5fa8',C.x+3,1.2,truckZ);
  for(const wx2 of [C.x+4.5,C.x+11,C.x+tl+3]) for(const s of [-.15,2.45]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.6,.6,.4,16),mat('#18191b'));w.rotation.x=Math.PI/2;w.position.set(wx2,.6,truckZ+s+.15);dyn.add(w)}
  addPin(new V3(C.x+4.7,7,truckZ+1.3),'T',`Truck · ${truck.length}`,'g')}
 if(other.length) addPin(new V3(C.x+10,8,stageZ),'?',`Otras ubicaciones · ${other.length}`,'');
 // tiles
 tiles=[]; const cellRecs={};
 tires.forEach(r=>{if(r.z!=null)(cellRecs[r.ubic.toUpperCase()]??=[]).push(r)});
 for(const z of L.zones) for(let f=1;f<=z.F;f++) for(let p=1;p<=z.P;p++){
  const key=`${z.name}-F${String(f).padStart(2,'0')}-P${String(p).padStart(2,'0')}`;
  tiles.push({key,x:z.x0+(p-.5)*PS,z:z.z0+(f-.5)*FS,recs:cellRecs[key]||[]});
 }
 const tileGeo=new THREE.BoxGeometry(PS*.86,.06,FS*.78);
 tileMesh=new THREE.InstancedMesh(tileGeo,new THREE.MeshStandardMaterial({color:'#fff',roughness:.9}),Math.max(tiles.length,1));
 tiles.forEach((t,i)=>{dmy.rotation.set(0,0,0);dmy.scale.set(1,1,1);dmy.position.set(t.x,.2,t.z);dmy.updateMatrix();tileMesh.setMatrixAt(i,dmy.matrix);tileMesh.setColorAt(i,new THREE.Color(FREE))});
 tileMesh.count=tiles.length; dyn.add(tileMesh);
 floorIds(L);
 // containers
 contRecs=conts;
 if(conts.length){
  contMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(12.19,2.59,2.44),new THREE.MeshStandardMaterial({color:'#fff',roughness:.65,metalness:.15}),conts.length);
  conts.forEach((r,i)=>{const bay=Math.floor(i/16),k=i%16,row=Math.floor(k/4),tier=k%4;
   dmy.rotation.set(0,0,0);dmy.scale.set(1,1,1);dmy.position.set(C.x+row*14+6.1,tier*2.6+1.35,C.z+bay*2.9+1.22);dmy.updateMatrix();
   r.m=dmy.matrix.clone();r.pos=dmy.position.clone();r.top=dmy.position.y+1.3;r.slot=`Bahía ${bay+1} · Hilera ${row+1} · Nivel ${tier+1}`;
   contMesh.setMatrixAt(i,r.m);contMesh.setColorAt(i,new THREE.Color(CONTC))});
  dyn.add(contMesh);
 } else contMesh=null;
 marker=new THREE.Mesh(new THREE.ConeGeometry(.9,2.2,20),new THREE.MeshStandardMaterial({color:'#ffd400',emissive:'#806a00'}));marker.rotation.x=Math.PI;marker.visible=false;dyn.add(marker);
 // bounds for views
 S.B={anf:new V3(A.x+A.w/2,0,A.z+A.d/2-15),cad:new V3(C.x+cadW/2,0,C.z+cadD/2),minX:A.x-30,maxX:C.x+cadW+20,minZ:A.z-75,maxZ:Math.max(A.z+A.d,C.z+cadD)+20};
 matPool();
 recolor(); panel(); view('top',0); $('#msg').hidden=!!renderer;
}

/* ---------- identifiers painted on the floor ---------- */
let floorTxt=null, floorTex=null;
function floorIds(L){
 if(floorTex){floorTex.dispose();floorTex=null}
 if(!L.zones.length){floorTxt=null;return}
 const pad=n=>String(n).padStart(2,'0'), tok=new Map(), cells=[];
 const add=t=>{if(!tok.has(t))tok.set(t,tok.size);return t};
 for(const z of L.zones) for(let f=1;f<=z.F;f++) for(let p=1;p<=z.P;p++) cells.push([z,f,p,[add(z.name+'-'),add('F'+pad(f)+'-'),add('P'+pad(p))]]);
 const cv2=document.createElement('canvas'), ctx=cv2.getContext('2d'), FONT='bold 52px ui-monospace,"Cascadia Mono",Consolas,"Roboto Mono",monospace';
 ctx.font=FONT; const cw=Math.ceil(ctx.measureText('0').width), maxC=Math.max(...[...tok.keys()].map(t=>t.length));
 const SW=maxC*cw+16, SH=72, AW=2048, per=Math.floor(AW/SW), AH=Math.min(4096,2**Math.ceil(Math.log2(Math.ceil(tok.size/per)*SH)));
 cv2.width=AW; cv2.height=AH; ctx.font=FONT; ctx.textBaseline='top'; ctx.fillStyle='#10202f';
 const slot={}; [...tok.keys()].forEach((t,i)=>{const sx=(i%per)*SW+8, sy=Math.floor(i/per)*SH+8; ctx.fillText(t,sx,sy+4); slot[t]=[sx,sy]});
 floorTex=new THREE.CanvasTexture(cv2); if(renderer) floorTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const CWm=.156, CHm=.4, Y=.26, pos=[], uv=[], idx=[], ap=[], ai=[];
 for(const [z,f,p,parts] of cells){
  const n=parts.reduce((s,t)=>s+t.length,0), cx=z.x0+(p-.5)*PS, cz=z.z0+(f-.5)*FS, zc=cz+FS*.5, zt=zc-CHm/2, zb=zc+CHm/2;
  const ak=ap.length/3; ap.push(cx,Y,cz+FS*.388, cx-.3,Y,cz+FS*.44, cx+.3,Y,cz+FS*.44); ai.push(ak,ak+1,ak+2);
  let x=cx-n*CWm/2;
  for(const t of parts){
   const w=t.length*CWm, [sx,sy]=slot[t], u0=sx/AW, u1=(sx+t.length*cw)/AW, vt=1-(sy+2)/AH, vb=1-(sy+SH-10)/AH, k=pos.length/3;
   pos.push(x,Y,zt, x+w,Y,zt, x,Y,zb, x+w,Y,zb); uv.push(u0,vt, u1,vt, u0,vb, u1,vb); idx.push(k,k+2,k+1, k+1,k+2,k+3); x+=w;
  }
 }
 const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
 const ag=new THREE.BufferGeometry(); ag.setAttribute('position',new THREE.Float32BufferAttribute(ap,3)); ag.setIndex(ai);
 floorTxt=new THREE.Group();
 floorTxt.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:floorTex,transparent:true,alphaTest:.25,depthWrite:false,fog:true})));
 floorTxt.add(new THREE.Mesh(ag,new THREE.MeshBasicMaterial({color:'#e8701a',side:THREE.DoubleSide,fog:true})));
 floorTxt.visible=S.labels; dyn.add(floorTxt);
}

/* ---------- color modes ---------- */
const DB=[[15,'0–15 días','#56ccf2'],[30,'16–30 días','#2f80ed'],[60,'31–60 días','#f2c94c'],[120,'61–120 días','#f2994a'],[1e9,'Más de 120 días','#eb5757']];
function rawKey(r){const m=S.mode;
 if(m==='medida') return r.isCont?'Contenedor 40′':r.medida;
 if(m==='dias') return DB.find(b=>r.dias<=b[0])[1];
 if(m==='nave') return r.nave||'Sin nave';
 if(m==='verif'){const v=getV('r:'+r.id);return v?VS[v.e][0]:VPEND[0]}
 return r.trat||'Sin tratamiento';}
function recolor(){
 const cnt={}; S.recs.forEach(r=>{const k=rawKey(r);cnt[k]=(cnt[k]||0)+1});
 let cats;
 if(S.mode==='dias') cats=DB.filter(b=>cnt[b[1]]).map(b=>({k:b[1],c:b[2],n:cnt[b[1]]}));
 else if(S.mode==='verif'){cats=['ok','falta','dif'].map(k=>({k:VS[k][0],c:VS[k][1],n:cnt[VS[k][0]]||0})).filter(c=>c.n);if(cnt[VPEND[0]])cats.push({k:VPEND[0],c:VPEND[1],n:cnt[VPEND[0]]})}
 else{
  const fixed={'Contenedor 40′':CONTC,'Sin nave':OTHER,'Sin tratamiento':'#6c7a89'};
  const ranked=Object.keys(cnt).filter(k=>!fixed[k]).sort((a,b)=>cnt[b]-cnt[a]);
  const top=ranked.slice(0,PAL.length), rest=ranked.slice(PAL.length);
  cats=top.map((k,i)=>({k,c:PAL[i],n:cnt[k]}));
  if(rest.length) cats.push({k:S.mode==='medida'?'Otras medidas':'Otras naves',c:OTHER,n:rest.reduce((s,k)=>s+cnt[k],0),set:new Set(rest)});
  Object.keys(fixed).forEach(k=>cnt[k]&&cats.push({k,c:fixed[k],n:cnt[k]}));
 }
 S.cats=cats;
 const find=k=>cats.find(c=>c.k===k||c.set?.has(k));
 S.recs.forEach(r=>{const c=find(rawKey(r));r.cat=c.k;r.col=c.c});
 const col=new THREE.Color();
 tireRecs.forEach((r,i)=>{hubMesh.setColorAt(i,col.set(r.col));const h=S.hidden.has(r.cat);tireMesh.setMatrixAt(i,h?ZERO:r.m);hubMesh.setMatrixAt(i,h?ZERO:r.m)});
 if(tireMesh){tireMesh.instanceMatrix.needsUpdate=hubMesh.instanceMatrix.needsUpdate=hubMesh.instanceColor.needsUpdate=true}
 contRecs.forEach((r,i)=>{const h=S.hidden.has(r.cat);contMesh.setMatrixAt(i,h?ZERO:r.m);
  col.set(S.mode==='medida'?CONTC:r.col); if(S.mode==='medida'){const v=((r.n*2654435761)>>>0)%100/100;col.offsetHSL(0,0,(v-.5)*.12)} contMesh.setColorAt(i,col)});
 if(contMesh){contMesh.instanceMatrix.needsUpdate=contMesh.instanceColor.needsUpdate=true}
 tiles.forEach((t,i)=>{const vis=t.recs.filter(r=>!S.hidden.has(r.cat));
  const cv2=S.mode==='verif'&&!t.recs.length?getV('c:'+t.key):null;
  const base=vis.length?vis[0].col:cv2?VS[cv2.e][1]:null;
  tileMesh.setColorAt(i,t.recs.length>1?col.set(DUP):base?col.set(base).lerp(WHITE,.34):col.set(FREE))});
 if(tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate=true;
 $('#leg').innerHTML=cats.map(c=>`<button class="row${S.hidden.has(c.k)?' off':''}" type="button" data-k="${esc(c.k)}"><span class="sw" style="background:${c.c}"></span><span class="lbl">${esc(c.k)}</span><span class="c">${fmt(c.n)}</span></button>`).join('');
 $('#all').disabled=!S.hidden.size; $('#none').disabled=S.hidden.size===cats.length;
 summary();
 $('#chipMode').innerHTML=`<i style="background:linear-gradient(90deg,${cats.slice(0,4).map(c=>c.c).join(',')})"></i>Color: ${esc($('#mode').selectedOptions[0].text)}`;
}

/* ---------- resumen ---------- */
function bars(list,max){return list.map(([k,n,extra])=>`<div class="srow"><span class="n" title="${esc(k)}">${esc(k)}</span><span class="bar"><i style="width:${max?(n/max*100).toFixed(1):0}%"></i></span><span class="v">${fmt(n)}${extra||''}</span></div>`).join('')}
function groupCount(arr,f){const m=new Map();arr.forEach(r=>{const k=f(r);m.set(k,(m.get(k)||0)+1)});return [...m].sort((a,b)=>b[1]-a[1])}
function summary(){
 const el=$('#p-sum');
 const vis=S.recs.filter(r=>!S.hidden.has(r.cat)), T=vis.filter(r=>!r.isCont), C=vis.filter(r=>r.isCont);
 const hid=S.cats.filter(c=>S.hidden.has(c.k)).map(c=>c.k), modeTxt=$('#mode').selectedOptions[0].text;
 const ds=T.map(r=>r.dias).sort((a,b)=>a-b), med=ds.length?ds[Math.floor(ds.length/2)]:0;
 const kg=T.reduce((s,r)=>s+(+r.peso>1?+r.peso:0),0);
 const where=r=>r.z!=null?'Z'+String(r.z).padStart(2,'0'):r.ubic.toUpperCase()==='MESON'?'Mesón':r.ubic.toUpperCase()==='TRUCK'?'Truck':'Otras';
 const byZone=groupCount(T,where).sort((a,b)=>a[0].localeCompare(b[0]));
 const byMed=groupCount(T,r=>r.medida);
 const byDias=DB.map(b=>[b[1],T.filter(r=>DB.find(x=>r.dias<=x[0])[1]===b[1]).length]).filter(x=>x[1]);
 const byNave=groupCount(vis,r=>r.nave||'Sin nave').slice(0,8);
 const cai=new Map();T.forEach(r=>{const o=cai.get(r.cod)||{cod:r.cod,desc:r.desc,n:0,d:0,kg:0};o.n++;o.d+=r.dias;o.kg+=+r.peso>1?+r.peso:0;cai.set(r.cod,o)});
 S.caiRows=[...cai.values()].sort((a,b)=>b.n-a.n);
 const old=[...T].sort((a,b)=>b.dias-a.dias).slice(0,10);
 const mx=a=>Math.max(1,...a.map(x=>x[1]));
 el.innerHTML=`<div class="cbar"><button class="cimg" type="button" data-cimg="p-sum" data-title="Resumen del inventario" data-skip=".cbar,.filt .link">Copiar imagen</button></div><div class="filt">${hid.length?`Color por <b>${esc(modeTxt)}</b> · ocultos: <b>${hid.map(esc).join(', ')}</b><br><button class="link" type="button" id="sumAll">Quitar filtros</button>`:`<b>Sin filtros:</b> se muestra todo el inventario. Oculta categorías en Operación → Colorear por para filtrar.`}</div>
 <div class="kpis"><div class="kpi"><b>${fmt(T.length)}</b><span>Neumáticos visibles de ${fmt(tireRecs.length)}</span></div><div class="kpi"><b>${fmt(C.length)}</b><span>Contenedores visibles de ${fmt(contRecs.length)}</span></div>
 <div class="kpi"><b>${fmt(Math.round(kg/1000))} t</b><span>Peso de neumáticos</span></div><div class="kpi"><b>${fmt(med)}</b><span>Mediana de días (máx. ${fmt(ds.at(-1)||0)})</span></div></div>
 ${T.length?`<h3>Por ubicación</h3>${bars(byZone,mx(byZone))}
 <h3>Por medida</h3>${bars(byMed,mx(byMed))}
 <h3>Por antigüedad</h3>${bars(byDias,mx(byDias))}`:''}
 ${byNave.length?`<h3>Por nave</h3><p class="sub">Neumáticos y contenedores visibles.</p>${bars(byNave,mx(byNave))}`:''}
 ${S.caiRows.length?`<h3>Stock por CAI</h3><p class="sub">${S.caiRows.length} códigos. <button class="link" type="button" id="sumCopy">Copiar tabla para Excel</button> <span id="sumOk"></span></p>
 <table class="tbl"><thead><tr><th>CAI</th><th class="r">Cant.</th><th class="r">Días prom.</th></tr></thead><tbody>${S.caiRows.map(o=>`<tr><td><b>${esc(o.cod)}</b><br><small>${esc(o.desc)}</small></td><td class="r">${fmt(o.n)}</td><td class="r">${fmt(Math.round(o.d/o.n))}</td></tr>`).join('')}</tbody></table>
 <h3>Más antiguos</h3><p class="sub">Toca uno para verlo en el modelo.</p><div class="old">${old.map(r=>`<button type="button" data-n="${r.n}"><b>${esc(r.id)}</b><span>${fmt(r.dias)} días · ${esc(r.ubic)}</span></button>`).join('')}</div>`:''}`;
 const a=$('#sumAll');if(a)a.onclick=()=>{S.hidden.clear();recolor()};
 const c=$('#sumCopy');if(c)c.onclick=async()=>{const tsv=['CAI\tDescripción\tCantidad\tDías promedio\tPeso (kg)',...S.caiRows.map(o=>[o.cod,o.desc,o.n,Math.round(o.d/o.n),o.kg].join('\t'))].join('\n');
  $('#sumOk').textContent=await copyText(tsv)?'Copiada':'No se pudo copiar'};
}
$('#p-sum').addEventListener('click',e=>{const b=e.target.closest('.old [data-n]');if(b)select(S.recs[+b.dataset.n-1])});
async function copyText(t){
 try{await navigator.clipboard.writeText(t);return true}catch(e){}
 const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}ta.remove();return ok;
}

/* ---------- panel ---------- */
function panel(){
 const L=S.L, tires=tireRecs, occ=L.zones.reduce((s,z)=>s+z.occ,0), cap=L.zones.reduce((s,z)=>s+z.cap,0);
 const ds=tires.map(r=>r.dias).sort((a,b)=>a-b), med=ds.length?ds[Math.floor(ds.length/2)]:0;
 const M=S.meta;
 $('#sub').textContent=`${M.sitio||'Sitio'} · emitido ${M.emision||'—'} · ${fmt(S.recs.length)} registros`;
 $('#cLoad').classList.remove('empty');
 $('#lTitle').textContent=M.archivo||'Reporte de inventario';
 $('#lInfo').textContent=`Emitido ${M.emision||'—'} · ${fmt(S.recs.length)} registros en el orden del reporte · cargado ${M.cargado||'—'}. Queda guardado en este equipo.`;
 $('#load').firstChild.textContent='Cargar uno más nuevo';
 $('#note').innerHTML=`<b>${esc(M.archivo||'Excel')}</b><br>Emitido ${esc(M.emision||'—')}. ${fmt(S.recs.length)} registros en el orden del reporte.`;
 $('#kpis').innerHTML=[[fmt(tires.length),'Neumáticos (matrículas)'],[fmt(contRecs.length),'Contenedores 40′ en Portería'],[cap?Math.round(occ/cap*100)+'%':'—',`Ocupación zonas (${fmt(occ)} de ${fmt(cap)})`],[fmt(med),'Mediana de días almacenados']].map(k=>`<div class="kpi"><b>${k[0]}</b><span>${k[1]}</span></div>`).join('');
 const extra=['MESON','TRUCK'].map(u=>[u,tires.filter(r=>r.ubic.toUpperCase()===u).length]).filter(x=>x[1]);
 $('#zones').innerHTML=L.zones.map((z,i)=>`<button class="zrow" type="button" data-z="${i}"><span class="n">${z.name}</span><span class="bar"><i style="width:${(z.occ/z.cap*100).toFixed(1)}%"></i></span><span class="v">${z.n}/${z.cap} · ${Math.round(z.occ/z.cap*100)}%</span></button>`).join('')
  +extra.map(([u,n])=>`<button class="zrow" type="button" data-v="cad"><span class="n">${u==='MESON'?'Mesón':'Truck'}</span><span class="sub" style="margin:0">Bodega CAD</span><span class="v">${n} neum.</span></button>`).join('');
 $('#dups').innerHTML=S.dups.length?`<h3>Ubicaciones duplicadas</h3><p class="sub">${S.dups.length} posiciones tienen más de una matrícula en el reporte. Revisar en terreno.</p><div class="dup">${S.dups.map(([u,g])=>`<button class="link" type="button" data-id="${esc(g[0].id)}">${esc(u)} → ${g.map(r=>esc(r.id)).join(' · ')}</button>`).join('')}</div>`:'';
}

/* ---------- labels ---------- */
function addPin(pos,badge,text,cls){const el=document.createElement('div');el.className='pin '+cls;el.innerHTML=`<i>${esc(badge)}</i><span>${esc(text)}</span>`;$('#lbl').append(el);pins.push({pos,el})}
let pool=[];
function matPool(){pool=[];for(let i=0;i<110;i++){const el=document.createElement('div');el.className='mat';el.style.display='none';$('#lbl').append(el);pool.push({el,r:null})}}
const pv=new V3();
function labels(){
 const W=stage.clientWidth,H=stage.clientHeight, bot=H-56;
 const free=(x,y)=>y>0&&y<bot;
 const place=(el,pos,dy)=>{pv.copy(pos).project(cam);const sx=(pv.x+1)/2*W,sy=(1-pv.y)/2*H;if(pv.z>1||Math.abs(pv.x)>1.1||Math.abs(pv.y)>1.1||!free(sx,sy)){el.style.display='none';return false}
  el.style.display='';el.style.transform=`translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,${dy})`;return true};
 for(const p of pins){if(!S.labels){p.el.style.display='none';continue}place(p.el,p.pos,'-100%')}
 const shown=[];
 if(S.mats){const cp=cam.position,cand=[],boxes=[];
  if(S.labels){const sr=stage.getBoundingClientRect();for(const p of pins){if(p.el.style.display==='none')continue;const q=p.el.getBoundingClientRect();boxes.push([q.left-sr.left-4,q.top-sr.top-4,q.right-sr.left+4,q.bottom-sr.top+4])}}
  for(const arr of [tireRecs,contRecs])for(const r of arr){if(!S.hidden.has(r.cat))cand.push([cp.distanceToSquared(r.pos),r])}
  cand.sort((a,b)=>a[0]-b[0]);
  const maxL=Math.min(pool.length,Math.max(14,Math.round(W*H/8000)));
  for(const [,r] of cand){if(shown.length>=maxL)break;
   pv.set(r.pos.x,r.top+.4,r.pos.z).project(cam);if(pv.z>1||Math.abs(pv.x)>1||Math.abs(pv.y)>1)continue;
   const x=(pv.x+1)/2*W,y=(1-pv.y)/2*H,b=[x-44,y-28,x+44,y]; if(!free(x,y-28))continue;
   if(boxes.some(o=>b[0]<o[2]&&b[2]>o[0]&&b[1]<o[3]&&b[3]>o[1]))continue;
   boxes.push(b);shown.push([r,x,y])}}
 pool.forEach((s,i)=>{const it=shown[i];if(!it){s.el.style.display='none';s.r=null;return}const [r,x,y]=it;
  if(s.r!==r){s.r=r;s.el.innerHTML=`<b>${esc(r.id)}</b><small>${r.isCont?'CONT 40′':'CAI '+esc(r.cod)}</small>`}
  s.el.style.display='';s.el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`});
}

/* ---------- camera ---------- */
let anim=null;
function fly(tgt,pos,ms=900){if(!ms){ctl.target.copy(tgt);cam.position.copy(pos);return}anim={t0:ctl.target.clone(),p0:cam.position.clone(),tgt,pos,st:performance.now(),ms}}
function view(v,ms=900){
 document.querySelectorAll('#views [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
 const B=S.B;if(!B)return;const cx=(B.minX+B.maxX)/2,cz=(B.minZ+B.maxZ)/2,span=Math.max(B.maxX-B.minX,B.maxZ-B.minZ);
 if(v==='gen') fly(new V3(cx,0,cz),new V3(cx-span*.12,span*.55,cz+span*.72),ms);
 if(v==='top'){const w=stage.clientWidth,h=stage.clientHeight;
  const wv=Math.max(120,w-16), hv=Math.max(120,h-64);
  const sx=B.maxX-B.minX, sz=B.maxZ-B.minZ, rot=wv<hv&&sx>sz, t=Math.tan(cam.fov*Math.PI/360), a=rot?sz:sx, c=rot?sx:sz;
  const d=Math.max(a*h/(2*t*wv),c*h/(2*t*hv))*1.05;
  fly(new V3(cx,0,cz),rot?new V3(cx-.1,d,cz):new V3(cx,d,cz+.1),ms)}
 if(v==='anf') fly(B.anf.clone(),B.anf.clone().add(new V3(-40,120,190)),ms);
 if(v==='cad') fly(B.cad.clone(),B.cad.clone().add(new V3(-55,60,95)),ms);
}
function flyZone(z){fly(new V3(z.x0+z.w/2,0,z.z0+z.d/2),new V3(z.x0+z.w/2+z.w*.9+25,40+z.d*.25,z.z0+z.d+30));document.querySelectorAll('#views [data-v]').forEach(b=>b.classList.remove('on'))}
// On the phone the model is above the panel: bring it into view when something is chosen from the panel.
function showStage(){if(SMALL.matches){const r=$('#stageCard').getBoundingClientRect();if(r.top<0||r.bottom>innerHeight)window.scrollTo({top:scrollY+r.top-0,behavior:'smooth'})}}

/* ---------- selection ---------- */
function select(r,go=true){
 if(!r) return;
 S.sel=r; if(S.hidden.has(r.cat)){S.hidden.delete(r.cat);recolor()}
 marker.visible=true; marker.position.set(r.pos.x,r.top+2.2,r.pos.z);
 const same=S.recs.filter(x=>x.cod===r.cod).length;
 const rows=r.isCont?[['Ubicación',r.ubic],['Posición modelo',r.slot],['Bodega',r.bod],['Nave',r.nave||'—'],['BL',r.bl||'—'],['Recepción',r.frec],['Días',fmt(r.dias)],['Etiqueta',r.etq],['Fila Excel',r.n]]
  :[['CAI',r.cod],['Descripción',r.desc],['Ubicación',r.ubic],['Fila / Pos.',r.z!=null?`F${String(r.f).padStart(2,'0')} · P${String(r.p).padStart(2,'0')}`:'—'],['Bodega',r.bod],['Medida',`${r.medida} · Ø ${r.D.toFixed(2).replace('.',',')} m`],['Peso',r.peso&&r.peso!=='1'?fmt(+r.peso)+' kg':'—'],['Recepción',r.frec],['Días',fmt(r.dias)],['Nave',r.nave||'—'],['BL',r.bl||'—'],['Tratamiento',r.trat||'—'],['Mismo CAI',`${same} en inventario`],['Fila Excel',r.n]];
 const where=r.isCont?'Portería CAD':r.z!=null?`Zona ${r.z}`:r.ubic==='MESON'?'Mesón CAD':r.ubic==='TRUCK'?'Truck CAD':r.ubic;
 $('#card').innerHTML=`<button class="x" type="button" aria-label="Cerrar">×</button><div class="k">${esc(where)}${r.dupN?` · <span style="color:#d6336c">ubicación duplicada</span>`:''}</div><h2>${esc(r.id)}</h2><dl>${rows.map(x=>`<dt>${x[0]}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>`;
 $('#card').hidden=false; $('#card .x').onclick=()=>{$('#card').hidden=true;marker.visible=false;S.sel=null};
 if(go){const p=r.pos;fly(new V3(p.x,p.y,p.z),new V3(p.x+14,p.y+12,p.z+20));document.querySelectorAll('#views [data-v]').forEach(b=>b.classList.remove('on'));showStage()}
}
const ray=new THREE.Raycaster(), ptr=new THREE.Vector2(); let down=null;
cv.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];anim=null});
cv.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>6)return;
 const b=cv.getBoundingClientRect();ptr.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(ptr,cam);
 const hit=ray.intersectObjects([tireMesh,hubMesh,contMesh].filter(Boolean),false)[0];
 if(hit){select(hit.object===contMesh?contRecs[hit.instanceId]:tireRecs[hit.instanceId],false)}});

/* ---------- physical count ---------- */
const VS={ok:['Correcta','#27ae60'],falta:['No está','#eb5757'],dif:['Otra matrícula','#f2994a'],vacia:['Libre confirmada','#27ae60'],sobra:['Sobrante','#f2994a']};
const VPEND=['Pendiente','#8a97a6'];
S.ver={}; S.ckey=''; S.vr={area:'ALL',empty:false,skip:true,i:0}; S.route=[]; S.vFocus=false; S.vLast='';
const pad2=n=>String(n).padStart(2,'0');
const normId=s=>String(s||'').toUpperCase().replace(/\s+/g,'');
const getV=k=>{const v=S.ver[k];return v&&v.e!=='p'&&VS[v.e]?v:null};
function hashStr(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
function areaOf(r){return r.isCont?'PORTERIA':r.z!=null?'Z'+pad2(r.z):({MESON:'MESON',TRUCK:'TRUCK'})[r.ubic.toUpperCase()]||'OTRAS'}
const AREA_TXT=a=>a==='ALL'?'Todos los neumáticos':a==='PORTERIA'?'Contenedores en Portería':a==='MESON'?'Mesón':a==='TRUCK'?'Truck':a==='OTRAS'?'Otras ubicaciones':/^Z\d+$/.test(a)?'Zona '+(+a.slice(1)):a;
const vkey=st=>st.rec?'r:'+st.rec.id:'c:'+st.ubic;
const vmsg=t=>{$('#vMsg').textContent=t};
const hint=t=>{const h=$('#vHint');if(h)h.textContent=t};
function hace(t){if(!t)return'';const d=(Date.now()-t)/1000;if(d<60)return'recién';if(d<3600)return`hace ${Math.round(d/60)} min`;return new Date(t).toLocaleString('es-CL',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
const saveVer=()=>{if(!lsSet(PFX+'conteo-'+S.ckey,{items:S.ver}))vmsg('No se pudo guardar el conteo en este equipo (memoria llena).')};

function initVer(){
 S.ckey='c'+hashStr((S.meta.emision||'')+'|'+(S.meta.sitio||'')+'|'+S.recs.length+'|'+(S.recs[0]?.id||''));
 S.ver={}; S.vLast='';
 const saved=lsGet(PFX+'conteo-'+S.ckey); if(saved&&saved.items) mergeVer(saved.items);
 S.vr=Object.assign({area:'ALL',empty:false,skip:true,i:0},lsGet(PFX+'ruta-'+S.ckey)||{});
 fillAreas(); buildRoute(); renderVer();
}
function fillAreas(){
 const opts=['ALL',...S.L.zones.map(z=>z.name),...['MESON','TRUCK','OTRAS'].filter(a=>tireRecs.some(r=>areaOf(r)===a)),...(contRecs.length?['PORTERIA']:[])];
 if(!opts.includes(S.vr.area)) S.vr.area='ALL';
 $('#vArea').innerHTML=opts.map(a=>{const n=a==='ALL'?tireRecs.length:a==='PORTERIA'?contRecs.length:tireRecs.filter(r=>areaOf(r)===a).length;return `<option value="${a}"${a===S.vr.area?' selected':''}>${esc(AREA_TXT(a))} (${fmt(n)})</option>`}).join('');
 $('#vEmpty').checked=S.vr.empty; $('#vSkip').checked=S.vr.skip;
}
function buildRoute(){
 const L=S.L,a=S.vr.area,steps=[],cell={};
 tireRecs.forEach(r=>{if(r.z!=null)(cell[r.ubic.toUpperCase()]??=[]).push(r)});
 for(const z of L.zones){ if(a!=='ALL'&&a!==z.name) continue;
  for(let f=1;f<=z.F;f++){ const ps=[];for(let p=1;p<=z.P;p++)ps.push(p); if(f%2===0)ps.reverse();
   for(const p of ps){ const ubic=`${z.name}-F${pad2(f)}-P${pad2(p)}`, recs=cell[ubic]||[];
    if(recs.length) recs.forEach(r=>steps.push({rec:r,ubic:r.ubic.toUpperCase(),area:z.name}));
    else if(S.vr.empty) steps.push({ubic,area:z.name,pos:new V3(z.x0+(p-.5)*PS,0,z.z0+(f-.5)*FS),top:.3});
   }}}
 for(const ar of ['MESON','TRUCK','OTRAS']) if(a==='ALL'||a===ar) tireRecs.filter(r=>areaOf(r)===ar).forEach(r=>steps.push({rec:r,ubic:r.ubic,area:ar}));
 if(a==='PORTERIA') contRecs.forEach(r=>steps.push({rec:r,ubic:r.ubic,area:'PORTERIA'}));
 S.route=steps; if(S.vr.i>=steps.length||S.vr.i<0) S.vr.i=0;
}
function nextPending(from){const n=S.route.length;for(let i=from+1;i<n;i++)if(!getV(vkey(S.route[i])))return i;for(let i=0;i<=Math.min(from,n-1);i++)if(!getV(vkey(S.route[i])))return i;return -1}
function goStep(i,go=true){ if(!S.route.length){renderVer();return} S.vr.i=Math.max(0,Math.min(S.route.length-1,i)); lsSet(PFX+'ruta-'+S.ckey,S.vr); renderVer(); if(go) focusStep(S.route[S.vr.i]) }
function focusStep(st){ if(!st||!marker) return;
 const p=st.rec?st.rec.pos:st.pos, top=st.rec?st.rec.top:st.top;
 if(st.rec&&S.hidden.has(st.rec.cat)){S.hidden.delete(st.rec.cat);recolor()}
 S.sel={top,pos:p}; marker.visible=true; marker.position.set(p.x,top+2.2,p.z); $('#card').hidden=true;
 fly(new V3(p.x,p.y,p.z),new V3(p.x+9,p.y+11,p.z+17)); document.querySelectorAll('#views [data-v]').forEach(b=>b.classList.remove('on'));
}
function openVer(){ if(!S.L) return; if(S.mode!=='verif'){S.mode='verif';$('#mode').value='verif';S.hidden.clear();recolor()} const st=S.route[S.vr.i]; if(st) focusStep(st) }
function vStats(){const c={ok:0,falta:0,dif:0,vacia:0,sobra:0,p:0};S.route.forEach(st=>{const v=getV(vkey(st));c[v?v.e:'p']++});return c}
function renderVer(){
 if(!S.L){$('#vProg').innerHTML='';$('#vStep').innerHTML='<div class="vcard"><b>Sube el reporte de inventario para empezar el conteo.</b></div>';$('#vList').innerHTML='';return}
 const c=vStats(),tot=S.route.length,done=tot-c.p;
 $('#vProg').innerHTML=`<div class="srow" style="grid-template-columns:1fr auto;padding:0 0 6px"><b>${fmt(done)} de ${fmt(tot)} revisadas</b><span class="v">${tot?Math.round(done/tot*100):0}%</span></div><div class="bar" style="height:10px"><i style="width:${tot?(done/tot*100).toFixed(1):0}%;background:#27ae60"></i></div>
 <div class="vcounts">${['ok','falta','dif','vacia','sobra'].filter(k=>c[k]||k==='ok'||k==='falta'||k==='dif').map(k=>`<span class="vc"><i style="background:${VS[k][1]}"></i>${VS[k][0]} ${fmt(c[k])}</span>`).join('')}<span class="vc"><i style="background:${VPEND[1]}"></i>Pendientes ${fmt(c.p)}</span></div>${S.vLast?`<div class="vmsg" style="margin:-4px 0 10px">Último: ${esc(S.vLast)}</div>`:''}`;
 renderStep(); renderList();
}
function renderStep(){
 const el=$('#vStep'), st=S.route[S.vr.i];
 if(!st){el.innerHTML=`<div class="vcard"><b>No hay posiciones para contar en esta área.</b><div class="vsub">Activa «Recorrer también las posiciones libres» o elige otra área.</div></div>`;return}
 const v=getV(vkey(st)), r=st.rec;
 const stTxt=v?`${VS[v.e][0]}${v.f?' · encontrada '+esc(v.f):''}${v.x?' (registrada en '+esc(v.x)+')':''} · ${hace(v.t)}${v.q?' · '+esc(v.q):''}`:'Pendiente';
 el.innerHTML=`<div class="vcard ${v?'s-'+v.e:''}">
  <div class="vk">Paso ${fmt(S.vr.i+1)} de ${fmt(S.route.length)} · ${esc(AREA_TXT(st.area))}</div>
  <div class="vloc mono">${esc(st.ubic)}</div>
  ${r?`<div class="vexp">Debe estar<b class="mono">${esc(r.id)}</b></div><div class="vsub">${r.isCont?'Contenedor 40′':'CAI '+esc(r.cod)+' · '+esc(r.medida)} · ${fmt(r.dias)} días${r.dupN?' · <span style="color:#d6336c">ubicación duplicada</span>':''}</div>`
     :`<div class="vexp">Posición libre<b>Debe estar vacía</b></div>`}
  <div class="vst">Estado: <b>${stTxt}</b></div>
  <input class="vin mono" id="vIn" placeholder="Escanea o escribe la matrícula" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Matrícula encontrada">
  <div class="vbtns">${r?`<button class="vb ok" type="button" data-a="ok">✓ Está</button><button class="vb no" type="button" data-a="falta">✗ No está</button><button class="vb dif" type="button" data-a="dif">Hay otra matrícula</button>`
     :`<button class="vb ok" type="button" data-a="vacia">✓ Está vacía</button><button class="vb dif" type="button" data-a="sobra" style="grid-column:auto">Hay un neumático</button>`}</div>
  <input type="text" class="vnote" id="vNote" placeholder="Observación (opcional)" value="${esc(v?.n||'')}" aria-label="Observación">
  <div class="vnav"><button class="btn" type="button" data-a="prev">← Anterior</button><button class="btn" type="button" data-a="next">Siguiente →</button></div>
  <div class="vmsg" id="vHint"></div></div>`;
 if(S.vFocus) $('#vIn').focus({preventScroll:true});
}
function renderList(){
 const items=S.route.map((st,i)=>[st,i,getV(vkey(st))]).filter(([,,v])=>v&&['falta','dif','sobra'].includes(v.e));
 $('#vList').innerHTML=items.length?items.map(([st,i,v])=>`<button type="button" data-i="${i}"><b class="mono">${esc(st.ubic)}</b><span>${VS[v.e][0]}${v.f?' · '+esc(v.f):''}</span></button>`).join(''):'<p class="sub">Sin diferencias en esta área por ahora.</p>';
}
function setVer(st,e,found){
 const k=vkey(st), ex=found?S.recs.find(r=>normId(r.id)===found&&(!st.rec||r!==st.rec)):null;
 S.ver[k]={e,f:found||'',x:ex&&e!=='ok'?ex.ubic:'',n:($('#vNote')?.value||'').trim().slice(0,200),t:Date.now(),q:($('#vWho').value||'').trim().slice(0,60)};
 saveVer();
 return ex;
}
function act(st,e,found){
 const ex=setVer(st,e,found);
 let m=`${st.ubic} · ${VS[e][0]}`; if(found&&e!=='ok') m+=ex?` · ${found} figura en ${ex.ubic}`:` · ${found} no está en el inventario`;
 S.vLast=m; if(S.mode==='verif') recolor();
 const n=S.vr.skip?nextPending(S.vr.i):S.vr.i+1;
 if(n<0||n>=S.route.length){S.vLast+=' · área completa'; renderVer(); vmsg('Terminaste el recorrido de esta área. Revisa las diferencias y descarga los resultados.')}
 else goStep(n);
}
function mergeVer(items){
 for(const [k,v] of Object.entries(items||{})){ if(!v||typeof v!=='object') continue;
  S.ver[k]={e:VS[v.e]?v.e:'p',f:String(v.f||'').slice(0,60),x:String(v.x||'').slice(0,40),n:String(v.n||'').slice(0,200),q:String(v.q||'').slice(0,60),t:+v.t||0} }
}

/* ---------- reading the WMS report (.xlsx) ---------- */
function unzip(buf){
 const b=new Uint8Array(buf),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let e=b.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw new Error('zip');
 const n=dv.getUint16(e+10,true),out=new Map(),dec=new TextDecoder();let p=dv.getUint32(e+16,true);
 for(let i=0;i<n;i++){
  if(dv.getUint32(p,true)!==0x02014b50)throw new Error('zip');
  const method=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
  const name=dec.decode(b.subarray(p+46,p+46+nl)),start=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);
  out.set(name,{method,data:b.subarray(start,start+cs)});p+=46+nl+xl+cl;
 }
 return out;
}
const pipe=async(u8,stream)=>new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
async function zipText(z,name){
 const e=z.get(name);if(!e)return null;
 if(e.method===0)return new TextDecoder().decode(e.data);
 if(e.method!==8||!('DecompressionStream' in window))throw new Error('old');
 return new TextDecoder().decode(await pipe(e.data,new DecompressionStream('deflate-raw')));
}
const colIx=ref=>{let n=0;for(const ch of ref.replace(/\d+$/,''))n=n*26+ch.charCodeAt(0)-64;return n-1};
const serialDate=v=>{const d=new Date(Math.round((v-25569)*864e5));return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth()+1)}-${pad2(d.getUTCDate())}`};
async function firstSheet(buf){
 const z=unzip(buf),P=new DOMParser(),X=t=>P.parseFromString(t,'application/xml');
 const wb=X(await zipText(z,'xl/workbook.xml')),rels=X(await zipText(z,'xl/_rels/workbook.xml.rels')||'<r/>');
 const target={};for(const r of rels.getElementsByTagName('Relationship'))target[r.getAttribute('Id')]=r.getAttribute('Target');
 const ssT=await zipText(z,'xl/sharedStrings.xml'),ss=[];
 if(ssT)for(const si of X(ssT).getElementsByTagName('si')){let s='';for(const t of si.getElementsByTagName('t'))if(t.parentNode.nodeName!=='rPh')s+=t.textContent;ss.push(s)}
 const sh=wb.getElementsByTagName('sheet')[0]; if(!sh) throw new Error('vacío');
 let t=target[sh.getAttribute('r:id')]||'xl/worksheets/sheet1.xml';t=t.startsWith('/')?t.slice(1):t.startsWith('xl/')?t:'xl/'+t.replace(/^\.\//,'');
 const xml=await zipText(z,t); if(!xml) throw new Error('vacío');
 const rows=[];
 for(const row of X(xml).getElementsByTagName('row')){
  const ri=+row.getAttribute('r')-1,arr=[];
  for(const c of row.getElementsByTagName('c')){
   const ty=c.getAttribute('t'),v=c.getElementsByTagName('v')[0];let val='';
   if(ty==='s')val=v?ss[+v.textContent]??'':'';
   else if(ty==='inlineStr'){const is=c.getElementsByTagName('is')[0];val=is?is.textContent:''}
   else if(v)val=v.textContent;
   arr[colIx(c.getAttribute('r'))]=val;
  }
  rows[ri>=0?ri:rows.length]=Array.from(arr,x=>x??'');
 }
 return Array.from(rows,r=>r||[]);
}
// Header keys: accents removed; the WMS export sometimes has broken accents (�), so those letters match anything.
const hk=s=>norm(s).replace(/\s+/g,' ');
const WANT={id:/^contenedor$/,cod:/^cod\.? ?producto$/,desc:/^descripci.n$/,ubic:/^ubicaci.n$/,bod:/^bodega$/,frec:/^f\.? ?recepci.n$/,dias:/^d.as almacenados$/,nave:/^nave$/,bl:/^bl$/,peso:/^peso$/,trat:/^tipo tratam/,fexp:/^f\.? ?expiraci.n$/,etq:/^etiqueta$/,serie:/^serie$/};
async function readReport(f){
 const buf=await f.arrayBuffer(), b=new Uint8Array(buf.slice(0,4));
 if(!(b[0]===0x50&&b[1]===0x4B)) throw new Error(b[0]===0xD0&&b[1]===0xCF?'Ese archivo es un Excel antiguo (.xls). Ábrelo en Excel y guárdalo como .xlsx.':'Ese archivo no es un Excel .xlsx.');
 let A; try{A=await firstSheet(buf)}catch(e){throw new Error(e.message==='old'?'Este navegador es muy antiguo para leer el Excel. Actualízalo o usa Chrome.':'No pude abrir el Excel.')}
 const hi=A.findIndex(r=>r.some(c=>WANT.id.test(hk(c)))&&r.some(c=>WANT.ubic.test(hk(c))));
 if(hi<0) throw new Error('No encontré la fila de encabezados (Contenedor, Ubicación…). Sube el REPORTEINVENTARIO SP tal como sale del WMS.');
 const H=A[hi].map(hk), idx=COLS.map(c=>H.findIndex(h=>WANT[c].test(h)));
 const iF=COLS.indexOf('frec'), iX=COLS.indexOf('fexp');
 const rows=A.slice(hi+1).filter(r=>String(r[idx[0]]??'').trim()).map(r=>idx.map((j,k)=>{let v=j<0?'':String(r[j]??'');if((k===iF||k===iX)&&/^\d{5}(\.\d+)?$/.test(v))v=serialDate(+v);return v}));
 if(!rows.length) throw new Error('El reporte no tiene registros bajo los encabezados.');
 const top=A.slice(0,hi).flat().map(x=>String(x??'')),ei=top.findIndex(c=>hk(c).startsWith('fecha emisi')),si=top.findIndex(c=>hk(c)==='sitio:');
 const nxt=i=>i<0?'':top.slice(i+1).find(c=>c.trim())||'';
 const d=new Date();
 return {rows,meta:{archivo:f.name,emision:nxt(ei),sitio:nxt(si),cargado:`${pad2(d.getDate())}-${pad2(d.getMonth()+1)}-${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`}};
}
async function loadFile(f){
 $('#lErr').textContent='';
 try{
  const {rows,meta}=await readReport(f);
  ingest(rows,meta);
  if(!lsSet(STORE,{meta:S.meta,rows:S.raw})) $('#lErr').textContent='El modelo quedó cargado, pero no se pudo guardar en este equipo: al cerrar la página hay que subirlo de nuevo.';
 }catch(e){$('#lErr').textContent=e.message||'No pude leer ese archivo.'}
}
$('#file').addEventListener('change',e=>{const f=e.target.files[0];if(f)loadFile(f);e.target.value=''});
{const z=$('#cLoad');
 z.addEventListener('dragover',e=>{e.preventDefault();z.classList.add('over')});
 z.addEventListener('dragleave',()=>z.classList.remove('over'));
 z.addEventListener('drop',e=>{e.preventDefault();z.classList.remove('over');const f=e.dataTransfer.files[0];if(f)loadFile(f)});}

/* ---------- export (.xlsx written here) ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}})();
async function packEntry(text){
 const data=new TextEncoder().encode(text),crc=CRC(data);
 if('CompressionStream' in window){try{const c=await pipe(data,new CompressionStream('deflate-raw'));return{method:8,crc,cs:c.length,us:data.length,data:c}}catch(e){}}
 return{method:0,crc,cs:data.length,us:data.length,data};
}
function zipBlob(entries){
 const enc=new TextEncoder(),parts=[],cen=[];let off=0;
 const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
 for(const[name,e]of entries){const nb=enc.encode(name);
  const lh=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(e.method),...u16(0),...u16(0x21),...u32(e.crc),...u32(e.cs),...u32(e.us),...u16(nb.length),...u16(0)]);
  parts.push(lh,nb,e.data);
  cen.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(e.method),...u16(0),...u16(0x21),...u32(e.crc),...u32(e.cs),...u32(e.us),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);
  off+=lh.length+nb.length+e.data.length}
 const cl=cen.reduce((a,b)=>a+b.length,0);
 const end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(entries.length),...u16(entries.length),...u32(cl),...u32(off),...u16(0)]);
 return new Blob([...parts,...cen,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const xe=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
const colL=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s};
function sheetXml(aoa,widths,filter,head){
 const rows=aoa.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>{const ref=colL(ci)+(ri+1),s=head.includes(ri)?' s="1"':'';
  return typeof v==='number'?`<c r="${ref}"${s}><v>${v}</v></c>`:`<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xe(v)}</t></is></c>`}).join('')}</row>`).join('');
 const nc=Math.max(...aoa.map(r=>r.length));
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${filter?'<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>':''}</sheetView></sheetViews><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>${filter?`<autoFilter ref="A1:${colL(nc-1)}${aoa.length}"/>`:''}</worksheet>`;
}
async function buildXlsx(sheets){
 const W='http://schemas.openxmlformats.org/spreadsheetml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const files=[
  ['[Content_Types].xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
  ['_rels/.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ['xl/workbook.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${W}" xmlns:r="${R}"><sheets>${sheets.map((s,i)=>`<sheet name="${xe(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets>${sheets.map((s,i)=>s.filter?`<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xe(s.name)}'!$A$1:$${colL(s.rows[0].length-1)}$${s.rows.length}</definedName></definedNames>`:'').join('')}</workbook>`],
  ['xl/_rels/workbook.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${R}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
  ['xl/styles.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${W}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF44546A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
  ...sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,sheetXml(s.rows,s.widths,s.filter,s.head)])
 ];
 const entries=[];for(const [n,t] of files) entries.push([n,await packEntry(t)]);
 return zipBlob(entries);
}
function verTable(){
 const H=['Área','Ubicación','Matrícula esperada','CAI','Descripción','Estado','Matrícula encontrada','Figura en','Observación','Verificado por','Fecha y hora'];
 const ft=t=>t?new Date(t).toLocaleString('es-CL'):'';
 const rows=S.recs.map(r=>{const v=getV('r:'+r.id);return [AREA_TXT(areaOf(r)),r.ubic,r.id,r.cod,r.desc,v?VS[v.e][0]:'Pendiente',v?.f||'',v?.x||'',v?.n||'',v?.q||'',ft(v?.t)]});
 Object.keys(S.ver).filter(k=>k.startsWith('c:')).sort().forEach(k=>{const v=getV(k);if(v)rows.push([AREA_TXT(k.slice(2,5)),k.slice(2),'','','Posición libre',VS[v.e][0],v.f||'',v.x||'',v.n||'',v.q||'',ft(v.t)])});
 return [H,rows];
}
$('#vXls').onclick=async()=>{
 if(!S.L){vmsg('Primero sube el reporte de inventario.');return}
 try{
  const [H,rows]=verTable(), cnt={}; rows.forEach(r=>cnt[r[5]]=(cnt[r[5]]||0)+1);
  const res=[['Inventario',S.meta.archivo||''],['Emitido',S.meta.emision||''],['Exportado',new Date().toLocaleString('es-CL')],[],['Estado','Cantidad'],...Object.entries(cnt)];
  const blob=await buildXlsx([{name:'Resumen',rows:res,widths:[22,44],head:[4]},{name:'Verificación',rows:[H,...rows],widths:[16,15,17,9,38,16,19,15,30,20,19],filter:true,head:[0]}]);
  const name=`Verificacion_${(S.meta.sitio||'inventario').replace(/[^\w-]/g,'')}_${new Date().toISOString().slice(0,10)}.xlsx`;
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),5000); vmsg('Excel descargado.');
 }catch(e){vmsg('No se pudo generar el Excel. Usa «Copiar tabla» y pégala en Excel.')}
};
$('#vCopy').onclick=async()=>{if(!S.L){vmsg('Primero sube el reporte de inventario.');return}const [H,rows]=verTable();const tsv=[H,...rows].map(r=>r.map(c=>String(c).replace(/[\t\n]/g,' ')).join('\t')).join('\n');
 vmsg(await copyText(tsv)?`Tabla copiada (${fmt(rows.length)} filas). Pégala en Excel.`:'No se pudo copiar en este navegador.')};
let resetArm=0;
$('#vReset').onclick=e=>{
 const keys=S.route.map(vkey).filter(k=>getV(k));
 if(!keys.length){vmsg('No hay registros que borrar en esta área.');return}
 if(Date.now()-resetArm>5000){resetArm=Date.now();e.target.textContent=`Toca otra vez para borrar ${fmt(keys.length)} registros`;setTimeout(()=>{e.target.textContent='Reiniciar el conteo de esta área'},5000);return}
 resetArm=0; e.target.textContent='Reiniciar el conteo de esta área';
 keys.forEach(k=>delete S.ver[k]); saveVer();
 S.vLast=''; if(S.mode==='verif') recolor(); goStep(0); vmsg('Conteo de esta área reiniciado.');
};
$('#vArea').onchange=e=>{S.vr.area=e.target.value;S.vr.i=0;buildRoute();const n=nextPending(-1);goStep(n<0?0:n)};
$('#vEmpty').onchange=e=>{const cur=S.route[S.vr.i],ck=cur&&vkey(cur);S.vr.empty=e.target.checked;buildRoute();const i=S.route.findIndex(s=>vkey(s)===ck);goStep(i<0?0:i,false)};
$('#vSkip').onchange=e=>{S.vr.skip=e.target.checked;lsSet(PFX+'ruta-'+S.ckey,S.vr)};
try{$('#vWho').value=localStorage.getItem(WHO)||''}catch(e){}
$('#vWho').oninput=e=>{try{localStorage.setItem(WHO,e.target.value)}catch(_){}};
$('#vList').onclick=e=>{const b=e.target.closest('[data-i]');if(b){goStep(+b.dataset.i);showStage()}};
$('#vStep').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,st=S.route[S.vr.i];if(!st)return;
 if(a==='prev')return goStep(S.vr.i-1); if(a==='next')return goStep(S.vr.i+1);
 const val=normId($('#vIn').value);
 if(a==='dif'||a==='sobra'){ if(!val){hint('Escribe o escanea la matrícula que encontraste y vuelve a tocar el botón.');$('#vIn').focus();return}
  if(st.rec&&val===normId(st.rec.id)) return act(st,'ok','');
  return act(st,a,val) }
 act(st,a,'');
};
$('#vStep').addEventListener('keydown',e=>{ if(e.key!=='Enter'||e.target.id!=='vIn') return; e.preventDefault();
 const st=S.route[S.vr.i], val=normId(e.target.value); if(!st||!val) return;
 if(st.rec) val===normId(st.rec.id)?act(st,'ok',''):act(st,'dif',val); else act(st,'sobra',val) });
document.addEventListener('focusin',e=>{const t=e.target;if(t.matches&&t.matches('input,select,textarea'))S.vFocus=t.id==='vIn'});

/* ---------- UI events ---------- */
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>{if(t.dataset.t==='ver')openVer();document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x===t));document.querySelectorAll('.pane').forEach(p=>p.classList.toggle('on',p.id==='p-'+t.dataset.t))});
$('#mode').onchange=e=>{S.mode=e.target.value;S.hidden.clear();if(S.L)recolor()};
$('#leg').onclick=e=>{const b=e.target.closest('.row');if(!b)return;const k=b.dataset.k;S.hidden.has(k)?S.hidden.delete(k):S.hidden.add(k);recolor()};
$('#all').onclick=()=>{S.hidden.clear();if(S.L)recolor()};
$('#none').onclick=()=>{S.cats.forEach(c=>S.hidden.add(c.k));if(S.L)recolor()};
$('#zones').onclick=e=>{const b=e.target.closest('.zrow');if(!b)return;b.dataset.v?view(b.dataset.v):flyZone(S.L.zones[+b.dataset.z]);showStage()};
$('#dups').onclick=e=>{const b=e.target.closest('[data-id]');if(b)select(S.recs.find(r=>r.id===b.dataset.id))};
$('#views').onclick=e=>{const b=e.target.closest('[data-v]');if(b)view(b.dataset.v)};
$('#tLbl').onclick=e=>{S.labels=!S.labels;e.target.classList.toggle('on',S.labels);if(floorTxt)floorTxt.visible=S.labels};
$('#tMat').onclick=e=>{S.mats=!S.mats;e.target.classList.toggle('on',S.mats)};

/* ---------- search ---------- */
{
 const qEl=$('#q'), resEl=$('#res'), qx=$('#qx'); let hits=[], hi=-1, zoneHit=null;
 const ICON_T='<svg class="gi" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="3"/></svg>';
 const ICON_C='<svg class="gi" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5.5" width="16" height="9" rx="1"/><path d="M6 5.5v9M10 5.5v9M14 5.5v9"/></svg>';
 const ICON_Z='<svg class="gi" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 18s6-5.2 6-10a6 6 0 10-12 0c0 4.8 6 10 6 10z"/><circle cx="10" cy="8" r="2.2"/></svg>';
 const FL=['Matrícula','Ubicación','CAI','BL','Nave','Descripción','Serie','Tratamiento'];
 const fields=r=>[r.id,r.ubic,r.cod,r.bl,r.nave,r.desc,r.serie,r.trat];
 const hl=(text,q)=>{const t=String(text??''),i=t.toLowerCase().indexOf(q);return i<0?esc(t):esc(t.slice(0,i))+'<mark>'+esc(t.slice(i,i+q.length))+'</mark>'+esc(t.slice(i+q.length))};
 function close(){resEl.hidden=true;hi=-1;qEl.setAttribute('aria-expanded','false')}
 function run(){
  const raw=qEl.value.trim(), q=norm(raw), ql=raw.toLowerCase(); qx.hidden=!qEl.value;
  if(q.length<2){close();return}
  const t0=performance.now(), scored=[];
  for(const r of S.recs){ let best=null; fields(r).forEach((v,k)=>{const n=norm(v),i=n.indexOf(q);if(i<0)return;const sc=k*10+(i?5:0)+(n===q?-6:0);if(!best||sc<best.sc)best={sc,k}}); if(best)scored.push([best.sc,r,best.k]) }
  scored.sort((a,b)=>a[0]-b[0]||a[1].n-b[1].n);
  const zm=q.match(/^(?:zona\s*|z)0?(\d{1,2})$/); zoneHit=zm&&S.L?S.L.zones.find(z=>z.z===+zm[1]):null;
  hits=scored.slice(0,50); hi=-1;
  const secs=((performance.now()-t0)/1000).toFixed(2).replace('.',',');
  resEl.innerHTML=!S.L?'<div class="gnone">Primero sube el reporte de inventario.</div>':(zoneHit?`<button type="button" class="gz" data-z="${S.L.zones.indexOf(zoneHit)}">${ICON_Z}<span><div class="gt">Ir a la Zona ${zoneHit.z}</div><div class="g2">${fmt(zoneHit.n)} neumáticos · ${fmt(zoneHit.cap)} posiciones</div></span></button>`:'')
   +(scored.length?`<div class="gm">${scored.length===1?'1 resultado':fmt(scored.length)+' resultados'} (${secs} segundos)${scored.length>hits.length?' · mostrando los '+hits.length+' primeros':''}</div>`
     +hits.map(([,r,k],i)=>{const sub=k>=2?`${FL[k]}: ${hl(fields(r)[k],ql)}`:(r.isCont?'Contenedor 40′'+(r.nave?' · '+esc(r.nave):''):'CAI '+esc(r.cod)+' · '+esc(r.desc));
       return `<button type="button" data-i="${i}" role="option">${r.isCont?ICON_C:ICON_T}<span><div class="gt">${k===0?hl(r.id,ql):esc(r.id)} · ${k===1?hl(r.ubic,ql):esc(r.ubic)}</div><div class="g2">${sub}</div></span></button>`}).join('')
     :(zoneHit?'':`<div class="gnone">No se encontraron resultados para <b>${esc(raw)}</b>.<br><span style="color:var(--mut);font-size:13px">Prueba con parte de la matrícula, la ubicación (Z04-F17) o el CAI.</span></div>`));
  resEl.hidden=false; qEl.setAttribute('aria-expanded','true');
 }
 function mark(){resEl.querySelectorAll('[data-i]').forEach(b=>b.classList.toggle('on',+b.dataset.i===hi));const b=resEl.querySelector(`[data-i="${hi}"]`);if(b)b.scrollIntoView({block:'nearest'})}
 function pick(i){const h=hits[i];if(!h)return;qEl.value=h[1].id;qx.hidden=false;close();if(SMALL.matches)qEl.blur();select(h[1])}
 qEl.addEventListener('input',run);
 qEl.addEventListener('focus',()=>{if(qEl.value.trim().length>=2)run()});
 qEl.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'&&hits.length){e.preventDefault();hi=Math.min(hits.length-1,hi+1);mark()}
  else if(e.key==='ArrowUp'&&hits.length){e.preventDefault();hi=Math.max(0,hi-1);mark()}
  else if(e.key==='Enter'){e.preventDefault();if(resEl.hidden)run();if(hi>=0)pick(hi);else if(zoneHit&&!hits.length){close();flyZone(zoneHit);showStage()}else if(hits.length)pick(0)}
  else if(e.key==='Escape'){close();qEl.blur()}});
 resEl.addEventListener('click',e=>{const z=e.target.closest('[data-z]');if(z){close();flyZone(S.L.zones[+z.dataset.z]);showStage();return}const b=e.target.closest('[data-i]');if(b)pick(+b.dataset.i)});
 qx.addEventListener('click',()=>{qEl.value='';qx.hidden=true;close();qEl.focus()});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.gs'))close()});
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.target.matches('input,textarea,select')){e.preventDefault();qEl.focus()}});
}

/* ---------- loop ---------- */
function loop(t){
 if(anim){const k=Math.min(1,(t-anim.st)/anim.ms),e=k<.5?2*k*k:1-(-2*k+2)**2/2;ctl.target.lerpVectors(anim.t0,anim.tgt,e);cam.position.lerpVectors(anim.p0,anim.pos,e);if(k>=1)anim=null}
 ctl.update(); if(marker&&marker.visible&&S.sel) marker.position.y=S.sel.top+2.2+Math.sin(t/260)*.4;
 renderer.render(scene,cam); labels(); requestAnimationFrame(loop);
}
if(renderer){resize(); requestAnimationFrame(loop)}
else $('#msg').textContent='Este navegador no puede mostrar el modelo 3D (WebGL desactivado). El resumen y el conteo funcionan igual.';

/* ---------- start: last report saved on this device ---------- */
renderVer();
{const d=lsGet(STORE); if(d&&Array.isArray(d.rows)&&d.rows.length&&d.meta) ingest(d.rows,d.meta)}
}
