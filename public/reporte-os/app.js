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
let F={d:"",h:"",s:"",c:"",t:"",q:"30",rk:"fOk",tmM:"n",tmL:"fOkP",g:null};
try{Object.assign(F,JSON.parse(localStorage.getItem(STORE)||"{}"))}catch(e){}
{const g0=()=>({top:"10",ord:"os",mode:"n"});const g=F.g&&typeof F.g==="object"?F.g:{};F.g={C:{...g0(),...(g.C||{})},T:{...g0(),...(g.T||{})}}}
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
const SC={ok:"#00B050",ven:"#FFC000",bad:"#C00000","":"var(--cNo)"};
const CUM_C="#7030A0";

/* ---------- what each thing is (the «i» buttons) ---------- */
const INFO={
 carga:["Reporte de OS","Es el Excel «reporte_de_os_ulog» que se descarga del sistema. Se lee en este equipo (no se sube a ningún servidor) y queda guardado aquí para la próxima vez. Para actualizarlo, sube el archivo nuevo con «Cambiar archivo»."],
 filtros:["Filtros","El período cuenta las OS por su fecha de creación. Los botones de abajo eligen períodos comunes; «Último mes» son los últimos 30 días del archivo. Sucursal, cliente y transportista se pueden combinar. También puedes filtrar tocando un cliente, transportista o sucursal en los gráficos, y quitar el filtro con la ✕ de la etiqueta azul."],
 dash:["Dashboard de OS","Resume las OS del período con los filtros elegidos. Cada indicador tiene su «i». Los colores siguen las metas: verde cumple, amarillo está cerca, rojo está bajo. La barrita bajo cada porcentaje muestra el valor y la raya vertical marca la meta."],
 os:["OS del período","Órdenes de servicio creadas entre las fechas del filtro, con los filtros de sucursal, cliente y transportista. Abajo, cuántos clientes y transportistas distintos tienen OS."],
 ter:["Terminadas","OS en estado Terminada. El porcentaje es sobre todas las OS del período y la barrita lo muestra."],
 can:["Canceladas","OS en estado Cancelada. % cancelación = canceladas ÷ OS del período. Verde hasta 5 %, amarillo hasta 10 %, rojo sobre 10 %. La raya de la barrita marca la meta de 5 %."],
 cur:["En curso","OS que todavía no terminan ni se cancelan (por ejemplo Asignado o En ruta). Abajo, cuántas hay en cada estado."],
 cum:["Cumplimiento de vueltas","Vueltas reales ÷ vueltas meta, sumando solo las OS terminadas que tienen meta. 100 % o más es verde, desde 80 % amarillo, bajo 80 % rojo. Abajo, las vueltas hechas y las de la meta."],
 vel:["Velocidad promedio","Promedio de la velocidad de las OS terminadas, en km/h. No se cuentan los 0 ni los valores sobre 150 km/h (errores del GPS)."],
 fOk:["FDR mov bien (1–120 s)","FDR mov = segundos entre dos señales del GPS con el camión en movimiento. Está bien si es de 1 a 120 s. El % es sobre las OS que tienen FDR mov (las que iniciaron viaje). 90 % o más es verde, desde 70 % amarillo. La raya marca la meta de 90 %."],
 fHi:["FDR mov > 120 s","OS cuyo GPS manda señal cada más de 120 s con el camión en movimiento: el recorrido queda con huecos. % sobre las OS con FDR mov."],
 fZero:["FDR mov 0 (sin señal)","OS con FDR mov 0: el GPS no envió señales con el camión en movimiento. % sobre las OS con FDR mov."],
 sinF:["Sin FDR mov","OS sin dato de FDR mov, casi siempre porque no iniciaron viaje (canceladas o por partir). No entran en los % de FDR mov."],
 fMed:["FDR mov mediano","La mediana del FDR mov sin contar los 0: la mitad de las OS manda señal más seguido que esto. Menos segundos es mejor; hasta 120 s está bien."],
 dur:["Duración mediana","Mediana de la duración del viaje de las OS terminadas, en horas:minutos. La mediana no se deja llevar por los viajes muy largos o muy cortos."],
 time:["OS en el tiempo","Barras: OS creadas por día (o por mes si el período pasa de 2 meses), en terminadas, canceladas y en curso; bajo cada fecha va el total. Con «% estados» cada barra muestra la proporción, con el % de terminadas escrito. La línea es el indicador que elijas, en % (eje derecho), con su meta punteada. Pasa el mouse o toca una barra para ver todo el detalle de ese día."],
 est:["Estado de las OS","Cuántas OS hay en cada estado y su % sobre el total del período. Pasa el mouse o toca un color o una fila para destacarlo: el centro muestra su porcentaje."],
 fdr:["Calidad de señal GPS (FDR mov)","Reparto de las OS que tienen FDR mov: bien (1 a 120 s), más de 120 s y 0 (sin señal), con el % de cada uno. Al centro, el % bien. Las OS sin FDR mov no se cuentan."],
 grpC:["Por cliente","Los clientes con OS en el período. «Mostrar» elige cuántos ver; «Ordenar por» los ordena por cantidad o por un porcentaje (para los % solo entran los que tienen 10 OS o más, así uno con 2 OS no queda primero). Toca un cliente en los gráficos para filtrar todo el reporte por él."],
 grpT:["Por transportista","Los transportistas con OS en el período. «Mostrar» elige cuántos ver; «Ordenar por» los ordena por cantidad o por un porcentaje (para los % solo entran los que tienen 10 OS o más). Toca un transportista en los gráficos para filtrar todo el reporte por él."],
 bars:["Barras de OS","Cada barra son las OS de uno, divididas por calidad del FDR mov: bien, más de 120 s, 0 y sin FDR mov. Dentro de la barra va el % de sus OS en cada parte. A la derecha, el total de OS y el % de FDR mov bien (sobre las que tienen FDR mov), con el color de la meta. «Cantidad de OS» hace las barras proporcionales a las OS; «100 %» las deja del mismo largo para comparar proporciones."],
 pct:["FDR mov bien y cumplimiento","Dos barras por cada uno: arriba el FDR mov bien (color según la meta), abajo el cumplimiento de vueltas. La escala llega a 150 % y las rayas punteadas marcan las metas: 90 % para FDR mov y 100 % para vueltas. A la derecha van los dos valores."],
 tabla:["Tabla","Todos los del período con sus números. Toca un encabezado para ordenar (otra vez para invertir). Las celdas de color siguen las metas: ✔ verde cumple, ⚠ amarillo cerca, ✖ rojo bajo. La primera fila es el total del período."],
 rk:["Ranking de sucursales","Las sucursales ordenadas por el indicador que elijas, con medalla para las 3 primeras. La barra lleva el color de la meta y la raya punteada marca la meta. Toca una sucursal para filtrar todo el reporte por ella."]
};
const ib=(k,l)=>`<button class="inf" type="button" data-i="${k}" aria-label="Qué es: ${esc(l)}">i</button>`;
const tip=$("tip");let tipBtn=null;
function openTip(b){
 const d=INFO[b.dataset.i];if(!d)return;
 if(tipBtn===b){closeTip();return}
 if(tipBtn)tipBtn.setAttribute("aria-expanded","false");
 tipBtn=b;b.setAttribute("aria-expanded","true");
 $("tipH").textContent=d[0];$("tipP").textContent=d[1];
 tip.classList.remove("on");tip.style.left="0px";tip.style.top="0px";
 const r=b.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 let x=Math.min(Math.max(12,r.left-18),innerWidth-w-12),y=r.bottom+10;
 if(y+h>innerHeight-12)y=Math.max(12,r.top-h-10);
 tip.style.left=x+"px";tip.style.top=y+"px";
 requestAnimationFrame(()=>{if(tipBtn===b)tip.classList.add("on")});
}
function closeTip(){if(!tipBtn)return;tipBtn.setAttribute("aria-expanded","false");tipBtn=null;tip.classList.remove("on")}
$("tipX").addEventListener("click",()=>{const b=tipBtn;closeTip();if(b)b.focus()});

