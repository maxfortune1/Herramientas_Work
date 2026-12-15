/* Reporte de OS ULOG: KPI and charts by cliente, transportista and sucursal from the "reporte_de_os_ulog" .xlsx.
   The file is read in worker.js (in pieces, it is ~100.000 OS) and kept in IndexedDB on this device.
   FDR mov = seconds between GPS signals while the truck moves: 1–120 s is good, more than 120 s or 0 (no signal) is bad. */
"use strict";
{
const $=id=>document.getElementById(id);
const STORE="reporte-os-v1", DBN="reporte-os", DBS="d";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const fN=n=>Math.round(n).toLocaleString("es-CL");
const f1=n=>n==null||!isFinite(n)?"—":n.toLocaleString("es-CL",{minimumFractionDigits:1,maximumFractionDigits:1});
const pc=n=>n==null||!isFinite(n)?"—":f1(n)+" %";
const hm=min=>{if(min==null||!isFinite(min))return "—";const m=Math.round(min);return `${Math.floor(m/60)}:${p2(m%60)} h`};
const r1=x=>x==null||!isFinite(x)?null:Math.round(x*10)/10;
// Excel serial (local wall time) <-> yyyy-mm-dd
const sDay=s=>{const d=new Date(Math.round((Math.floor(s)-25569)*864e5));return {y:d.getUTCFullYear(),m:d.getUTCMonth()+1,d:d.getUTCDate()}};
const iso=s=>{const t=sDay(s);return `${t.y}-${p2(t.m)}-${p2(t.d)}`};
const dmy=s=>{const t=sDay(s);return `${p2(t.d)}-${p2(t.m)}-${t.y}`};
const fromIso=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||"");return m?Date.UTC(+m[1],+m[2]-1,+m[3])/864e5+25569:null};
const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];

/* ---------- storage (IndexedDB: the report is too big for localStorage) ---------- */
function idb(){return new Promise((ok,ko)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>r.result.createObjectStore(DBS);r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)})}
async function idbPut(v){const db=await idb();return new Promise((ok,ko)=>{const t=db.transaction(DBS,"readwrite");t.objectStore(DBS).put(v,"actual");t.oncomplete=()=>{db.close();ok()};t.onerror=t.onabort=()=>{db.close();ko(t.error)}})}
async function idbGet(){const db=await idb();return new Promise((ok,ko)=>{const t=db.transaction(DBS,"readonly"),r=t.objectStore(DBS).get("actual");r.onsuccess=()=>{db.close();ok(r.result)};r.onerror=()=>{db.close();ko(r.error)}})}
let F={d:"",h:"",s:"",c:"",t:"",q:"30",rk:"fOk"};
try{Object.assign(F,JSON.parse(localStorage.getItem(STORE)||"{}"))}catch(e){}
const saveF=()=>{try{localStorage.setItem(STORE,JSON.stringify(F))}catch(e){}};

/* ---------- data ---------- */
let D=null, META=null, MIN=0, MAX=0, EST={};
function setData(d,meta){
 D=d; META=meta;
 const fc=D.cols.fc; MIN=Infinity; MAX=-Infinity;
 for(let i=0;i<D.n;i++){const v=fc[i];if(v===v){if(v<MIN)MIN=v;if(v>MAX)MAX=v}}
 EST={}; D.dict.est.forEach((e,i)=>{const k=e.toLowerCase();EST[i]=k.startsWith("terminad")?"ter":k.startsWith("cancelad")?"can":"cur"});
 const opt=(sel,list,all,cur)=>{const o=list.map((v,i)=>[v,i]).sort((a,b)=>a[0].localeCompare(b[0],"es"));sel.innerHTML=`<option value="">${all}</option>`+o.map(([v])=>`<option${v===cur?" selected":""}>${esc(v)}</option>`).join("")};
 opt($("fS"),D.dict.suc,"Todas",F.s); opt($("fC"),D.dict.cli,"Todos",F.c); opt($("fT"),D.dict.tra,"Todos",F.t);
 if(!D.dict.suc.includes(F.s))F.s=""; if(!D.dict.cli.includes(F.c))F.c=""; if(!D.dict.tra.includes(F.t))F.t="";
 $("db").classList.add("on");
 $("dbSt").textContent=`${meta.file} · ${fN(D.n)} OS del ${dmy(MIN)} al ${dmy(MAX)} · cargado ${meta.at}`;
 $("bLoadT").textContent="Cambiar archivo";
 $("cFil").hidden=false; $("out").hidden=false;
 if(F.q&&F.q!=="custom")quick(F.q); else {if(!F.d)quick("30");else{$("fD").value=F.d;$("fH").value=F.h;markQ()}}
 $("rk").value=F.rk;
 update();
}

