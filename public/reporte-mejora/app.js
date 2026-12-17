/* Reporte de mejora (análisis de causa). Same structure as the improvement-meeting deck: cover, service, factors,
   critical problems A/B/C, causes of each, Ishikawa 6M, commitments, photos and incidents.
   Every slide is described once as a list of shapes in millimetres; the same list is drawn as SVG for the live
   preview and with jsPDF for the PDF, and text is wrapped with jsPDF's own font metrics, so both look alike. */
"use strict";
{
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const KEY="reporte-mejora-v1";
const W=254,H=142.875,PT=0.352778;
const C={navy:"#0B2F4E",blue:"#008AD8",blueD:"#006BA8",blueBg:"#E3F2FC",card:"#EEF3F7",ink:"#2E3438",mut:"#5B6770",line:"#D5DEE6",red:"#D32F2F",green:"#00A86B",greenD:"#00704C",greenBg:"#E3F6EE",soft:"#CFE6F5",bone:"#8496A3",ph:"#9AA6B0",phDark:"#7FA3BF",rib:"#0A94E2"};
const M6=[["mat","Materiales (insumos)"],["maq","Maquinaria (herramientas o tecnología)"],["mo","Mano de obra (personas)"],["met","Métodos (procesos)"],["med","Medición (datos / métricas)"],["amb","Medio ambiente (entorno)"]];
const NAMES=["Datos","Factores","Causas","6M","Acciones","Fotos","Enviar"];
// limits of the form, and how many rows fit on one slide (the rest goes to continuation slides)
const LET="ABC",MAXF=30,MAXCA=12,MAXK=8,MAXP=6,MAXM=12,MAXI=4,PERF=12,PERC=6;
const SIMPLE=["titulo","empresa","sucursal","fecha","operacion","proveedor","ubicacion","prob","prio","desc","perd","barr","incTxt"];
let uid=Date.now();const nid=()=>(uid++).toString(36);
const today=()=>{const d=new Date();return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`};
const dmy=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||"");return m?`${m[3]}-${m[2]}-${m[1]}`:""};
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;

const BLANK=()=>({titulo:"",empresa:"ULOG",sucursal:"",fecha:today(),operacion:"",proveedor:"",ubicacion:"",
 fac:[0,1,2].map(()=>({id:nid(),t:"",c:false})),causas:{},cat:{},
 prob:"",prio:"",desc:"",m:{mat:"",maq:"",mo:"",met:"",med:"",amb:""},perd:"",barr:"",
 comp:[{a:"",r:"",f:""}],fotos:[],inc:"no",incTxt:"",step:0});
let st=BLANK();
try{const raw=localStorage.getItem(KEY);if(raw){const o=JSON.parse(raw),b=BLANK();st={...b,...o,m:{...b.m,...(o.m||{})}}}}catch(e){}
let saveErr=false;
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));saveErr=false;return true}catch(e){saveErr=true;return false}}

const crit=()=>st.fac.filter(f=>f.c);
const causesOf=f=>st.causas[f.id]||(st.causas[f.id]=["","",""]);
const lines=s=>String(s||"").split("\n").map(x=>x.trim()).filter(Boolean);
const compsFilled=()=>st.comp.filter(c=>c.a.trim()||c.r.trim()||c.f);

/* ---------- text fitting with jsPDF's metrics ---------- */
let MD=null;
const meas=()=>MD||(MD=new window.jspdf.jsPDF({unit:"mm",format:[W,H],orientation:"landscape"}));
const fcache=new Map();
function fit(t){
 const k=[t.s,t.w,t.h,t.size,t.bold,t.it,t.lh,t.min].join("|");if(fcache.has(k))return fcache.get(k);
 const d=meas(),lh=t.lh||1.18,min=t.min||Math.max(5,t.size*.55);let size=t.size,ls;
 for(;;){
  d.setFont("helvetica",t.bold?"bold":t.it?"italic":"normal");d.setFontSize(size);
  ls=String(t.s).split("\n").flatMap(p=>p.trim()?d.splitTextToSize(p,t.w):[""]);
  if(((ls.length-1)*lh+1)*size*PT<=t.h+.01||size<=min)break;
  size=Math.max(min,size-.5);
 }
 const per=size*PT*lh,maxL=Math.max(1,Math.floor((t.h-size*PT)/per+.001)+1);
 if(ls.length>maxL){ls=ls.slice(0,maxL);let l=ls[maxL-1];while(l.length>1&&d.getTextWidth(l+"…")>t.w)l=l.slice(0,-1);ls[maxL-1]=l.replace(/\s+$/,"")+"…"}
 const r={ls,size};if(fcache.size>3000)fcache.clear();fcache.set(k,r);return r;
}
function lay(t){
 const f=fit(t),sz=f.size*PT,lh=t.lh||1.18,hh=((f.ls.length-1)*lh+1)*sz;
 const top=t.va==="middle"?t.y+(t.h-hh)/2:t.va==="bottom"?t.y+t.h-hh:t.y;
 const ax=t.align==="center"?t.x+t.w/2:t.align==="right"?t.x+t.w:t.x;
 return f.ls.map((l,i)=>({l,x:ax,y:top+sz*.8+i*sz*lh,size:f.size}));
}

/* ---------- scene: shapes in mm ---------- */
function scene(pv){
 const it=[];
 return{it,pv,
  R(x,y,w,h,fill,r=0,stroke=null,sw=.3){it.push({t:"r",x,y,w,h,fill,r,stroke,sw})},
  L(x1,y1,x2,y2,color,w=.3){it.push({t:"l",x1,y1,x2,y2,color,w})},
  P(pts,fill){it.push({t:"p",pts,fill})},
  I(x,y,w,h,src,iw,ih){it.push({t:"i",x,y,w,h,src,iw,ih})},
  T(x,y,w,h,s,size,o={}){
   let txt=String(s??"").trim(),ph=false;
   if(!txt){if(!pv||!o.ph)return;txt=o.ph;ph=true}
   it.push({t:"t",x,y,w,h,s:txt,size,bold:!!o.bold&&!ph,it:ph,color:ph?(o.dark?C.phDark:C.ph):(o.color||C.ink),align:o.align||"left",va:o.va||"top",lh:o.lh,min:o.min});
  }};
}
const n2=v=>Math.round(v*100)/100;
function toSvg(sc){
 let o=`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="Helvetica, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#fff"/>`;
 for(const e of sc.it){
  if(e.t==="r")o+=`<rect x="${n2(e.x)}" y="${n2(e.y)}" width="${n2(e.w)}" height="${n2(e.h)}" rx="${e.r}" fill="${e.fill||"none"}"${e.stroke?` stroke="${e.stroke}" stroke-width="${e.sw}"`:""}/>`;
  else if(e.t==="l")o+=`<line x1="${n2(e.x1)}" y1="${n2(e.y1)}" x2="${n2(e.x2)}" y2="${n2(e.y2)}" stroke="${e.color}" stroke-width="${e.w}"/>`;
  else if(e.t==="p")o+=`<polygon points="${e.pts.map(n2).join(" ")}" fill="${e.fill}"/>`;
  else if(e.t==="i")o+=`<image href="${e.src}" x="${n2(e.x)}" y="${n2(e.y)}" width="${n2(e.w)}" height="${n2(e.h)}" preserveAspectRatio="xMidYMid meet"/>`;
  else if(e.t==="t"){const anc=e.align==="center"?"middle":e.align==="right"?"end":"start";
   for(const r of lay(e))o+=`<text x="${n2(r.x)}" y="${n2(r.y)}" font-size="${n2(r.size*PT)}" fill="${e.color}" text-anchor="${anc}"${e.bold?' font-weight="700"':""}${e.it?' font-style="italic"':""}>${esc(r.l)}</text>`}
 }
 return o+"</svg>";
}
function toPdf(d,sc){
 for(const e of sc.it){
  if(e.t==="r"){if(e.fill)d.setFillColor(e.fill);if(e.stroke){d.setDrawColor(e.stroke);d.setLineWidth(e.sw)}const s=e.fill&&e.stroke?"FD":e.fill?"F":"S";e.r?d.roundedRect(e.x,e.y,e.w,e.h,e.r,e.r,s):d.rect(e.x,e.y,e.w,e.h,s)}
  else if(e.t==="l"){d.setDrawColor(e.color);d.setLineWidth(e.w);d.line(e.x1,e.y1,e.x2,e.y2)}
  else if(e.t==="p"){d.setFillColor(e.fill);d.triangle(...e.pts,"F")}
  else if(e.t==="i"){const s=Math.min(e.w/e.iw,e.h/e.ih),w=e.iw*s,h=e.ih*s;d.addImage(e.src,"JPEG",e.x+(e.w-w)/2,e.y+(e.h-h)/2,w,h,undefined,"FAST")}
  else if(e.t==="t"){d.setFont("helvetica",e.bold?"bold":e.it?"italic":"normal");d.setTextColor(e.color);for(const r of lay(e)){d.setFontSize(r.size);d.text(r.l,r.x,r.y,{align:e.align})}}
 }
}

/* ---------- the slides ---------- */
const comp=()=>st.empresa.trim()||"ULOG";
function chrome(s,title,n,cont){
 s.T(12,6.5,170,16,title,20,{bold:true,color:C.navy,va:"middle",min:13});
 s.R(12,23.5,16,1.3,C.blue,.6);
 if(cont)s.T(31,21.6,60,4.5,"Continuación",7,{bold:true,color:C.blue});
 s.R(W-12-30,9,30,9,C.blueBg,4.5);s.T(W-12-30,9,30,9,comp(),9,{bold:true,color:C.blueD,align:"center",va:"middle",min:6});
 s.R(12,132.4,W-24,.25,C.line);
 s.T(12,134,190,5,`${comp()} · Reunión de mejoras · Análisis de causa`.toUpperCase(),6.3,{color:C.mut});
 s.T(W-32,134,20,5,String(n),6.3,{color:C.mut,align:"right"});
}
function badge(s,x,y,w,h,txt,fill,size){s.R(x,y,w,h,fill,Math.min(2.5,h/4));s.T(x,y,w,h,txt,size,{bold:true,color:"#fff",align:"center",va:"middle"})}

function sCover(pv){
 const s=scene(pv);
 s.R(160,0,W-160,H,C.blue);
 for(let x=164;x<W;x+=7)s.R(x,0,3.2,H,C.rib);
 s.R(160,0,2,H,C.navy);
 s.T(168,96,W-168-12,16,comp(),28,{bold:true,color:"#fff",align:"right",va:"bottom",min:14});
 s.T(168,113,W-168-12,6,"Reporte de mejora",9,{color:"#fff",align:"right"});
 s.T(14,20,136,6,"REUNIÓN DE MEJORAS · ANÁLISIS DE CAUSA",8,{bold:true,color:C.blue});
 s.T(14,30,138,54,st.titulo,30,{bold:true,color:C.navy,va:"middle",min:15,ph:"[Título del reporte]",lh:1.12});
 s.R(14,88,22,1.6,C.blue,.8);
 s.T(14,94,136,6,comp().toUpperCase(),9.5,{bold:true});
 s.T(14,100.5,136,6,st.sucursal.toUpperCase(),9.5,{bold:true,color:C.mut,ph:"[SUCURSAL]"});
 s.T(14,110,136,8,(st.fecha||"").slice(0,4),13,{bold:true,color:C.blue,ph:"[Año]"});
 s.T(14,119,136,6,st.fecha?"Reunión del "+dmy(st.fecha):"",8.5,{color:C.mut,ph:"[Fecha de la reunión]"});
 return s;
}
function sService(pv,n){
 const s=scene(pv);chrome(s,"Información del servicio",n);
 const cw=(W-24-16)/3;
 [["O","Operación",st.operacion],["P","Proveedor",st.proveedor],["U","Ubicación",st.ubicacion]].forEach(([l,lab,v],i)=>{
  const x=12+i*(cw+8),y=40;s.R(x,y,cw,62,C.navy,3);badge(s,x+7,y+8,12,12,l,C.blue,13);
  s.T(x+7,y+26,cw-14,9,lab,15,{bold:true,color:"#fff"});
  s.T(x+7,y+37,cw-14,21,v,11.5,{color:C.soft,ph:`[${lab}]`,dark:true});
 });
 return s;
}
const chunk=(a,k)=>{const o=[];for(let i=0;i<a.length;i+=k)o.push(a.slice(i,i+k));return o.length?o:[[]]};
const factList=pv=>pv?st.fac:st.fac.filter(f=>f.t.trim());
function sFactors(pv,n,part,from,cont){
 const s=scene(pv);chrome(s,"Factores que impactaron el desempeño logístico",n,cont);
 s.R(W-12-62,27,3.5,3.5,C.red,.8);s.T(W-12-57,26.6,57,4.5,"Factor crítico (problemas A, B y C)",6.8,{color:C.mut});
 const show=part.length?part:[{t:"",c:false}];
 const k=Math.max(Math.ceil(show.length/2),3),cw=(W-24-8)/2,top=33,avail=96;
 const rh=Math.min(16,(avail-(k-1)*3)/k);
 show.forEach((f,i)=>{
  const col=i<k?0:1,row=col?i-k:i,x=12+col*(cw+8),y=top+row*(rh+3);
  s.R(x,y,cw,rh,C.card,2.5);badge(s,x+3.5,y+(rh-8)/2,8,8,String(from+i+1),f.c?C.red:C.blue,10);
  s.T(x+15,y+1,cw-19,rh-2,f.t,9.5,{bold:true,color:C.navy,va:"middle",ph:"[Factor]",min:6});
 });
 return s;
}
function critShown(pv){const c=pv?crit():crit().filter(f=>f.t.trim());return c.length||!pv?c:[{id:"_",t:"",c:true}]}
function sCritical(pv,n){
 const cs=critShown(pv),s=scene(pv);
 chrome(s,cs.length===1?"Factor más crítico que impactó el desempeño logístico":`${cs.length===2?"2":"3"} factores más críticos que impactaron el desempeño logístico`,n);
 s.T(12,31,80,5,"PROBLEMAS",7.5,{bold:true,color:C.blue});
 const cw=(W-24-16)/3,tot=cs.length*cw+(cs.length-1)*8,x0=(W-tot)/2;
 cs.forEach((f,i)=>{const x=x0+i*(cw+8),y=39;s.R(x,y,cw,74,C.navy,3);badge(s,x+7,y+7,13,13,LET[i],C.blue,16);
  s.T(x+7,y+26,cw-14,44,f.t,13,{bold:true,color:"#fff",ph:"[Factor crítico]",dark:true,min:8})});
 return s;
}
const causeList=(f,pv)=>{const all=f.id==="_"?["","",""]:causesOf(f);return pv?all:all.filter(c=>c.trim())};
function sCauses(pv,n,f,i,part,from,cont){
 const s=scene(pv);chrome(s,"Causas de los problemas seleccionados",n,cont);
 s.T(12,30,70,5,"PROBLEMA",7.5,{bold:true,color:C.blue});s.T(104,30,70,5,"CAUSAS",7.5,{bold:true,color:C.blue});
 s.R(12,36,78,88,C.navy,3);badge(s,19,43,13,13,LET[i],C.blue,16);
 s.T(19,62,64,58,f.t,14,{bold:true,color:"#fff",ph:"[Problema]",dark:true,min:8});
 s.P([94,73,100,80,94,87],"#B8C4CE");
 const show=part.length?part:[""],k=Math.max(show.length,3),gap=k>4?3:5,rh=Math.min(22,(88-(k-1)*gap)/k),cw=W-12-104,bh=Math.min(10,rh-2.5);
 show.forEach((c,j)=>{const y=36+j*(rh+gap);s.R(104,y,cw,rh,C.card,2.5);badge(s,109,y+(rh-bh)/2,14,bh,LET[i]+(from+j+1),C.blue,10);
  s.T(128,y+1,cw-30,rh-2,c,11,{bold:true,color:C.navy,va:"middle",ph:"[Causa]",min:7})});
 return s;
}
function ishItems(k,pv){
 const cs=crit().map((f,i)=>({f,i})).filter(o=>st.cat[o.f.id]===k&&(pv||o.f.t.trim())).map(o=>({t:o.f.t,hl:true,ph:`[Problema ${LET[o.i]}]`}));
 return [...cs,...lines(st.m[k]).map(t=>({t}))];
}
function sIshikawa(pv,n){
 const s=scene(pv);chrome(s,"Diagrama de Ishikawa",n);
 s.T(104,8,W-12-30-4-104,5,"Análisis de la causa y efecto 6M",7.5,{color:C.mut,align:"right"});
 s.T(104,13,W-12-30-4-104,5,[st.operacion,st.proveedor].map(x=>x.trim()).filter(Boolean).join(" · "),7,{bold:true,color:C.blue,align:"right",min:5});
 const x0=12,xs=170,cw=(xs-x0)/3,spY=75.5,iw=cw*.66;
 s.L(x0,spY,172,spY,C.navy,.6);
 M6.forEach(([k,lab],i)=>{
  const col=i%3,topRow=i<3,cx=x0+col*cw;
  const hy=topRow?27:117;s.R(cx,hy,cw-8,8,C.blue,2);s.T(cx+1,hy,cw-10,8,lab,7.3,{bold:true,color:"#fff",align:"center",va:"middle",min:5.5});
  s.L(cx+cw*.72,topRow?35.5:116.5,cx+cw-2,spY,C.bone,.35);
  const full=ishItems(k,pv),items=full.length>MAXI?[...full.slice(0,MAXI-1),{t:`+${full.length-MAXI+1} causas más (ver detalle)`,more:true}]:full,ay=topRow?37.5:79.5,ah=33,kk=Math.max(items.length,1),ih=Math.min(9.5,(ah-(kk-1)*2)/kk);
  const show=items.length?items:(pv?[{t:"",ph:"[Causa]"}]:[]);
  show.forEach((o,j)=>{const y=topRow?ay+j*(ih+2):ay+ah-(show.length-j)*(ih+2)+2;
   s.R(cx,y,iw,ih,o.hl?C.greenBg:o.more?C.blueBg:"#fff",1.5,o.hl?C.green:o.more?null:C.line,o.hl?.6:.3);
   s.T(cx+1.2,y+.6,iw-2.4,ih-1.2,o.t,6.6,{bold:!!o.hl||o.more,color:o.more?C.blueD:C.ink,align:"center",va:"middle",ph:o.ph,min:4.5})});
 });
 s.T(172,47,36,4.5,"PROBLEMA",6.5,{bold:true,color:C.blue,align:"center"});
 s.R(172,52,36,46,C.navy,2.5);
 s.T(174,54,32,13,st.prob.trim()||st.titulo,8.5,{bold:true,color:"#fff",align:"center",va:"middle",ph:"[Problema]",dark:true,min:5.5});
 s.T(174,68,32,28,st.desc,6.5,{color:C.soft,align:"center",ph:"[Descripción]",dark:true,min:4.5});
 s.R(172,101,36,7,C.greenBg,1.5,C.green,.5);s.T(172,101,36,7,"Causa priorizada",7,{bold:true,color:C.greenD,align:"center",va:"middle"});
 s.R(172,110,36,15,"#fff",1.5,C.line,.3);s.T(173.5,110.5,33,14,st.prio,6.6,{align:"center",va:"middle",ph:"[Causa]",min:4.5});
 const list=(arr,sub)=>{let k=0,a=0;return arr.map(l=>{if(sub&&/^[-•]/.test(l)){return `    ${String.fromCharCode(97+a++)}. ${l.replace(/^[-•]\s*/,"")}`}a=0;return `${++k}. ${l}`}).join("\n")};
 const panel=(y,h,title,txt,ph)=>{s.R(212,y,W-12-212,h,C.card,2.5);s.T(214.5,y+2.5,W-12-217,5,title,7.5,{bold:true,color:C.blue});s.T(214.5,y+9,W-12-217,h-11,txt,6.3,{ph,min:4.3})};
 panel(27,48,"Pérdidas potenciales",list(lines(st.perd)),"[Pérdidas potenciales]");
 panel(78,47,"Barreras inmediatas",list(lines(st.barr),true),"[Barreras inmediatas]");
 return s;
}
// all causes of every 6M category, when some category has more than fit in the diagram
function sIshDetail(pv,n){
 const s=scene(pv);chrome(s,"Diagrama de Ishikawa: causas por categoría",n);
 const cw=(W-24-12)/3,ch=(98-6)/2;
 M6.forEach(([k,lab],i)=>{const x=12+(i%3)*(cw+6),y=30+Math.floor(i/3)*(ch+6),its=ishItems(k,pv);
  s.R(x,y,cw,ch,C.card,2.5);s.R(x,y,cw,8,C.blue,2);s.T(x+2,y,cw-4,8,lab,7.5,{bold:true,color:"#fff",align:"center",va:"middle",min:5.5});
  const crits=crit();
  const txt=its.map(o=>o.hl?`Problema ${LET[crits.findIndex(f=>f.t===o.t)]}: ${o.t}`:o.t).filter(x=>x.trim()).map(x=>"• "+x).join("\n");
  s.T(x+3,y+10.5,cw-6,ch-13,txt||"Sin causas en esta categoría.",7.5,{color:txt?C.ink:C.mut,min:4.5,lh:1.22})});
 s.T(12,128.5,W-24,4,"Los problemas críticos (A, B, C) son los destacados en verde en el diagrama.",6.3,{color:C.mut});
 return s;
}
function sCommit(pv,n){
 const s=scene(pv);chrome(s,"Compromisos para la mejora del servicio",n);
 s.T(156,29,46,5,"Responsable",7.5,{bold:true,color:C.blue});s.T(206,29,36,5,"Fecha implementación",7.5,{bold:true,color:C.blue});
 const cs=pv?st.comp:compsFilled(),show=cs.length?cs:[{a:"",r:"",f:""}],k=Math.max(show.length,4),rh=Math.min(18,(94-(k-1)*4)/k);
 show.forEach((c,i)=>{const y=35+i*(rh+4);s.R(12,y,W-24,rh,C.card,2.5);badge(s,17,y+(rh-Math.min(11,rh-3))/2,11,Math.min(11,rh-3),String(i+1),C.blue,12);
  s.T(33,y+1,118,rh-2,c.a,10.5,{bold:true,color:C.navy,va:"middle",ph:"[Compromiso]",min:6.5});
  s.T(156,y+1,46,rh-2,c.r,8.5,{va:"middle",ph:"[Responsable]",min:6});
  s.T(206,y+1,36,rh-2,dmy(c.f),8.5,{bold:true,va:"middle",ph:"[Fecha]"});});
 return s;
}
function sPhotos(pv,n){
 const s=scene(pv);chrome(s,"Registros fotográficos",n);
 const ps=st.fotos,N=ps.length;
 if(!N){s.R(12,30,W-24,98,C.card,3);s.T(12,30,W-24,98,"Sin registros fotográficos",12,{color:C.mut,align:"center",va:"middle"});return s}
 const cols=N<=3?N:N===4?2:3,rows=Math.ceil(N/cols),gw=(W-24-(cols-1)*5)/cols,gh=(98-(rows-1)*5)/rows,cap=ps.some(p=>p.cap&&p.cap.trim())?6:0;
 ps.forEach((p,i)=>{const x=12+(i%cols)*(gw+5),y=30+Math.floor(i/cols)*(gh+5);s.R(x,y,gw,gh-cap,C.card,2);s.I(x+1,y+1,gw-2,gh-cap-2,p.d,p.w,p.h);
  if(cap)s.T(x,y+gh-cap+1,gw,cap-1,p.cap,7,{color:C.mut,align:"center",min:5})});
 return s;
}
function sIncidents(pv,n){
 const s=scene(pv);chrome(s,"Incidentes",n);
 const txt=st.inc==="si"?st.incTxt:"Sin incidentes de seguridad y ambientales.";
 s.R(12,44,W-24,54,C.navy,3);s.R(24,59,24,24,C.blue,5);
 // shield: a rounded top and a pointed bottom, with a check (no incidents) or an exclamation mark
 s.R(29.5,63,13,9,"#fff",1.6);s.P([29.5,70,42.5,70,36,79],"#fff");
 if(st.inc==="si")s.T(29.5,62.5,13,13,"!",22,{bold:true,color:C.red,align:"center",va:"middle"});
 else{s.L(32.6,69.2,35.2,72,C.blue,1.3);s.L(35.2,72,39.6,66.4,C.blue,1.3)}
 s.T(56,50,W-12-56-8,42,txt,st.inc==="si"?12:15,{bold:true,color:"#fff",va:"middle",ph:"[Detalle del incidente]",dark:true,min:7});
 return s;
}
// slide list: [step, name, builder]
function slideList(pv){
 const out=[],add=(step,name,fn)=>out.push({step,name,fn});
 add(0,"Portada",n=>sCover(pv,n));add(0,"Información del servicio",n=>sService(pv,n));
 chunk(factList(pv),PERF).forEach((part,c)=>add(1,"Factores"+(c?" (continuación)":""),n=>sFactors(pv,n,part,c*PERF,c>0)));
 add(1,"Factores críticos",n=>sCritical(pv,n));
 critShown(pv).forEach((f,i)=>chunk(causeList(f,pv),PERC).forEach((part,c)=>add(2,`Causas del problema ${LET[i]}`+(c?" (continuación)":""),n=>sCauses(pv,n,f,i,part,c*PERC,c>0))));
 add(3,"Diagrama de Ishikawa",n=>sIshikawa(pv,n));
 if(M6.some(([k])=>ishItems(k,pv).length>MAXI))add(3,"Causas por categoría",n=>sIshDetail(pv,n));add(4,"Compromisos",n=>sCommit(pv,n));
 add(5,"Registros fotográficos",n=>sPhotos(pv,n));add(5,"Incidentes",n=>sIncidents(pv,n));
 return out;
}

/* ---------- live preview ---------- */
let pvT=0;
function preview(now){
 clearTimeout(pvT);
 const run=()=>{
  if(!window.jspdf){pvT=setTimeout(run,200);return}
  const all=slideList(true),last=st.step===6;
  const html=all.map((sl,i)=>({sl,n:i+1})).filter(o=>last||o.sl.step===st.step)
   .map(({sl,n})=>`<figure tabindex="0" role="button" aria-label="Ver en grande la lámina ${n}: ${esc(sl.name)}">${toSvg(sl.fn(n))}<figcaption>Lámina ${n} de ${all.length} · ${esc(sl.name)}</figcaption></figure>`).join("");
  $("slides").innerHTML=html;
  $("pvL").textContent=last?`Las ${all.length} láminas del reporte, tal como salen en el PDF.`:"Las láminas de este paso. Lo que falta aparece entre corchetes. Toca una lámina para verla en grande.";
  if($("zoom").open)zoomShow(zi);
 };
 if(now)run();else pvT=setTimeout(run,140);
}

/* ---------- one slide in big ---------- */
let zi=0;
const figs=()=>[...$("slides").querySelectorAll("figure")];
function zoomShow(i){const f=figs();if(!f.length){$("zoom").close();return}zi=Math.max(0,Math.min(i,f.length-1));
 $("zS").innerHTML=f[zi].querySelector("svg").outerHTML;$("zC").textContent=f[zi].querySelector("figcaption").textContent;
 $("zP").disabled=zi===0;$("zN").disabled=zi===f.length-1}
function zoomOpen(fig){zoomShow(figs().indexOf(fig));try{$("zoom").showModal()}catch(e){}}
$("slides").addEventListener("click",e=>{const f=e.target.closest("figure");if(f)zoomOpen(f)});
$("slides").addEventListener("keydown",e=>{const f=e.target.closest("figure");if(f&&(e.key==="Enter"||e.key===" ")){e.preventDefault();zoomOpen(f)}});
$("zP").addEventListener("click",()=>zoomShow(zi-1));$("zN").addEventListener("click",()=>zoomShow(zi+1));$("zX").addEventListener("click",()=>$("zoom").close());
$("zS").addEventListener("click",e=>{if(e.target===$("zS"))$("zoom").close()});
$("zoom").addEventListener("keydown",e=>{if(e.key==="ArrowLeft")zoomShow(zi-1);else if(e.key==="ArrowRight")zoomShow(zi+1)});
{let x0=null;$("zS").addEventListener("touchstart",e=>{x0=e.touches[0].clientX},{passive:true});$("zS").addEventListener("touchend",e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>50)zoomShow(zi+(dx<0?1:-1))})}

/* ---------- form lists ---------- */
function renderFac(){
 let L=0;
 $("facs").innerHTML=st.fac.map((f,i)=>{const lt=f.c?LET[L++]:"";
  return `<div class="fr"><span class="num${f.c?" crit":""}">${i+1}</span><input type="text" data-fac="${i}" value="${esc(f.t)}" placeholder="Ej: Falta de procedimiento de contingencia" aria-label="Factor ${i+1}" autocomplete="off"><button class="tg${f.c?" on":""}" type="button" data-crit="${i}" aria-pressed="${f.c}">${f.c?"Crítico "+lt:"Crítico"}</button><button class="x" type="button" data-delfac="${i}" aria-label="Quitar factor ${i+1}">×</button></div>`}).join("");
 $("addFac").disabled=st.fac.length>=MAXF;
}
function renderCausas(){
 const cs=crit();
 $("causas").innerHTML=cs.length?cs.map((f,i)=>{const a=causesOf(f);
  return `<div class="grp"><h3><span class="num">${LET[i]}</span><span>${esc(f.t||"(problema sin texto)")}</span></h3><div class="rows">${a.map((c,j)=>`<div class="cr"><b>${LET[i]}${j+1}</b><input type="text" data-cau="${f.id}" data-j="${j}" value="${esc(c)}" placeholder="Causa ${LET[i]}${j+1}" aria-label="Causa ${LET[i]}${j+1}" autocomplete="off"><button class="x" type="button" data-delcau="${f.id}" data-j="${j}" aria-label="Quitar causa ${LET[i]}${j+1}">×</button></div>`).join("")}</div>
  <button class="add" type="button" data-addcau="${f.id}"${a.length>=MAXCA?" disabled":""}>+ Agregar causa</button></div>`}).join(""):`<p class="hint">Primero marca al menos un factor como crítico en el paso 2.</p>`;
}
function renderIsh(){
 const cs=crit();
 $("cats").innerHTML=cs.length?cs.map((f,i)=>`<label class="f"><span>${LET[i]} · ${esc(f.t||"(sin texto)")}</span><select data-cat="${f.id}"><option value="">Elige la categoría…</option>${M6.map(([k,l])=>`<option value="${k}"${st.cat[f.id]===k?" selected":""}>${esc(l)}</option>`).join("")}</select></label>`).join(""):`<p class="hint">No hay problemas críticos marcados.</p>`;
 $("ms").innerHTML=M6.map(([k,l])=>`<label class="f"><span>${esc(l)}</span><textarea data-m="${k}" placeholder="Una causa por línea">${esc(st.m[k])}</textarea></label>`).join("");
}
function renderComp(){
 $("comps").innerHTML=st.comp.map((c,i)=>`<div class="cm"><div class="in"><span class="h"><span class="num">${i+1}</span>Compromiso ${i+1}</span><input type="text" data-comp="${i}" data-k="a" value="${esc(c.a)}" placeholder="Qué se va a hacer" aria-label="Compromiso ${i+1}" autocomplete="off"><div class="g2"><input type="text" data-comp="${i}" data-k="r" value="${esc(c.r)}" placeholder="Responsable" aria-label="Responsable del compromiso ${i+1}" autocomplete="off"><input type="date" data-comp="${i}" data-k="f" value="${esc(c.f)}" aria-label="Fecha de implementación del compromiso ${i+1}"></div></div><button class="x" type="button" data-delcomp="${i}" aria-label="Quitar compromiso ${i+1}">×</button></div>`).join("");
 $("addComp").disabled=st.comp.length>=MAXK;
}
function renderFotos(){
 $("fotos").innerHTML=st.fotos.map((p,i)=>`<figure><img src="${p.d}" alt="Foto ${i+1}"><button class="del" type="button" data-delfoto="${i}" aria-label="Quitar foto ${i+1}">×</button><figcaption><input type="text" data-cap="${i}" value="${esc(p.cap||"")}" placeholder="Pie de foto (opcional)" aria-label="Pie de la foto ${i+1}"></figcaption></figure>`).join("");
 $("fCount").textContent=st.fotos.length?`${st.fotos.length} de ${MAXP} fotos`:"";
}
function syncInc(){document.querySelectorAll('input[name=inc]').forEach(r=>r.checked=r.value===st.inc);$("incBox").hidden=st.inc!=="si"}
function fill(){SIMPLE.forEach(k=>{$(k).value=st[k]||""});renderFac();renderCausas();renderIsh();renderComp();renderFotos();syncInc()}

/* ---------- steps ---------- */
const steps=[...document.querySelectorAll(".step")];
$("dots").innerHTML=NAMES.map((n,i)=>`<li><button type="button" data-go="${i}" aria-label="Paso ${i+1}: ${n}">${i+1}</button>${n}</li>`).join("");
function valid(i){
 if(i===0){const m=[["titulo","título"],["operacion","operación"],["proveedor","proveedor"],["ubicacion","ubicación"]].filter(([k])=>!st[k].trim()).map(x=>x[1]);if(!st.fecha)m.push("fecha de la reunión");return m.length?"Falta: "+m.join(", ")+".":""}
 if(i===1){if(!st.fac.some(f=>f.t.trim()))return "Escribe al menos un factor.";if(!crit().length)return "Marca al menos un factor como crítico (hasta 3).";const e=crit().findIndex(f=>!f.t.trim());return e>=0?`El problema ${LET[e]} está marcado como crítico pero no tiene texto.`:""}
 if(i===2){const e=crit().findIndex(f=>!causesOf(f).some(c=>c.trim()));return e>=0?`Falta al menos una causa del problema ${LET[e]}.`:""}
 if(i===3){const e=crit().findIndex(f=>!st.cat[f.id]);if(e>=0)return `Elige en qué categoría va el problema ${LET[e]}.`;
  const over=M6.filter(([k])=>ishItems(k,false).length>MAXM).map(x=>x[1].split(" (")[0]);
  return over.length?`Caben ${MAXM} causas por categoría (contando los problemas críticos); sobran en: ${over.join(", ")}.`:""}
 if(i===4){const c=compsFilled();if(!c.some(x=>x.a.trim()))return "Escribe al menos un compromiso.";
  for(let j=0;j<st.comp.length;j++){const x=st.comp[j];if(!(x.a.trim()||x.r.trim()||x.f))continue;const m=[];if(!x.a.trim())m.push("qué se va a hacer");if(!x.r.trim())m.push("responsable");if(!x.f)m.push("fecha");if(m.length)return `Al compromiso ${j+1} le falta: ${m.join(", ")}.`}return ""}
 if(i===5)return st.inc==="si"&&!st.incTxt.trim()?"Describe el incidente.":"";
 return "";
}
const reached=()=>{let r=0;while(r<6&&!valid(r))r++;return r};
function go(i,dir){
 st.step=i;save();
 steps.forEach((s,j)=>{s.classList.toggle("on",j===i);if(j===i)s.style.setProperty("--from",(dir<0?-40:40)+"px")});
 const r=reached();
 document.querySelectorAll("#dots li").forEach((li,j)=>{li.classList.toggle("on",j===i);li.classList.toggle("done",j!==i&&j<6&&j<r);li.querySelector("button").setAttribute("aria-current",j===i?"step":"false")});
 $("prev").disabled=i===0;$("nav").classList.toggle("last",i===6);
 $("next").textContent=i===5?"Revisar y enviar →":"Siguiente →";
 steps.forEach((_,j)=>{const e=$("e"+j);if(e)e.textContent=""});
 if(i===2)renderCausas();if(i===3)renderIsh();if(i===6)summary();
 preview(true);
 window.scrollTo({top:0,behavior:calm?"auto":"smooth"});
}
function tryNext(){
 const i=st.step,m=valid(i);if(i>=6)return;
 if(m){$("e"+i).textContent=m;const c=steps[i];c.classList.remove("shake");void c.offsetWidth;c.classList.add("shake");return}
 go(i+1,1);
}
$("next").addEventListener("click",tryNext);
$("prev").addEventListener("click",()=>{if(st.step>0)go(st.step-1,-1)});
$("dots").addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(!b)return;const j=+b.dataset.go;if(j<=reached()||j<st.step)go(j,j<st.step?-1:1)});

/* ---------- input ---------- */
const clearErr=()=>{const e=$("e"+st.step);if(e)e.textContent=""};
document.addEventListener("input",e=>{
 const t=e.target,d=t.dataset;
 if(SIMPLE.includes(t.id))st[t.id]=t.value;
 else if(d.fac!=null)st.fac[+d.fac].t=t.value;
 else if(d.cau!=null)causesOf({id:d.cau})[+d.j]=t.value;
 else if(d.m!=null)st.m[d.m]=t.value;
 else if(d.comp!=null)st.comp[+d.comp][d.k]=t.value;
 else if(d.cap!=null)st.fotos[+d.cap].cap=t.value;
 else return;
 save();clearErr();preview();
});
document.addEventListener("change",e=>{
 const t=e.target;
 if(t.dataset.cat!=null){st.cat[t.dataset.cat]=t.value;save();clearErr();preview()}
 else if(t.name==="inc"){st.inc=t.value;syncInc();save();clearErr();preview()}
 else if(t.type==="date"&&t.dataset.comp!=null){st.comp[+t.dataset.comp].f=t.value;save();preview()}
 else if(t.type==="file"&&t.files&&t.files.length)addPhotos([...t.files],t);
});
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(d.crit!=null){const f=st.fac[+d.crit];
  if(!f.c&&crit().length>=3){$("e1").textContent="Ya hay 3 factores críticos. Desmarca uno para elegir otro.";return}
  f.c=!f.c;clearErr();renderFac();}
 else if(d.delfac!=null){st.fac.splice(+d.delfac,1);if(!st.fac.length)st.fac.push({id:nid(),t:"",c:false});renderFac()}
 else if(b.id==="addFac"){if(st.fac.length<MAXF){st.fac.push({id:nid(),t:"",c:false});renderFac();const ins=$("facs").querySelectorAll("input");ins[ins.length-1].focus()}}
 else if(d.addcau!=null){const a=causesOf({id:d.addcau});if(a.length<MAXCA){a.push("");renderCausas()}}
 else if(d.delcau!=null){const a=causesOf({id:d.delcau});a.splice(+d.j,1);if(!a.length)a.push("");renderCausas()}
 else if(b.id==="addComp"){if(st.comp.length<MAXK){st.comp.push({a:"",r:"",f:""});renderComp()}}
 else if(d.delcomp!=null){st.comp.splice(+d.delcomp,1);if(!st.comp.length)st.comp.push({a:"",r:"",f:""});renderComp()}
 else if(d.delfoto!=null){st.fotos.splice(+d.delfoto,1);renderFotos()}
 else return;
 save();preview();
});

/* ---------- photos ---------- */
function shrink(file){
 return new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const M=1400,s=Math.min(1,M/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*s),h=Math.round(img.naturalHeight*s);
   const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
   URL.revokeObjectURL(url);res({d:c.toDataURL("image/jpeg",.7),w,h,cap:""})};
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("img"))};img.src=url});
}
async function addPhotos(files,input){
 const err=$("e5");err.textContent="";
 for(const f of files){if(st.fotos.length>=MAXP){err.textContent=`Máximo ${MAXP} fotos.`;break}
  try{st.fotos.push(await shrink(f))}catch(e){err.textContent="No se pudo leer una de las fotos."}}
 input.value="";
 if(!save())err.textContent="Las fotos quedaron en pantalla, pero el equipo no tiene espacio para guardarlas si se cierra la página.";
 renderFotos();preview(true);
}

/* ---------- summary, PDF and sharing ---------- */
function summary(){
 const cs=crit().filter(f=>f.t.trim());
 const rows=[["Reporte",st.titulo],["Empresa",[comp(),st.sucursal.trim()].filter(Boolean).join(" · ")],["Reunión",dmy(st.fecha)],["Servicio",[st.operacion,st.proveedor,st.ubicacion].map(x=>x.trim()).filter(Boolean).join(" · ")],
  ["Problemas",cs.map((f,i)=>`${LET[i]}. ${f.t}`).join(" / ")],["Compromisos",String(compsFilled().length)],["Fotos",String(st.fotos.length)],["Incidentes",st.inc==="si"?"Sí":"Sin incidentes"]];
 $("sumDl").innerHTML=rows.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b||"-")}</dd>`).join("");
 $("msg").textContent="";
}
const safe=s=>String(s||"").trim().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^\w-]+/g,"_").replace(/_+/g,"_").replace(/^_|_$/g,"").slice(0,40);
const fileName=()=>`Reporte_mejora_${safe(st.titulo)||"reporte"}_${st.fecha||today()}.pdf`;
function buildPdf(){
 const {jsPDF}=window.jspdf,d=new jsPDF({unit:"mm",format:[W,H],orientation:"landscape",compress:true});
 d.setProperties({title:`Reporte de mejora – ${st.titulo}`,subject:"Análisis de causa",creator:"Herramientas de terreno"});
 const all=slideList(false);
 all.forEach((sl,i)=>{if(i)d.addPage([W,H],"landscape");toPdf(d,sl.fn(i+1))});
 return d;
}
const msg=t=>{$("msg").textContent=t};
function makePdf(){
 const r=reached();if(r<6){msg(`Antes de generar el PDF completa el paso ${r+1}: ${valid(r)}`);return null}
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 try{return{blob:buildPdf().output("blob"),name:fileName()}}catch(e){msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const subject=()=>`Reporte de mejora – ${st.titulo} – ${dmy(st.fecha)}`;
function bodyText(){
 const cs=crit().filter(f=>f.t.trim());
 const L=[`*Reporte de mejora: ${st.titulo.trim()}*`,`${[comp(),st.sucursal.trim()].filter(Boolean).join(" · ")} · Reunión del ${dmy(st.fecha)}`,
  `Operación: ${st.operacion.trim()} · Proveedor: ${st.proveedor.trim()} · Ubicación: ${st.ubicacion.trim()}`,``,`*Problemas críticos*`];
 cs.forEach((f,i)=>{L.push(`${LET[i]}. ${f.t.trim()}`);causesOf(f).filter(c=>c.trim()).forEach((c,j)=>L.push(`   ${LET[i]}${j+1}: ${c.trim()}`))});
 if(st.prio.trim())L.push(``,`*Causa priorizada:* ${st.prio.trim()}`);
 L.push(``,`*Compromisos*`,...compsFilled().map((c,i)=>`${i+1}. ${c.a.trim()} – ${c.r.trim()} – ${dmy(c.f)}`));
 L.push(``,`*Incidentes:* ${st.inc==="si"?st.incTxt.trim():"Sin incidentes de seguridad y ambientales."}`,``,`Se adjunta el PDF del reporte.`);
 return L.join("\n");
}
// WhatsApp drops the file when text goes with it, so the PDF is shared alone and the summary is copied to paste in the chat.
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
let busy=false; // a second tap while the share menu is opening makes it fail ("share already in progress")
async function sendVia(app){
 if(busy)return;
 const r=makePdf();if(!r)return;
 busy=true;try{await shareOrSend(app,r)}finally{busy=false}
}
async function shareOrSend(app,r){
 const file=new File([r.blob],r.name,{type:"application/pdf"}),wa=app!=="mail";
 const data=app==="mail"?{files:[file],title:subject(),text:bodyText()}:{files:[file]};
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  const copied=wa&&copyText(bodyText());
  try{await navigator.share(data);msg(copied?"Listo. El resumen quedó copiado: pégalo en el chat de WhatsApp junto al PDF.":"Listo. Si no lo enviaste, vuelve a tocar el botón.");return}
  catch(e){if(e&&e.name==="AbortError"){msg("");return}
   if(e&&e.name==="NotAllowedError"){msg("El teléfono no dejó abrir el menú para compartir. Toca el botón otra vez.");return}}
 }
 download(r.blob,r.name);
 if(app==="mail"){msg(`Se descargó ${r.name}. Adjúntalo en el correo que se abrió.`);location.href=`mailto:?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(bodyText()+`\n\n(Adjuntar el archivo ${r.name})`)}`}
 else{msg(`Se descargó ${r.name}. Adjúntalo en el chat de WhatsApp que se abrió (clip › Documento).`);const u=`https://wa.me/?text=${encodeURIComponent(bodyText())}`;if(!window.open(u,"_blank"))location.href=u}
}
$("wa").addEventListener("click",()=>sendVia("wa"));
$("mail").addEventListener("click",()=>sendVia("mail"));
$("pdf").addEventListener("click",()=>{const r=makePdf();if(r){download(r.blob,r.name);msg("PDF descargado: "+r.name)}});
$("reset").addEventListener("click",()=>{try{$("dlg").showModal()}catch(e){}});
// the header button offers the same clean start from any step
document.getElementById("clrTop").addEventListener("click",()=>document.getElementById("reset").click());
$("dNo").addEventListener("click",()=>$("dlg").close());
$("dYes").addEventListener("click",()=>{const e=st.empresa,s=st.sucursal;try{localStorage.removeItem(KEY)}catch(_){}st=BLANK();st.empresa=e;st.sucursal=s;fill();$("dlg").close();go(0,-1)});

fill();
go(Math.max(0,Math.min(+st.step||0,reached())),1);
}