/* ---------- hover / tap detail on charts ---------- */
const tt=$("tt");let ttPin=false,ttEl=null,lastPT="mouse";
const CUR={C:[],T:[],R:[]};
const FL={s:"sucursal",c:"cliente",t:"transportista"};
function ttFor(el){
 const [k,i]=el.dataset.tt.split(":"),x=k==="tm"?R&&R.tm[+i]:CUR[k]&&CUR[k][+i];if(!x)return "";
 const L=(c,l,v)=>`<div class="l"><span>${c?`<i class="k" style="background:${c}"></i>`:""}${l}</span><b>${v}</b></div>`;
 const part=n=>`${fN(n)} <small>(${pc(x.os?n/x.os*100:null)})</small>`;
 let h=`<b>${esc(k==="R"?x.name.replace(/^ULOG - /,""):x.name)}</b>`+L("","OS",fN(x.os))+L("var(--cTer)","Terminadas",part(x.ter))+L("var(--cCan)","Canceladas",part(x.can))+L("var(--cCur)","En curso",part(x.cur))
  +L("var(--cOk)","FDR mov bien",`${pc(x.fOkP)} <small>${fN(x.fOk)}/${fN(x.fN)}</small>`)+L("var(--cHi)","FDR mov &gt; 120 s",pc(x.fHiP))+L("var(--cZero)","FDR mov 0",pc(x.fZeroP))
  +L(CUM_C,"Cumplimiento vueltas",`${pc(x.cum)}${x.vm?` <small>${fN(x.vr)}/${fN(x.vm)}</small>`:""}`);
 const f=el.dataset.f;
 if(f){const on=F[f]===el.dataset.v;
  h+=ttPin?`<button type="button" data-fk="${f}" data-fv="${esc(el.dataset.v)}">${on?"Quitar el filtro":"Filtrar por este "+FL[f]}</button>`:`<div class="h">${on?"Clic para quitar el filtro":"Clic para filtrar por este "+FL[f]}</div>`}
 return h;
}
function placeTT(cx,cy){
 const w=tt.offsetWidth,h=tt.offsetHeight;
 let x=cx+14,y=cy+14;
 if(x+w>innerWidth-8)x=Math.max(8,cx-w-14);
 if(y+h>innerHeight-8)y=Math.max(8,cy-h-14);
 tt.style.left=x+"px";tt.style.top=y+"px";
}
function showTT(el,cx,cy,pin){
 ttPin=pin;const h=ttFor(el);if(!h){hideTT();return}
 if(ttEl&&ttEl!==el)ttEl.classList.remove("on");
 ttEl=el;el.classList.add("on");
 tt.innerHTML=h;tt.classList.toggle("pin",pin);placeTT(cx,cy);tt.classList.add("on");
}
function hideTT(){tt.classList.remove("on","pin");ttPin=false;if(ttEl){ttEl.classList.remove("on");ttEl=null}}
addEventListener("scroll",()=>{hideTT();closeTip()},{passive:true});
document.addEventListener("pointerdown",e=>{lastPT=e.pointerType||"mouse"},true);
document.addEventListener("pointerover",e=>{
 if(e.pointerType==="touch")return;
 const d=e.target.closest(".donut");document.querySelectorAll(".donut.hl").forEach(x=>{if(x!==d)hl(x,null)});
 if(d){const s=e.target.closest("[data-seg]");hl(d,s?s.dataset.seg:null)}
 if(ttPin)return;
 const el=e.target.closest("[data-tt]");if(!el){if(ttEl)hideTT();return}
 if(el!==ttEl)showTT(el,e.clientX,e.clientY,false);
});
document.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"&&!ttPin&&ttEl)placeTT(e.clientX,e.clientY)},{passive:true});
document.addEventListener("click",e=>{
 const b=e.target.closest(".inf");if(b){openTip(b);return}
 if(tipBtn&&!tip.contains(e.target))closeTip();
 const fb=e.target.closest("[data-fk]");if(fb){setFilter(fb.dataset.fk,fb.dataset.fv);hideTT();return}
 if(tt.contains(e.target))return;
 const s=e.target.closest(".donut [data-seg]");
 if(s&&lastPT==="touch"){const d=s.closest(".donut");hl(d,s.classList.contains("on")?null:s.dataset.seg);return}
 const el=e.target.closest("[data-tt]");
 if(!el){if(ttPin)hideTT();return}
 if(lastPT==="touch"){if(ttPin&&ttEl===el)hideTT();else showTT(el,e.clientX,e.clientY,true);return}
 if(el.dataset.f){setFilter(el.dataset.f,el.dataset.v);hideTT()}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){hideTT();if(tipBtn){const b=tipBtn;closeTip();b.focus()}}});