/* ---------- loading ---------- */
function load(file){
 $("eLoad").textContent=""; $("mLoad").textContent="Leyendo el Excel…"; $("prog").hidden=false; $("progI").style.width="2%";
 $("file").disabled=true;
 let w;
 try{w=new Worker("/reporte-os/worker.js")}catch(e){fail("Este navegador no puede leer el archivo en segundo plano.");return}
 const est=file.size/1048576*8.3;
 w.onmessage=async e=>{const m=e.data;
  if(m.type==="progress"){$("progI").style.width=Math.min(97,Math.max(2,m.mb/est*100)).toFixed(1)+"%";$("mLoad").textContent=`Leyendo el Excel… ${fN(m.rows)} OS (${m.mb} MB)`}
  else if(m.type==="error"){w.terminate();fail(m.msg==="old"?"Este navegador es muy antiguo para leer el Excel. Actualízalo o usa Chrome.":m.msg.startsWith("cols:")?`No encontré las columnas ${m.msg.slice(5)}. Sube el reporte de OS tal como sale del sistema.`:"No pude leer ese archivo. Debe ser el reporte de OS en .xlsx.")}
  else if(m.type==="done"){w.terminate();
   if(!m.data.n){fail("El archivo no tiene OS.");return}
   const d=new Date(),meta={file:file.name,at:`${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`};
   $("progI").style.width="100%"; F.q="30"; saveF();
   setData(m.data,meta);
   let saved=true;try{await idbPut({meta,data:m.data})}catch(err){saved=false}
   $("prog").hidden=true; $("file").disabled=false;
   $("mLoad").textContent=`Listo: ${fN(m.data.n)} OS.`+(saved?" Quedó guardado en este equipo.":" No se pudo guardar en este equipo: al cerrar la página hay que subirlo de nuevo.");
  }};
 w.onerror=()=>{w.terminate();fail("No pude leer ese archivo.")};
 w.postMessage(file);
}
function fail(t){$("eLoad").textContent=t;$("mLoad").textContent="";$("prog").hidden=true;$("file").disabled=false}
$("file").addEventListener("change",e=>{const f=e.target.files[0];if(f)load(f);e.target.value=""});
{const z=$("db");z.addEventListener("dragover",e=>{e.preventDefault();z.classList.add("over")});z.addEventListener("dragleave",()=>z.classList.remove("over"));
 z.addEventListener("drop",e=>{e.preventDefault();z.classList.remove("over");const f=e.dataTransfer.files[0];if(f)load(f)})}

/* ---------- filters ---------- */
function markQ(){document.querySelectorAll("#quick button").forEach(b=>b.classList.toggle("on",b.dataset.q===F.q))}
function quick(q){
 const t=sDay(MAX); let a,b=Math.floor(MAX);
 if(q==="30")a=b-29;
 else if(q==="90")a=b-89;
 else if(q==="mes")a=Date.UTC(t.y,t.m-1,1)/864e5+25569;
 else if(q==="ant"){a=Date.UTC(t.y,t.m-2,1)/864e5+25569;b=Date.UTC(t.y,t.m-1,1)/864e5+25569-1}
 else if(q==="ano")a=Date.UTC(t.y,0,1)/864e5+25569;
 else {a=Math.floor(MIN)}
 F.q=q; F.d=iso(a); F.h=iso(b); $("fD").value=F.d; $("fH").value=F.h; markQ();
}
$("quick").addEventListener("click",e=>{const b=e.target.closest("[data-q]");if(!b||!D)return;quick(b.dataset.q);saveF();update()});
for(const [id,k] of [["fD","d"],["fH","h"]])$(id).addEventListener("change",e=>{F[k]=e.target.value;F.q="custom";markQ();saveF();update()});
for(const [id,k] of [["fS","s"],["fC","c"],["fT","t"]])$(id).addEventListener("change",e=>{F[k]=e.target.value;saveF();update()});
$("rk").addEventListener("change",e=>{F.rk=e.target.value;saveF();paintRank()});