/* ---------- filter from a chart ---------- */
function setFilter(k,v){
 const sel={s:"fS",c:"fC",t:"fT"}[k];if(!sel)return;
 F[k]=F[k]===v?"":v;$(sel).value=F[k];saveF();update();
 $("mX").textContent=F[k]?`Filtrado por ${FL[k]} ${v.replace(/^ULOG - /,"")}. Quítalo con la ✕ de la etiqueta azul.`:`Filtro de ${FL[k]} quitado.`;
}
function chips(){
 $("chips").innerHTML=[["s","Sucursal"],["c","Cliente"],["t","Transportista"]].filter(([k])=>F[k]).map(([k,l])=>`<button type="button" class="chip" data-clr="${k}" aria-label="Quitar filtro de ${l.toLowerCase()}">${l}: ${esc(F[k].replace(/^ULOG - /,""))}<i aria-hidden="true">✕</i></button>`).join("");
}
$("chips").addEventListener("click",e=>{const b=e.target.closest("[data-clr]");if(b)setFilter(b.dataset.clr,F[b.dataset.clr])});

/* ---------- numbers that count up to their new value ---------- */
const fmtV=(v,f)=>v==null||!isFinite(v)?"—":f==="p"?pc(v):f==="f1"?f1(v):f==="s"?fN(v)+" s":f==="hm"?hm(v):fN(v);
const LASTV={};
function countUp(){
 const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
 document.querySelectorAll("#tiles b[data-v]").forEach(b=>{
  const to=parseFloat(b.dataset.v),k=b.dataset.k,f=b.dataset.f;if(!isFinite(to))return;
  const from=LASTV[k]??0;LASTV[k]=to;if(still||from===to)return;
  const t0=performance.now(),D=700;
  const step=t=>{const p=Math.min(1,(t-t0)/D),e=1-Math.pow(1-p,3);b.textContent=fmtV(from+(to-from)*e,f);if(p<1)requestAnimationFrame(step)};
  b.textContent=fmtV(from,f);requestAnimationFrame(step);
 });
}