/* ---------- aggregation ---------- */
const acc=()=>({os:0,ter:0,can:0,cur:0,vr:0,vm:0,fN:0,fOk:0,fHi:0,fZero:0,fm:[],vS:0,vN:0,du:[],est:{}});
function add(a,i,e,C){
 a.os++; a[e]++;
 const ek=C.est[i]; if(ek>=0)a.est[ek]=(a.est[ek]||0)+1;
 const f=C.fdrm[i]; // only FDR mov counts (FDR while the truck moves)
 if(f===f){a.fN++; if(f===0)a.fZero++; else if(f<=120)a.fOk++; else a.fHi++; if(f>0)a.fm.push(f)}
 if(e==="ter"){
  const vr=C.vr[i],vm=C.vm[i]; if(vm===vm&&vm>0){a.vm+=vm;a.vr+=vr===vr?vr:0}
  const v=C.vel[i]; if(v>0&&v<=150){a.vS+=v;a.vN++}
  const du=C.dur[i]; if(du>0)a.du.push(du);
 }
}
const med=arr=>{if(!arr.length)return null;const s=Float64Array.from(arr).sort(),k=s.length>>1;return s.length%2?s[k]:(s[k-1]+s[k])/2};
function fin(a,name){
 return {name,os:a.os,ter:a.ter,can:a.can,cur:a.cur,
  canP:a.os?a.can/a.os*100:null, cum:a.vm?a.vr/a.vm*100:null, vr:a.vr, vm:a.vm,
  fN:a.fN, fOk:a.fOk, fHi:a.fHi, fZero:a.fZero,
  fOkP:a.fN?a.fOk/a.fN*100:null, fHiP:a.fN?a.fHi/a.fN*100:null, fZeroP:a.fN?a.fZero/a.fN*100:null,
  fmMed:med(a.fm), vel:a.vN?a.vS/a.vN:null, dur:med(a.du), est:a.est};
}
let R=null;
function compute(){
 const C=D.cols, d0=fromIso(F.d)??-Infinity, d1=(fromIso(F.h)??Infinity)+1;
 const si=F.s?D.dict.suc.indexOf(F.s):-1, ci=F.c?D.dict.cli.indexOf(F.c):-1, ti=F.t?D.dict.tra.indexOf(F.t):-1;
 const byMonth=(d1-d0)>62||!isFinite(d1-d0);
 const T=acc(), cli=new Map(), tra=new Map(), suc=new Map(), tm=new Map();
 for(let i=0;i<D.n;i++){
  const fc=C.fc[i]; if(!(fc>=d0&&fc<d1))continue;
  if(si>=0&&C.suc[i]!==si)continue; if(ci>=0&&C.cli[i]!==ci)continue; if(ti>=0&&C.tra[i]!==ti)continue;
  const e=EST[C.est[i]]||"cur";
  add(T,i,e,C);
  let g=cli.get(C.cli[i]);if(!g)cli.set(C.cli[i],g=acc());add(g,i,e,C);
  g=tra.get(C.tra[i]);if(!g)tra.set(C.tra[i],g=acc());add(g,i,e,C);
  g=suc.get(C.suc[i]);if(!g)suc.set(C.suc[i],g=acc());add(g,i,e,C);
  const t=sDay(fc), key=byMonth?t.y*100+t.m:Math.floor(fc);
  g=tm.get(key);if(!g)tm.set(key,g=acc());add(g,i,e,C);
 }
 const nm=(dict,i)=>i>=0?dict[i]:"(sin dato)";
 return {T:fin(T,"Total"),byMonth,
  cli:[...cli].map(([i,a])=>fin(a,nm(D.dict.cli,i))),
  tra:[...tra].map(([i,a])=>fin(a,nm(D.dict.tra,i))),
  suc:[...suc].map(([i,a])=>fin(a,nm(D.dict.suc,i))),
  tm:[...tm].sort((a,b)=>a[0]-b[0]).map(([k,a])=>fin(a,byMonth?`${MES[k%100-1]} ${String(Math.floor(k/100)).slice(2)}`:(()=>{const t=sDay(k);return `${p2(t.d)}-${p2(t.m)}`})()))};
}

/* ---------- colours (same scale as the Excel status cells) ---------- */
const cFdr=v=>v==null?"":v>=90?"ok":v>=70?"ven":"bad";
const cCum=v=>v==null?"":v>=100?"ok":v>=80?"ven":"bad";
const cCan=v=>v==null?"":v<=5?"ok":v<=10?"ven":"bad";

/* ---------- render ---------- */
function update(){
 if(!D)return;
 R=compute(); const T=R.T;
 const per=`${F.d?dmy(fromIso(F.d)):"—"} al ${F.h?dmy(fromIso(F.h)):"—"}`;
 const flt=[F.s&&`Sucursal ${F.s}`,F.c&&`Cliente ${F.c}`,F.t&&`Transportista ${F.t}`].filter(Boolean).join(" · ");
 $("dTitle").textContent=`OS creadas del ${per}${flt?" · "+flt:""}`;
 $("sub").textContent=`${fN(D.n)} OS en el archivo · período ${per}`;
 const tile=(lbl,val,cls,sub,vc)=>`<div class="tile ${cls||""}"><small title="${esc(lbl)}">${esc(lbl)}</small><b class="${vc||""}">${val}</b><span>${sub||"&nbsp;"}</span></div>`;
 $("tiles").innerHTML=!T.os?"":[
  tile("OS del período",fN(T.os),"b",`${fN(R.cli.length)} clientes · ${fN(R.tra.length)} transp.`),
  tile("Terminadas",fN(T.ter),"g",pc(T.os?T.ter/T.os*100:null)),
  tile("Canceladas",fN(T.can),"r",pc(T.canP),cCan(T.canP)),
  tile("En curso",fN(T.cur),"k",Object.entries(T.est).filter(([k])=>EST[k]==="cur").map(([k,n])=>`${D.dict.est[k]} ${fN(n)}`).join(" · ")||"Asignado / En ruta"),
  tile("Cumplimiento vueltas",pc(T.cum),"",`${fN(T.vr)} de ${fN(T.vm)} vueltas`,cCum(T.cum)),
  tile("Velocidad promedio",T.vel==null?"—":f1(T.vel),"b","km/h · OS terminadas"),
  tile("FDR mov bien (1–120 s)",pc(T.fOkP),"",`${fN(T.fOk)} de ${fN(T.fN)} OS con FDR mov`,cFdr(T.fOkP)),
  tile("FDR mov > 120 s",pc(T.fHiP),"y",`${fN(T.fHi)} OS`),
  tile("FDR mov 0 (sin señal)",pc(T.fZeroP),"r",`${fN(T.fZero)} OS`),
  tile("Sin FDR mov",fN(T.os-T.fN),"k","OS que no iniciaron viaje"),
  tile("FDR mov mediano",T.fmMed==null?"—":fN(T.fmMed)+" s","k","segundos entre señales"),
  tile("Duración mediana",hm(T.dur),"b","del viaje · terminadas")].join("");
 if(!T.os){
  for(const id of ["chTime","chEst","chFdr","chCli","chCli2","chTra","chTra2","chRk"])$(id).innerHTML='<div class="empty">Sin OS en el período.</div>';
  $("tiles").innerHTML='<div class="empty" style="grid-column:1/-1">No hay OS con estos filtros. Amplía el período o quita un filtro.</div>';
  table("C",[]);table("T",[]);paintRank();return;
 }
 $("hTime").textContent=R.byMonth?"OS por mes":"OS por día";
 chartTime(); chartEst(); chartFdr();
 const top=a=>[...a].sort((x,y)=>y.os-x.os).slice(0,10);
 $("chCli").innerHTML=hbarFdr(top(R.cli)); $("chCli2").innerHTML=hbarPct(top(R.cli));
 $("chTra").innerHTML=hbarFdr(top(R.tra)); $("chTra2").innerHTML=hbarPct(top(R.tra));
 table("C",R.cli); table("T",R.tra); paintRank();
}