/* ---------- render ---------- */
function update(){
 if(!D)return;
 hideTT();
 R=compute(); const T=R.T;
 const per=`${F.d?dmy(fromIso(F.d)):"—"} al ${F.h?dmy(fromIso(F.h)):"—"}`;
 const flt=[F.s&&`Sucursal ${F.s}`,F.c&&`Cliente ${F.c}`,F.t&&`Transportista ${F.t}`].filter(Boolean).join(" · ");
 $("dTitle").textContent=`OS creadas del ${per}${flt?" · "+flt:""}`;
 $("sub").textContent=`${fN(D.n)} OS en el archivo · período ${per}`;
 chips();
 // key, label, value, format, colour class, note, status class, meter [value, goal]
 const tile=(k,lbl,v,f,cls,sub,vc,m)=>`<div class="tile ${cls||""}"><small><span title="${esc(lbl)}">${esc(lbl)}</span>${ib(k,lbl)}</small><div class="tv ${vc||""}"><b data-k="${k}" data-v="${v??""}" data-f="${f}">${fmtV(v,f)}</b>${m?`<i class="mt" aria-hidden="true"><i style="width:${m[0]==null?0:Math.min(100,Math.max(0,m[0])).toFixed(1)}%"></i>${m[1]!=null?`<u style="left:${m[1]}%"></u>`:""}</i>`:""}<span>${sub||"&nbsp;"}</span></div></div>`;
 const terP=T.os?T.ter/T.os*100:null;
 $("tiles").innerHTML=!T.os?"":[
  tile("os","OS del período",T.os,"n","b",`${fN(R.cli.length)} clientes · ${fN(R.tra.length)} transp.`),
  tile("ter","Terminadas",T.ter,"n","g",`${pc(terP)} del total`,"",[terP]),
  tile("can","Canceladas",T.can,"n","r",`${pc(T.canP)} cancelación · meta ≤ 5 %`,cCan(T.canP),[T.canP,5]),
  tile("cur","En curso",T.cur,"n","k",Object.entries(T.est).filter(([k])=>EST[k]==="cur").map(([k,n])=>`${D.dict.est[k]} ${fN(n)}`).join(" · ")||"Asignado / En ruta"),
  tile("cum","Cumplimiento vueltas",T.cum,"p","",`${fN(T.vr)} de ${fN(T.vm)} vueltas · meta 100 %`,cCum(T.cum),[T.cum,null]),
  tile("vel","Velocidad promedio",T.vel,"f1","b","km/h · OS terminadas"),
  tile("fOk","FDR mov bien (1–120 s)",T.fOkP,"p","",`${fN(T.fOk)} de ${fN(T.fN)} OS · meta 90 %`,cFdr(T.fOkP),[T.fOkP,90]),
  tile("fHi","FDR mov > 120 s",T.fHiP,"p","y",`${fN(T.fHi)} OS`,"",[T.fHiP]),
  tile("fZero","FDR mov 0 (sin señal)",T.fZeroP,"p","r",`${fN(T.fZero)} OS`,"",[T.fZeroP]),
  tile("sinF","Sin FDR mov",T.os-T.fN,"n","k",`${T.os?pc((T.os-T.fN)/T.os*100):"—"} · no iniciaron viaje`),
  tile("fMed","FDR mov mediano",T.fmMed,"s","k","segundos entre señales · bien ≤ 120"),
  tile("dur","Duración mediana",T.dur,"hm","b","del viaje · terminadas")].join("");
 countUp();
 if(!T.os){
  for(const id of ["chTime","chEst","chFdr","chCli","chCli2","chTra","chTra2","chRk"])$(id).innerHTML='<div class="empty">Sin OS en el período.</div>';
  $("tiles").innerHTML='<div class="empty" style="grid-column:1/-1">No hay OS con estos filtros. Amplía el período o quita un filtro.</div>';
  $("gC").textContent=$("gT").textContent="";CUR.C=[];CUR.T=[];
  table("C",[]);table("T",[]);paintRank();return;
 }
 $("hTime").textContent=R.byMonth?"OS por mes":"OS por día";
 chartTime(); chartEst(); chartFdr();
 paintGroup("C"); paintGroup("T");
 table("C",R.cli); table("T",R.tra); paintRank();
}