function chartTime(){
 // drawn at the real width of the box so the labels keep their size on the phone
 const L=R.tm, W=Math.max(320,Math.round($("chTime").clientWidth||640)), H=W<500?210:230, pl=40, pr=40, pt=12, pb=34, iw=W-pl-pr, ih=H-pt-pb;
 const mx=Math.max(1,...L.map(x=>x.os)), step=Math.pow(10,Math.floor(Math.log10(mx))), top=Math.ceil(mx/step)*step||1;
 const bw=iw/L.length, w=Math.max(2,bw*.7), every=Math.ceil(L.length/Math.max(4,Math.floor(iw/48)));
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="OS por período, terminadas, canceladas y en curso, con el porcentaje de FDR mov bien">`;
 for(let k=0;k<=4;k++){const y=pt+ih-ih*k/4;s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".12"/><text x="${pl-6}" y="${y+4}" text-anchor="end">${fN(top*k/4)}</text><text x="${W-pr+6}" y="${y+4}">${k*25}%</text>`}
 const pts=[];
 L.forEach((x,i)=>{const cx=pl+bw*i+bw/2;let y=pt+ih;
  for(const [k,c] of [["ter","var(--cTer)"],["can","var(--cCan)"],["cur","var(--cCur)"]]){const h=ih*x[k]/top;if(h>0){y-=h;s+=`<rect x="${(cx-w/2).toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${c}"><title>${esc(x.name)}: ${fN(x[k])} ${k==="ter"?"terminadas":k==="can"?"canceladas":"en curso"}</title></rect>`}}
  if(x.fOkP!=null)pts.push([cx,pt+ih-ih*x.fOkP/100,x]);
  if(i%every===0)s+=`<text x="${cx}" y="${H-pb+16}" text-anchor="middle">${esc(x.name)}</text>`;
 });
 if(pts.length>1)s+=`<polyline fill="none" stroke="var(--cOk)" stroke-width="2.2" points="${pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")}"/>`;
 pts.forEach(p=>{s+=`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${L.length>40?1.6:3}" fill="var(--cOk)"><title>${esc(p[2].name)}: FDR mov bien ${pc(p[2].fOkP)}</title></circle>`});
 s+="</svg>";
 $("chTime").innerHTML=s+`<div class="leg" style="margin-top:6px"><span><i style="background:var(--cTer)"></i>Terminadas</span><span><i style="background:var(--cCan)"></i>Canceladas</span><span><i style="background:var(--cCur)"></i>En curso</span><span><i style="background:var(--cOk)"></i>% FDR mov bien (eje derecho)</span></div>`;
}
function donut(parts,center,sub){
 const tot=parts.reduce((s,p)=>s+p[1],0)||1;let a=0;
 const g=parts.filter(p=>p[1]>0).map(p=>{const b=a+p[1]/tot*360;const r=`${p[2]} ${a.toFixed(2)}deg ${b.toFixed(2)}deg`;a=b;return r}).join(",")||"var(--cNo) 0deg 360deg";
 return `<div class="donut"><div class="ring" style="background:conic-gradient(${g})"><span>${center}<small>${sub}</small></span></div><div class="leg col">${parts.map(p=>`<span><i style="background:${p[2]}"></i>${esc(p[0])}: <b>${fN(p[1])}</b> (${f1(p[1]/tot*100)} %)</span>`).join("")}</div></div>`;
}
function chartEst(){
 const T=R.T, col={ter:"var(--cTer)",can:"var(--cCan)"}, curC=["#A5A5A5","#FFC000","#7F7F7F","#5B9BD5"];let ci=0;
 const parts=Object.entries(T.est).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[D.dict.est[k],n,col[EST[k]]||curC[ci++%curC.length]]);
 $("chEst").innerHTML=donut(parts,fN(T.os),"OS");
}
function chartFdr(){
 const T=R.T;
 $("chFdr").innerHTML=donut([["Bien (1–120 s)",T.fOk,"var(--cOk)"],["Más de 120 s",T.fHi,"var(--cHi)"],["0 (sin señal)",T.fZero,"var(--cZero)"]],pc(T.fOkP),"FDR mov bien")
  +`<p class="hint" style="margin:10px 0 0">${fN(T.os-T.fN)} OS sin FDR mov (no iniciaron viaje) no se cuentan. FDR mov mediano: ${T.fmMed==null?"—":fN(T.fmMed)+" s"}.</p>`;
}
function hbarFdr(list){
 if(!list.length)return '<div class="empty">Sin datos.</div>';
 const mx=Math.max(...list.map(x=>x.os));
 return `<div class="hb">${list.map(x=>{const seg=[[x.fOk,"var(--cOk)","FDR mov bien"],[x.fHi,"var(--cHi)","FDR mov > 120 s"],[x.fZero,"var(--cZero)","FDR mov 0"],[x.os-x.fN,"var(--cNo)","sin FDR mov"]];
  return `<div class="r"><span class="n" title="${esc(x.name)}">${esc(x.name)}</span><span class="bk" style="width:${(x.os/mx*100).toFixed(1)}%">${seg.filter(s=>s[0]>0).map(s=>`<span style="width:${(s[0]/x.os*100).toFixed(2)}%;background:${s[1]}" title="${s[2]}: ${fN(s[0])}"></span>`).join("")}</span><span class="v">${fN(x.os)}</span></div>`}).join("")}</div>
  <div class="leg" style="margin-top:8px"><span><i style="background:var(--cOk)"></i>FDR mov bien</span><span><i style="background:var(--cHi)"></i>FDR mov &gt; 120 s</span><span><i style="background:var(--cZero)"></i>FDR mov 0</span><span><i style="background:var(--cNo)"></i>Sin FDR mov</span></div>`;
}
const SC={ok:"#00B050",ven:"#FFC000",bad:"#C00000","":"var(--cNo)"};
function hbarPct(list){
 if(!list.length)return '<div class="empty">Sin datos.</div>';
 const bar=(v,c,t)=>`<span class="bk" style="height:9px"><span style="width:${v==null?0:Math.min(100,v/1.5).toFixed(1)}%;background:${c}" title="${t}"></span></span>`;
 return `<div class="hb">${list.map(x=>`<div class="r"><span class="n" title="${esc(x.name)}">${esc(x.name)}</span><span style="display:grid;gap:3px">${bar(x.fOkP,SC[cFdr(x.fOkP)],"FDR mov bien "+pc(x.fOkP))}${bar(x.cum,"var(--cTer)","Cumplimiento "+pc(x.cum))}</span><span class="v" style="font-size:11.5px;line-height:1.25">${pc(x.fOkP)}<br><span style="color:var(--cTer)">${pc(x.cum)}</span></span></div>`).join("")}</div>
  <div class="leg" style="margin-top:8px"><span><i style="background:#00B050"></i>FDR mov bien (color según meta)</span><span><i style="background:var(--cTer)"></i>Cumplimiento de vueltas</span><span>Escala hasta 150 %</span></div>`;
}

/* ---------- tables ---------- */
const COLS=[
 ["name","",x=>esc(x.name),"l"],
 ["os","OS",x=>fN(x.os)],["ter","Term.",x=>fN(x.ter)],["can","Cancel.",x=>fN(x.can)],["canP","% cancel.",x=>pc(x.canP),x=>cCan(x.canP)],
 ["cur","En curso",x=>fN(x.cur)],["cum","Cumpl. vueltas",x=>pc(x.cum),x=>cCum(x.cum)],
 ["fOkP","FDR mov bien",x=>pc(x.fOkP),x=>cFdr(x.fOkP)],["fHiP","FDR mov >120 s",x=>pc(x.fHiP)],["fZeroP","FDR mov 0",x=>pc(x.fZeroP)],
 ["fmMed","FDR mov med. (s)",x=>x.fmMed==null?"—":fN(x.fmMed)],
 ["vel","Vel. (km/h)",x=>x.vel==null?"—":f1(x.vel)],["dur","Duración med.",x=>hm(x.dur)]];