const LN={fOkP:["FDR mov bien","#00B050",90],cum:["Cumplimiento de vueltas",CUM_C,100],canP:["Cancelación","#C00000",5]};
function chartTime(){
 // drawn at the real width of the box so the labels keep their size on the phone
 const L=R.tm, pm=F.tmM==="p", lk=LN[F.tmL]?F.tmL:"fOkP", [lName,lCol,goal]=LN[lk];
 const W=Math.max(320,Math.round($("chTime").clientWidth||640)), H=W<500?240:262, pl=44, pr=42, pt=16, pb=48, iw=W-pl-pr, ih=H-pt-pb;
 let top=100;
 if(!pm){const mx=Math.max(1,...L.map(x=>x.os)),st=Math.pow(10,Math.floor(Math.log10(mx)));top=Math.ceil(mx/st)*st||1}
 const bw=iw/L.length, w=Math.max(2,bw*.7), every=Math.ceil(L.length/Math.max(4,Math.floor(iw/48))), roomy=bw>=34;
 const yv=v=>pt+ih-ih*Math.max(0,Math.min(100,v))/100;
 let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="OS por ${R.byMonth?"mes":"día"} por estado, con la línea de ${lName}">`;
 for(let k=0;k<=4;k++){const y=pt+ih-ih*k/4;s+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".12"/><text x="${pl-6}" y="${y+4}" text-anchor="end">${pm?k*25+"%":fN(top*k/4)}</text>`+(Math.abs(y-yv(goal))<13?"":`<text x="${W-pr+6}" y="${y+4}">${k*25}%</text>`)}
 const inl=[]; // the % written inside the bars, so the line values can stay clear of them
 L.forEach((x,i)=>{
  const cx=pl+bw*i+bw/2;let y=pt+ih;
  s+=`<g class="col" data-tt="tm:${i}"><rect class="hit" x="${(pl+bw*i).toFixed(1)}" y="${pt}" width="${bw.toFixed(1)}" height="${ih}"/>`;
  for(const [k,c] of [["ter","var(--cTer)"],["can","var(--cCan)"],["cur","var(--cCur)"]]){
   const v=pm?(x.os?x[k]/x.os*100:0):x[k],h=ih*v/top;
   if(h>0){y-=h;s+=`<rect class="gb" style="animation-delay:${Math.min(i*14,420)}ms" x="${(cx-w/2).toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${c}"/>`;
    if(pm&&k==="ter"&&h>=18&&w>=24){s+=`<text class="in" x="${cx.toFixed(1)}" y="${(y+13).toFixed(1)}" text-anchor="middle">${Math.round(v)}%</text>`;inl.push([cx,y+13,String(Math.round(v)).length*3.4+6])}}
  }
  s+="</g>";
  if(i%every===0){s+=`<text x="${cx.toFixed(1)}" y="${H-pb+15}" text-anchor="middle">${esc(x.name)}</text>`;if(every===1)s+=`<text class="lab" x="${cx.toFixed(1)}" y="${H-pb+30}" text-anchor="middle">${fN(x.os)}</text>`}
 });
 if(every===1)s+=`<text x="${pl-6}" y="${H-pb+30}" text-anchor="end">OS</text>`;
 // goal of the line
 s+=`<line x1="${pl}" x2="${W-pr}" y1="${yv(goal).toFixed(1)}" y2="${yv(goal).toFixed(1)}" stroke="${lCol}" stroke-width="1.5" stroke-dasharray="5 4" stroke-opacity=".75" pointer-events="none"/><text class="gl" x="${W-pr+6}" y="${(yv(goal)+4).toFixed(1)}" style="fill:${lCol}">${goal}%</text>`;
 const pts=[];L.forEach((x,i)=>{if(x[lk]!=null)pts.push([pl+bw*i+bw/2,yv(x[lk]),x[lk]])});
 if(pts.length>1)s+=`<polyline class="ln" pathLength="1" fill="none" stroke="${lCol}" stroke-width="2.4" stroke-linejoin="round" pointer-events="none" points="${pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")}"/>`;
 pts.forEach(p=>{s+=`<circle class="dot" pointer-events="none" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${L.length>40?1.8:3.2}" fill="${lCol}" stroke="var(--card)" stroke-width="1.2"/>`});
 // the values of the line: every point when there is room, otherwise the last one, the highest and the lowest
 let lab=pts.map((p,i)=>i);
 if(!roomy&&pts.length){const vs=pts.map(p=>p[2]);lab=[...new Set([pts.length-1,vs.indexOf(Math.max(...vs)),vs.indexOf(Math.min(...vs))])]}
 // a value that would touch one already written is left out (the dot and the tooltip still show it)
 const placed=inl;
 lab.forEach(i=>{const p=pts[i];let y=p[1]-8;if(y<pt+9)y=p[1]+16;const t=(bw>=50?f1(p[2]):Math.round(p[2]))+"%",hw=t.length*3.4+3;
  // kept inside the plot, clear of the axis numbers on both sides
  const x=Math.min(W-pr-hw-1,Math.max(pl+hw+1,p[0]));
  if(placed.some(q=>Math.abs(q[0]-x)<hw+q[2]&&Math.abs(q[1]-y)<13))return;placed.push([x,y,hw]);
  s+=`<text class="pl" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" style="fill:${lCol}">${t}</text>`});
 s+="</svg>";
 $("chTime").innerHTML=s+`<div class="leg" style="margin-top:6px"><span><i style="background:var(--cTer)"></i>Terminadas</span><span><i style="background:var(--cCan)"></i>Canceladas</span><span><i style="background:var(--cCur)"></i>En curso</span><span><i style="background:${lCol}"></i>% ${esc(lName)} (eje derecho)</span><span style="color:${lCol}">┅ meta ${goal} % (eje derecho)</span>${roomy?"":"<span>Valores: último, más alto y más bajo</span>"}</div>`;
}
function donut(parts,center,sub,label){
 const tot=parts.reduce((s,p)=>s+p[1],0)||1, R0=52, cx=74;
 let off=0,arcs="",labs="";
 parts.forEach((p,i)=>{if(!(p[1]>0))return;const v=p[1]/tot*100;
  arcs+=`<circle class="sg" data-seg="${i}" r="${R0}" cx="${cx}" cy="${cx}" fill="none" stroke="${p[2]}" stroke-width="22" pathLength="100" stroke-dasharray="${v.toFixed(3)} ${(100-v).toFixed(3)}" stroke-dashoffset="${(-off).toFixed(3)}" transform="rotate(-90 ${cx} ${cx})"></circle>`;
  if(v>=6){const a=(off+v/2)/100*2*Math.PI-Math.PI/2;labs+=`<text class="dp" x="${(cx+R0*Math.cos(a)).toFixed(1)}" y="${(cx+R0*Math.sin(a)+3.5).toFixed(1)}">${Math.round(v)}%</text>`}
  off+=v});
 if(!arcs)arcs=`<circle r="${R0}" cx="${cx}" cy="${cx}" fill="none" stroke="var(--cNo)" stroke-width="22"/>`;
 return `<div class="donut" data-c="${esc(center)}" data-s="${esc(sub)}"><svg viewBox="0 0 148 148" role="img" aria-label="${esc(label)}">${arcs}${labs}<text class="dc1" x="${cx}" y="${cx+4}">${esc(center)}</text><text class="dc2" x="${cx}" y="${cx+19}">${esc(sub)}</text></svg>
  <div class="lgs">${parts.map((p,i)=>{const v=p[1]/tot*100;return `<div class="lg" data-seg="${i}" data-p="${f1(v)} %" data-n="${esc(p[0])}"><i style="background:${p[2]}"></i><span class="nm">${esc(p[0])}</span><b>${fN(p[1])}</b><em>${f1(v)} %</em><span class="pb"><span style="width:${v.toFixed(1)}%;background:${p[2]};animation-delay:${i*60}ms"></span></span></div>`}).join("")}</div></div>`;
}
function hl(d,k){
 d.classList.toggle("hl",k!=null);
 d.querySelectorAll("[data-seg]").forEach(e=>e.classList.toggle("on",e.dataset.seg===k));
 const c=d.querySelector(".dc1"),s=d.querySelector(".dc2"),r=k!=null&&d.querySelector(`.lg[data-seg="${k}"]`);
 c.textContent=r?r.dataset.p:d.dataset.c; s.textContent=r?(r.dataset.n.length>16?r.dataset.n.slice(0,15)+"…":r.dataset.n):d.dataset.s;
}
function chartEst(){
 const T=R.T, col={ter:"var(--cTer)",can:"var(--cCan)"}, curC=["#A5A5A5","#FFC000","#7F7F7F","#5B9BD5"];let ci=0;
 const parts=Object.entries(T.est).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[D.dict.est[k],n,col[EST[k]]||curC[ci++%curC.length]]);
 $("chEst").innerHTML=donut(parts,fN(T.os),"OS","OS por estado");
}
function chartFdr(){
 const T=R.T;
 $("chFdr").innerHTML=donut([["Bien (1–120 s)",T.fOk,"var(--cOk)"],["Más de 120 s",T.fHi,"var(--cHi)"],["0 (sin señal)",T.fZero,"var(--cZero)"]],pc(T.fOkP),"FDR mov bien","Calidad del FDR mov")
  +`<p class="hint" style="margin:10px 0 0">Sobre ${fN(T.fN)} OS con FDR mov. ${fN(T.os-T.fN)} OS sin FDR mov (no iniciaron viaje) no se cuentan. FDR mov mediano: <b>${T.fmMed==null?"—":fN(T.fmMed)+" s"}</b>.</p>`;
}