const TS={C:{k:"os",d:-1,all:false,q:"",lab:"Cliente"},T:{k:"os",d:-1,all:false,q:"",lab:"Transportista"}};
const LIM=20;
const sortBy=(list,k,d)=>[...list].sort((a,b)=>{const x=a[k],y=b[k];if(k==="name")return d*String(x).localeCompare(String(y),"es");if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;return d*(x-y)||b.os-a.os});
function rowHtml(x,cls){return `<tr${cls?` class="${cls}"`:""}>${COLS.map(c=>{const k=c[3]==="l"?"l":(typeof c[3]==="function"?c[3](x):"");return `<td class="${k}"${c[0]==="name"?` title="${esc(x.name)}"`:""}>${c[2](x)}</td>`}).join("")}</tr>`}
function table(id,list){
 const s=TS[id], q=s.q.toLowerCase();
 const f=q?list.filter(x=>x.name.toLowerCase().includes(q)):list, sorted=sortBy(f,s.k,s.d), shown=s.all?sorted:sorted.slice(0,LIM);
 $("t"+id).innerHTML=`<thead><tr>${COLS.map(c=>`<th class="${c[0]==="name"?"l":""}" data-k="${c[0]}"${s.k===c[0]?` aria-sort="${s.d>0?"ascending":"descending"}"`:""}>${c[0]==="name"?s.lab:c[1]}</th>`).join("")}</tr></thead><tbody>${R&&R.T.os?rowHtml({...R.T,name:"Total período"},"tot"):""}${shown.map(x=>rowHtml(x)).join("")}</tbody>`;
 $("n"+id).textContent=list.length?`${fN(f.length)} de ${fN(list.length)}`+(shown.length<f.length?` · mostrando ${shown.length}`:""):"";
 $("m"+id).hidden=f.length<=LIM; $("m"+id).textContent=s.all?`Ver solo ${LIM}`:`Ver todos (${fN(f.length)})`;
}
for(const id of ["C","T"]){
 $("t"+id).addEventListener("click",e=>{const th=e.target.closest("th[data-k]");if(!th||!R)return;const s=TS[id],k=th.dataset.k;s.d=s.k===k?-s.d:(k==="name"||k==="canP"||k==="fHiP"||k==="fZeroP"||k==="fMed"||k==="fmMed"||k==="dur"?1:-1);s.k=k;table(id,id==="C"?R.cli:R.tra)});
 $("q"+id).addEventListener("input",e=>{TS[id].q=e.target.value.trim();if(R)table(id,id==="C"?R.cli:R.tra)});
 $("m"+id).addEventListener("click",()=>{TS[id].all=!TS[id].all;if(R)table(id,id==="C"?R.cli:R.tra)});
}

/* ---------- ranking de sucursales ---------- */
const RK={fOk:["fOkP",-1,"FDR mov bien por sucursal",x=>pc(x.fOkP),x=>x.fOkP,cFdr],cum:["cum",-1,"Cumplimiento de vueltas por sucursal",x=>pc(x.cum),x=>x.cum,cCum],os:["os",-1,"OS por sucursal",x=>fN(x.os),x=>x.os,()=>""],can:["canP",1,"Cancelación por sucursal (menor es mejor)",x=>pc(x.canP),x=>x.canP,cCan],fMed:["fmMed",1,"FDR mov mediano por sucursal (menor es mejor)",x=>x.fmMed==null?"—":fN(x.fmMed)+" s",x=>x.fmMed,v=>v==null?"":v<=60?"ok":v<=120?"ven":"bad"]};
function rankList(){const r=RK[F.rk]||RK.fOk;return sortBy(R?R.suc:[],r[0],r[1])}
function paintRank(){
 const r=RK[F.rk]||RK.fOk, list=rankList();
 $("hRk").textContent=r[2];
 if(!list.length){$("chRk").innerHTML='<div class="empty">Sin OS en el período.</div>';$("tR").innerHTML="";return}
 const vals=list.map(r[4]).filter(v=>v!=null), mx=Math.max(1,...vals);
 $("chRk").innerHTML=`<div class="hb">${list.map((x,i)=>{const v=r[4](x),c=r[5](v);return `<div class="r"><span class="n">${i+1}° ${esc(x.name.replace(/^ULOG - /,""))}</span><span class="bk"><span style="width:${v==null?0:(v/(F.rk==="fOk"||F.rk==="cum"?Math.max(100,mx):mx)*100).toFixed(1)}%;background:${c?SC[c]:"var(--cTer)"}"></span></span><span class="v">${r[3](x)}</span></div>`}).join("")}</div>`;
 $("tR").innerHTML=`<thead><tr><th>#</th>${COLS.map(c=>`<th class="${c[0]==="name"?"l":""}">${c[0]==="name"?"Sucursal":c[1]}</th>`).join("")}</tr></thead><tbody>${list.map((x,i)=>rowHtml(x).replace("<tr>",`<tr><td class="c"><span class="medal${i<3?" m"+(i+1):""}">${i+1}</span></td>`)).join("")}${rowHtml({...R.T,name:"Total período"},"tot").replace('<tr class="tot">','<tr class="tot"><td></td>')}</tbody>`;
}