/* ---------- por cliente / por transportista ---------- */
const ORD={os:["Más OS","os",-1],fOkPd:["Mejor FDR mov bien","fOkP",-1],fOkPa:["Peor FDR mov bien","fOkP",1],cumd:["Mejor cumplimiento","cum",-1],cuma:["Peor cumplimiento","cum",1],canPd:["Más cancelación","canP",-1]};
const MINOS=10;
document.querySelectorAll('.ctl select[data-o="ord"]').forEach(s=>{s.innerHTML=Object.entries(ORD).map(([k,o])=>`<option value="${k}">${o[0]}</option>`).join("")});
function pickTop(list,g){const o=ORD[g.ord]||ORD.os;const L=o[1]==="os"?list:list.filter(x=>x.os>=MINOS&&x[o[1]]!=null);return sortBy(L,o[1],o[2]).slice(0,+g.top||10)}
function paintGroup(id){
 const g=F.g[id], list=id==="C"?R.cli:R.tra, top=pickTop(list,g), o=ORD[g.ord]||ORD.os, nm=id==="C"?"cliente":"transportista", Nm=id==="C"?"Cli":"Tra";
 CUR[id]=top;
 $("h"+Nm).textContent=`OS por ${nm} (${top.length}${g.ord==="os"?" con más OS":", "+o[0][0].toLowerCase()+o[0].slice(1)})`;
 $("ch"+Nm).innerHTML=hbarFdr(top,g.mode,id); $("ch"+Nm+"2").innerHTML=hbarPct(top,id);
 $("g"+id).textContent=g.ord==="os"?`Mostrando ${top.length} de ${fN(list.length)} ${nm}s.`:`Mostrando ${top.length}: solo ${nm}s con ${MINOS} OS o más, para que el porcentaje sea comparable.`;
}
const FK={C:"c",T:"t",R:"s"};
function rowAttr(id,i,x){return `data-tt="${id}:${i}"`+(x.name!=="(sin dato)"?` data-f="${FK[id]}" data-v="${esc(x.name)}"`:"")}
const selC=(id,x)=>F[FK[id]]&&F[FK[id]]===x.name?" sel":"";
function hbarFdr(list,mode,id){
 if(!list.length)return '<div class="empty">Ninguno con este orden (se necesitan 10 OS o más).</div>';
 const mx=Math.max(...list.map(x=>x.os));
 return `<div class="hb">${list.map((x,i)=>{const bw=mode==="p"?100:x.os/mx*100;
  const seg=[[x.fOk,"var(--cOk)",""],[x.fHi,"var(--cHi)",""],[x.fZero,"var(--cZero)",""],[x.os-x.fN,"var(--cNo)","lt"]];
  return `<div class="r${selC(id,x)}" ${rowAttr(id,i,x)}><span class="n">${esc(x.name)}</span><span class="trk"><span class="bk" style="width:${bw.toFixed(1)}%;animation-delay:${i*35}ms">${seg.map(s=>{if(!(s[0]>0))return "";const w=s[0]/x.os*100;return `<span class="${s[2]}" style="width:${w.toFixed(2)}%;background:${s[1]}">${w*bw/100>=11?Math.round(w)+"%":""}</span>`}).join("")}</span></span><span class="v"><span>${fN(x.os)} <small>OS</small></span><em class="pill ${cFdr(x.fOkP)}">${pc(x.fOkP)} bien</em></span></div>`}).join("")}</div>
  <div class="leg" style="margin-top:8px"><span><i style="background:var(--cOk)"></i>FDR mov bien</span><span><i style="background:var(--cHi)"></i>FDR mov &gt; 120 s</span><span><i style="background:var(--cZero)"></i>FDR mov 0</span><span><i style="background:var(--cNo)"></i>Sin FDR mov</span><span>Dentro: % de sus OS · derecha: % FDR mov bien</span></div>`;
}
function hbarPct(list,id){
 if(!list.length)return '<div class="empty">Ninguno con este orden (se necesitan 10 OS o más).</div>';
 const trk=(v,c,goal,i)=>`<span class="trk sm"><span class="fill" style="width:${v==null?0:Math.min(100,v/1.5).toFixed(1)}%;background:${c};animation-delay:${i*35}ms"></span><u style="left:${(goal/1.5).toFixed(2)}%"></u></span>`;
 return `<div class="hb">${list.map((x,i)=>`<div class="r${selC(id,x)}" ${rowAttr(id,i,x)}><span class="n">${esc(x.name)}</span><span class="two">${trk(x.fOkP,SC[cFdr(x.fOkP)],90,i)}${trk(x.cum,CUM_C,100,i)}</span><span class="v"><em class="pill ${cFdr(x.fOkP)}">FDR ${pc(x.fOkP)}</em><em class="pill ${cCum(x.cum)}">Vueltas ${pc(x.cum)}</em></span></div>`).join("")}</div>
  <div class="leg" style="margin-top:8px"><span><i style="background:#00B050"></i>FDR mov bien (color según meta)</span><span><i style="background:${CUM_C}"></i>Cumplimiento de vueltas</span><span>┆ meta: 90 % FDR · 100 % vueltas</span><span>Escala hasta 150 %</span></div>`;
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

/* ---------- chart controls ---------- */
function markMini(){
 document.querySelectorAll("#tmM button").forEach(b=>b.classList.toggle("on",b.dataset.val===(F.tmM||"n")));
 document.querySelectorAll(".ctl").forEach(c=>c.querySelectorAll("button[data-o]").forEach(b=>b.classList.toggle("on",b.dataset.val===F.g[c.dataset.g].mode)));
}
$("tmM").addEventListener("click",e=>{const b=e.target.closest("button[data-val]");if(!b)return;F.tmM=b.dataset.val;saveF();markMini();if(R&&R.T.os)chartTime()});
$("tmL").value=LN[F.tmL]?F.tmL:"fOkP";
$("tmL").addEventListener("change",e=>{F.tmL=e.target.value;saveF();if(R&&R.T.os)chartTime()});
document.querySelectorAll(".ctl").forEach(c=>{const id=c.dataset.g;
 c.querySelectorAll("select[data-o]").forEach(s=>{s.value=F.g[id][s.dataset.o];if(!s.value){s.selectedIndex=0;F.g[id][s.dataset.o]=s.value}
  s.addEventListener("change",()=>{F.g[id][s.dataset.o]=s.value;saveF();if(R&&R.T.os)paintGroup(id)})});
 c.addEventListener("click",e=>{const b=e.target.closest("button[data-o]");if(!b)return;F.g[id].mode=b.dataset.val;saveF();markMini();if(R&&R.T.os)paintGroup(id)});
});
markMini();

/* ---------- ranking de sucursales ---------- */
// field, direction, title, value text, value, colour, goal
const RK={fOk:["fOkP",-1,"FDR mov bien por sucursal",x=>pc(x.fOkP),x=>x.fOkP,cFdr,90],cum:["cum",-1,"Cumplimiento de vueltas por sucursal",x=>pc(x.cum),x=>x.cum,cCum,100],os:["os",-1,"OS por sucursal",x=>fN(x.os),x=>x.os,()=>"",null],can:["canP",1,"Cancelación por sucursal (menor es mejor)",x=>pc(x.canP),x=>x.canP,cCan,5],fMed:["fmMed",1,"FDR mov mediano por sucursal (menor es mejor)",x=>x.fmMed==null?"—":fN(x.fmMed)+" s",x=>x.fmMed,v=>v==null?"":v<=60?"ok":v<=120?"ven":"bad",120]};
function rankList(){const r=RK[F.rk]||RK.fOk;return sortBy(R?R.suc:[],r[0],r[1])}
function paintRank(){
 const r=RK[F.rk]||RK.fOk, list=rankList();
 CUR.R=list;
 $("hRk").textContent=r[2];
 if(!list.length){$("chRk").innerHTML='<div class="empty">Sin OS en el período.</div>';$("tR").innerHTML="";return}
 const vals=list.map(r[4]).filter(v=>v!=null), mx=Math.max(1,...vals), sc=F.rk==="fOk"||F.rk==="cum"?Math.max(100,mx):F.rk==="fMed"?Math.max(r[6],mx):mx;
 $("chRk").innerHTML=`<div class="hb">${list.map((x,i)=>{const v=r[4](x),c=r[5](v);return `<div class="r${selC("R",x)}" ${rowAttr("R",i,x)}><span class="n">${i+1}° ${esc(x.name.replace(/^ULOG - /,""))}</span><span class="trk"><span class="fill" style="width:${v==null?0:(v/sc*100).toFixed(1)}%;background:${c?SC[c]:"var(--cTer)"};animation-delay:${i*40}ms"></span>${r[6]!=null?`<u style="left:${Math.min(100,r[6]/sc*100).toFixed(2)}%"></u>`:""}</span><span class="v"><em class="pill ${c}">${r[3](x)}</em><small>${fN(x.os)} OS</small></span></div>`}).join("")}</div>`
  +(r[6]!=null?`<div class="leg" style="margin-top:8px"><span>┆ meta ${F.rk==="fMed"?"≤ 120 s":F.rk==="can"?"≤ 5 %":"≥ "+r[6]+" %"}</span><span>Color: verde cumple · amarillo cerca · rojo bajo</span></div>`:"");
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

// Bar segments: a % that does not fit inside its segment is left out instead of being cut or touching the next one.
(()=>{let q=0;const ctx=document.createElement("canvas").getContext("2d");
 const fit=()=>{q=0;document.querySelectorAll(".hb .bk span").forEach(s=>{if(s.dataset.l===undefined)s.dataset.l=s.textContent;const full=s.dataset.l;if(!full||!s.offsetParent)return;
  const cs=getComputedStyle(s);ctx.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;const t=ctx.measureText(full).width+4<=s.clientWidth?full:"";if(s.textContent!==t)s.textContent=t})};
 const later=()=>{if(!q)q=requestAnimationFrame(fit)};
 new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1)||m.type==="attributes"))later()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","open","class"]});
 addEventListener("resize",later);later()})();