/* ---------- copy + Excel ---------- */
function summary(){
 const T=R.T, top=(a,n)=>[...a].sort((x,y)=>y.os-x.os).slice(0,n);
 const L=[`*Reporte de OS ULOG*`,$("dTitle").textContent,``,
  `OS: ${fN(T.os)} · Terminadas ${fN(T.ter)} · Canceladas ${fN(T.can)} (${pc(T.canP)}) · En curso ${fN(T.cur)}`,
  `Cumplimiento de vueltas: ${pc(T.cum)} (${fN(T.vr)} de ${fN(T.vm)})`,
  `FDR mov bien (1-120 s): ${pc(T.fOkP)} · Mayor a 120 s: ${pc(T.fHiP)} · Sin señal (0): ${pc(T.fZeroP)}`,
  `FDR mov mediano ${T.fmMed==null?"—":fN(T.fmMed)+" s"} · Velocidad prom. ${T.vel==null?"—":f1(T.vel)+" km/h"} · Duración mediana ${hm(T.dur)}`,``,
  `*Top clientes*`,...top(R.cli,5).map((x,i)=>`${i+1}. ${x.name}: ${fN(x.os)} OS · FDR mov bien ${pc(x.fOkP)} · Vueltas ${pc(x.cum)}`),``,
  `*Top transportistas*`,...top(R.tra,5).map((x,i)=>`${i+1}. ${x.name}: ${fN(x.os)} OS · FDR mov bien ${pc(x.fOkP)} · Vueltas ${pc(x.cum)}`),``,
  `*Ranking sucursales (${(RK[F.rk]||RK.fOk)[2].replace(/ por sucursal.*$/,"")})*`,...rankList().map((x,i)=>`${i+1}° ${x.name.replace(/^ULOG - /,"")}: ${(RK[F.rk]||RK.fOk)[3](x)} · ${fN(x.os)} OS`)];
 return L.join("\n");
}
async function copyText(t){
 try{await navigator.clipboard.writeText(t);return true}catch(e){}
 const ta=document.createElement("textarea");ta.value=t;ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand("copy")}catch(e){}ta.remove();return ok;
}
$("bCopy").onclick=async()=>{if(!R)return;$("mX").textContent=await copyText(summary())?"Resumen copiado: pégalo en WhatsApp o en un correo.":"No se pudo copiar en este navegador."};

const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}})();
const pipe=async(u8,stream)=>new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
async function packEntry(text){
 const data=new TextEncoder().encode(text),crc=CRC(data);
 if("CompressionStream" in window){try{const c=await pipe(data,new CompressionStream("deflate-raw"));return{method:8,crc,cs:c.length,us:data.length,data:c}}catch(e){}}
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
 return new Blob([...parts,...cen,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
const xe=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"");
const colL=i=>{let s="";i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s};
// styles: 1 header, 2 title, 3 0.0, 4 #,##0, 5 total row #,##0, 6 total 0.0
function sheetXml(sh){
 const rows=sh.rows.map((r,ri)=>`<row r="${ri+1}">${r.map((v,ci)=>{if(v==null||v==="")return "";const ref=colL(ci)+(ri+1);
  let s=sh.head.includes(ri)?1:sh.title===ri?2:0;
  if(typeof v==="number"){if(!s)s=Number.isInteger(v)?4:3;if(sh.tot===ri)s=Number.isInteger(v)?5:6;return `<c r="${ref}" s="${s}"><v>${v}</v></c>`}
  if(sh.tot===ri&&!s)s=5;
  return `<c r="${ref}" t="inlineStr"${s?` s="${s}"`:""}><is><t xml:space="preserve">${xe(v)}</t></is></c>`}).join("")}</row>`).join("");
 const nc=Math.max(...sh.rows.map(r=>r.length)), hr=sh.head[0];
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${sh.filter?`<pane ySplit="${hr+1}" topLeftCell="A${hr+2}" activePane="bottomLeft" state="frozen"/>`:""}</sheetView></sheetViews><cols>${sh.widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${rows}</sheetData>${sh.filter?`<autoFilter ref="A${hr+1}:${colL(nc-1)}${sh.rows.length}"/>`:""}</worksheet>`;
}
async function buildXlsx(sheets){
 const W="http://schemas.openxmlformats.org/spreadsheetml/2006/main",Rl="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
 const files=[
  ["[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
  ["_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${Rl}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ["xl/workbook.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${W}" xmlns:r="${Rl}"><sheets>${sheets.map((s,i)=>`<sheet name="${xe(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets><definedNames>${sheets.map((s,i)=>s.filter?`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xe(s.name)}'!$A$${s.head[0]+1}:$${colL(Math.max(...s.rows.map(r=>r.length))-1)}$${s.rows.length}</definedName>`:"").join("")}</definedNames></workbook>`],
  ["xl/_rels/workbook.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${Rl}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length+1}" Type="${Rl}/styles" Target="styles.xml"/></Relationships>`],
  ["xl/styles.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${W}"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF44546A"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF44546A"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD6DCE4"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="3" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="3" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
  ...sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,sheetXml(s)])];
 const entries=[];for(const [n,t] of files)entries.push([n,await packEntry(t)]);
 return zipBlob(entries);
}
const H=["OS","Terminadas","Canceladas","% cancelación","En curso","Vueltas reales","Vueltas meta","% cumplimiento vueltas","OS con FDR mov","FDR mov bien (1-120 s)","FDR mov > 120 s","FDR mov 0","% FDR mov bien","% FDR mov > 120 s","% FDR mov 0","FDR mov mediano (s)","Velocidad prom. (km/h)","Duración mediana (min)"];
const vals=x=>[x.os,x.ter,x.can,r1(x.canP),x.cur,x.vr,x.vm,r1(x.cum),x.fN,x.fOk,x.fHi,x.fZero,r1(x.fOkP),r1(x.fHiP),r1(x.fZeroP),r1(x.fmMed),r1(x.vel),r1(x.dur)];
const W2=[12,12,12,13,11,13,13,15,14,17,15,12,14,15,12,16,16,17];
function groupSheet(name,lab,list,rank){
 const rows=[[`${name} · ${$("dTitle").textContent}`],[],[...(rank?["#"]:[]),lab,...H],...list.map((x,i)=>[...(rank?[i+1]:[]),x.name,...vals(x)]),[...(rank?[""]:[]),"Total período",...vals(R.T)]];
 return {name,rows,head:[2],title:0,tot:rows.length-1,filter:true,widths:[...(rank?[5]:[]),lab==="Cliente"||lab==="Transportista"?46:26,...W2]};
}
$("bXls").onclick=async()=>{
 if(!R||!R.T.os){$("mX").textContent="No hay OS en el período para descargar.";return}
 $("mX").textContent="Armando el Excel…";
 try{
  const T=R.T;
  const res={name:"Resumen",rows:[["Reporte de OS ULOG"],[],["Archivo",META.file],["Período",$("dTitle").textContent],["Exportado",new Date().toLocaleString("es-CL")],[],["Indicador","Valor"],
   ["OS del período",T.os],["Terminadas",T.ter],["Canceladas",T.can],["% cancelación",r1(T.canP)],["En curso (Asignado / En ruta)",T.cur],
   ["Cumplimiento de vueltas (%)",r1(T.cum)],["Vueltas reales",T.vr],["Vueltas meta",T.vm],
   ["OS con FDR mov",T.fN],["FDR mov bien 1-120 s (%)",r1(T.fOkP)],["FDR mov > 120 s (%)",r1(T.fHiP)],["FDR mov 0, sin señal (%)",r1(T.fZeroP)],["FDR mov mediano (s)",r1(T.fmMed)],
   ["Velocidad promedio (km/h)",r1(T.vel)],["Duración mediana (min)",r1(T.dur)],["Clientes con OS",R.cli.length],["Transportistas con OS",R.tra.length],[],
   ["FDR mov = segundos entre señales GPS con el camión en movimiento. Bien: 1 a 120 s. Mal: más de 120 s o 0. Cumplimiento = vueltas reales / meta de las OS terminadas."]],head:[6],title:0,widths:[34,60]};
  const tm={name:R.byMonth?"Por mes":"Por día",rows:[[`OS ${R.byMonth?"por mes":"por día"} · ${$("dTitle").textContent}`],[],[R.byMonth?"Mes":"Día",...H],...R.tm.map(x=>[x.name,...vals(x)])],head:[2],title:0,filter:true,widths:[12,...W2]};
  const blob=await buildXlsx([res,tm,groupSheet("Clientes","Cliente",sortBy(R.cli,"os",-1)),groupSheet("Transportistas","Transportista",sortBy(R.tra,"os",-1)),groupSheet("Ranking sucursales","Sucursal",rankList(),true)]);
  const name=`Reporte_OS_ULOG_${F.d||"inicio"}_a_${F.h||"fin"}.xlsx`;
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  $("mX").textContent="Excel descargado.";
 }catch(e){$("mX").textContent="No se pudo armar el Excel en este navegador."}
};

{let rw=0,tmr=0;addEventListener("resize",()=>{if(innerWidth===rw)return;rw=innerWidth;clearTimeout(tmr);tmr=setTimeout(()=>{if(R&&R.T.os)chartTime()},200)})}

/* ---------- start: last report saved on this device ---------- */
idbGet().then(v=>{if(v&&v.data&&v.data.n){setData(v.data,v.meta);$("mLoad").textContent=""}}).catch(()=>{});
}
