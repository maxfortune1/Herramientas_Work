/* Ranking de TMS: the monthly agency ranking sent by email, built from
   - the "reporte_de_os_ulog" .xlsx (Programado, Asignadas, Monitoreado; read in worker.js),
   - the CDO "% por sucursal" export (CDO FINAL),
   - two figures no export has (Reales, N° Semirremolque): typed by hand, estimated meanwhile.
   Ranking = 60 % Usabilidad + 10 % Semirrem. + 15 % CDO + 15 % PDG (fitted to the ranking sent in
   December 2026: every agency within half a point). PDG is a standard 100 %. */
(()=>{
"use strict";
const $=id=>document.getElementById(id);
const KEY="ranking-tms-v1";
const W={u:.6,s:.1,c:.15,g:.15};
const AG=[["PUQ","Punta Arenas"],["COQ","Coquimbo"],["VAP","Valparaiso"],["SAI","San Antonio"],["IQQ","Iquique"],["TAL","Talcahuano"],["PCH","Puerto Chacabuco"],["ANF","Antofagasta"],["ARI","Arica"],["PMC","Puerto Montt"]];
const MES=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const norm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").trim().toLowerCase();
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function code(suc){const n=norm(suc).replace(/^ulog\s*-\s*/,"");for(const[c,name]of AG)if(n===norm(name))return c;return n?n.toUpperCase():""}
const nameOf=c=>(AG.find(a=>a[0]===c)||[c,c])[1];
const monName=m=>{const[y,mm]=m.split("-");return MES[+mm-1]+" "+y};
const fN=n=>Math.round(n).toLocaleString("es-CL");
const fP=x=>x==null||!isFinite(x)?"—":Math.round(x*100)+"%";

/* ---------- saved state ---------- */
let st={os:null,cdo:{},man:{},mon:""};
try{const s=JSON.parse(localStorage.getItem(KEY)||"null");if(s&&typeof s==="object")st=Object.assign(st,s)}catch(e){}
if(!st.cdo||typeof st.cdo!=="object")st.cdo={};if(!st.man||typeof st.man!=="object")st.man={};
function save(){try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){msg("mOut","No se pudo guardar en este equipo (memoria llena).")}}
function msg(id,t){$(id).textContent=t||""}
const prevMonth=()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")};

/* ---------- reading the files ---------- */
let worker=null,reading=false;
function readFile(file){
 msg("eLoad","");msg("mLoad","");
 if(!file)return;
 if(!/\.xlsx$/i.test(file.name)){msg("eLoad","Ese archivo no es un Excel .xlsx. Sube el reporte de OS o el CDO por sucursal tal como salen del sistema.");return}
 if(reading){msg("eLoad","Espera a que termine de leer el archivo anterior.");return}
 reading=true;$("prog").hidden=false;$("progI").style.width="3%";msg("mLoad","Leyendo "+file.name+"…");
 if(worker)worker.terminate();
 worker=new Worker("/ranking-tms/worker.js");
 worker.onmessage=e=>{
  const d=e.data;
  if(d.type==="progress"){$("progI").style.width=Math.min(95,3+d.mb/1.3)+"%";msg("mLoad",`Leyendo ${file.name}… ${fN(d.rows)} filas`);return}
  worker.terminate();worker=null;reading=false;$("prog").hidden=true;
  if(d.type==="error"){msg("mLoad","");msg("eLoad",errText(d.msg));return}
  loaded(d.data,file);
 };
 worker.onerror=()=>{worker=null;reading=false;$("prog").hidden=true;msg("mLoad","");msg("eLoad","No se pudo leer el archivo. Vuelve a descargarlo del sistema e inténtalo otra vez.")};
 worker.postMessage(file);
}
function errText(m){
 if(m==="old")return "Este navegador es muy antiguo para leer el Excel. Actualiza Chrome o Safari.";
 if(m==="zip"||m==="hoja")return "El archivo no se pudo abrir como Excel .xlsx. Vuelve a descargarlo del sistema.";
 if(m==="tipo")return "No reconozco este Excel. Debe ser el reporte de OS (con la columna fecha_origen) o el CDO por sucursal (con la columna CDO FINAL).";
 if(m==="vacía")return "El Excel está vacío.";
 return "No se pudo leer el archivo ("+m+").";
}
function loaded(d,file){
 const at=new Date().toISOString();
 if(d.kind==="os"){
  const agg={};
  for(const k in d.agg){const[m,suc]=k.split("|"),c=code(suc);if(!c)continue;const t=((agg[m]||(agg[m]={}))[c]||(agg[m][c]={p:0,a:0,m:0,ini:0,can:0})),s=d.agg[k];t.p+=s.p;t.a+=s.a;t.m+=s.m;t.ini+=s.ini;t.can+=s.can}
  st.os={name:file.name,at,minDay:d.minDay,maxDay:d.maxDay,rows:d.rows,agg};year="";
  // the ranking is for the last whole month; the month still running is there too
  const ms=Object.keys(agg).sort(),lastM=(d.maxDay||"").slice(0,7),pm=(()=>{if(!lastM)return "";const[y,m]=lastM.split("-").map(Number),dt=new Date(y,m-2,1);return dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")})();
  st.mon=agg[pm]?pm:ms[ms.length-1]||st.mon;
  save();msg("mLoad",`Listo: ${fN(d.rows)} OS leídas (${fmtDay(d.minDay)} al ${fmtDay(d.maxDay)}).`);
 }else{
  const v={};let n=0;for(const suc in d.cdo){const c=code(suc);if(c){v[c]=d.cdo[suc].cdo;n++}}
  const mon=st.mon||prevMonth();
  st.cdo[mon]={name:file.name,at,v};
  save();msg("mLoad",`Listo: CDO de ${n} sucursales, guardado para ${monName(mon)}.`);
 }
 render();
}
const fmtDay=s=>s?s.slice(8,10)+"-"+s.slice(5,7)+"-"+s.slice(0,4):"";
for(const id of["fOs","fCdo"]){
 const inp=$(id),box=inp.closest(".db");
 inp.addEventListener("change",()=>{readFile(inp.files[0]);inp.value=""});
 box.addEventListener("dragover",e=>{e.preventDefault();box.classList.add("over")});
 box.addEventListener("dragleave",()=>box.classList.remove("over"));
 box.addEventListener("drop",e=>{e.preventDefault();box.classList.remove("over");const f=e.dataTransfer.files;if(f&&f[0])readFile(f[0])});
}

/* ---------- the ranking ---------- */
function cdoFor(mon){
 if(st.cdo[mon])return{...st.cdo[mon],own:true};
 let best=null;for(const m in st.cdo)if(!best||st.cdo[m].at>best.at)best={...st.cdo[m],m};
 return best?{...best,own:false}:null;
}
function compute(mon){
 const agg=(st.os&&st.os.agg&&st.os.agg[mon])||{},man=st.man[mon]||{},cdo=cdoFor(mon);
 const codes=AG.map(a=>a[0]);for(const c in agg)if(!codes.includes(c))codes.push(c);
 const rows=codes.map(c=>{
  const a=agg[c]||{p:0,a:0,m:0,ini:0},h=man[c]||{};
  const r=h.r!=null?h.r:a.ini,s=h.s!=null?h.s:a.a;
  const cv=h.c!=null?h.c:cdo&&cdo.v[c]!=null?cdo.v[c]:null;
  const g=a.p>0?1:0;
  const U=r>0?a.m/r:0,M=a.p>0?a.m/a.p:0,S=a.p>0?s/a.p:0;
  const rank=a.p>0?W.u*U+W.s*S+W.c*(cv||0)+W.g*g:0;
  return{c,p:a.p,a:a.a,r,m:a.m,U,M,s,S,cv,g,rank,
   eR:h.r==null&&a.p>0,eS:h.s==null&&a.p>0,mR:h.r!=null,mS:h.s!=null,mC:h.c!=null,noC:cv==null&&a.p>0};
 });
 rows.sort((x,y)=>y.rank-x.rank||y.p-x.p);
 const T={c:"Total",p:0,a:0,r:0,m:0,s:0};
 for(const x of rows){T.p+=x.p;T.a+=x.a;T.r+=x.r;T.m+=x.m;T.s+=x.s}
 const act=rows.filter(x=>x.p>0);
 T.U=T.r>0?T.m/T.r:0;T.M=T.p>0?T.m/T.p:0;T.S=T.p>0?T.s/T.p:0;
 T.cv=act.length?act.reduce((t,x)=>t+(x.cv||0),0)/act.length:0;
 T.g=act.length?1:0;
 T.rank=T.p>0?W.u*T.U+W.s*T.S+W.c*T.cv+W.g*T.g:0;
 return{rows,T,cdo};
}
const COLS=[["Agencia","ag",1],["Programado","p"],["Asignadas","a"],["Reales","r"],["Monitoreado","m"],["% Usabilidad","U"],["% Monitoreado","M"],["N° Semirremolque","s"],["% Semirrem.","S"],["CDO","cv"],["PDG","g"],["Ranking","rank",1]];
function cellText(x,k){
 if(k==="ag")return x.c;
 if(k==="g")return x.g?"100,0%":"0,0%";
 if(k==="cv")return x.cv==null?(x.p>0?"—":"0%"):fP(x.cv);
 if(["U","M","S","rank"].includes(k))return fP(x[k]);
 return fN(x[k]);
}
const isEst=(x,k)=>(k==="r"&&x.eR)||(k==="s"&&x.eS)||((k==="U")&&x.eR)||((k==="S")&&x.eS);

function render(){
 // uploads
 const os=st.os;
 $("dbOs").classList.toggle("on",!!os);$("tOs").textContent=os?"Cambiar":"Subir Excel";
 $("stOs").textContent=os?`${os.name.length>42?os.name.slice(0,40)+"…":os.name} · ${fmtDay(os.minDay)} al ${fmtDay(os.maxDay)}`:"Falta subirlo";
 // months
 const ms=os?Object.keys(os.agg).sort().reverse():[];
 if(!st.mon||(ms.length&&!ms.includes(st.mon)))st.mon=ms[0]||prevMonth();
 const lastM=os&&os.maxDay?os.maxDay.slice(0,7):"";
 for(const id of["yrs","mgrid"])$(id).hidden=!os;document.querySelector(".mleg").hidden=!os;
 if(os)renderMonths();
 const cd=st.cdo[st.mon],anyC=Object.keys(st.cdo).length;
 $("dbCdo").classList.toggle("on",!!cd);$("tCdo").textContent=anyC?"Cambiar":"Subir Excel";
 $("stCdo").textContent=cd?`Cargado para ${monName(st.mon)}`:anyC?`Falta el de ${monName(st.mon)}`:"Falta subirlo";

 renderAvail();
 const has=!!(os&&os.agg[st.mon]);
 for(const b of["bCopy","bImg","bWa"])$(b).disabled=!has;
 $("cMan").hidden=!os;
 if(!has){$("rkBox").innerHTML=`<p class="empty">${os?"No hay OS en "+monName(st.mon)+".":"Sube el reporte de OS para armar el ranking."}</p>`;$("notes").innerHTML="";return}
 const R=compute(st.mon);
 // table
 const th=COLS.map(([t,k,h])=>`<th scope="col">${h?`<mark>${t}</mark>`:t}${INFO["c_"+k]?`<button class="inf" type="button" data-i="c_${k}" aria-label="Qué es: ${esc(t)}">i</button>`:""}</th>`).join("");
 const td=(x,tot)=>COLS.map(([t,k])=>{
  const cls=[];if(!tot&&isEst(x,k))cls.push("est");if(!tot&&((k==="r"&&x.mR)||(k==="s"&&x.mS)||(k==="cv"&&x.mC)))cls.push("man");if(k==="rank")cls.push("r");
  let v=esc(cellText(x,k));
  if(k==="rank"&&!tot)v+=`<span class="rbar" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,x.rank*100))}%"></i></span>`;
  return `<td${cls.length?` class="${cls.join(" ")}"`:""}${k==="ag"&&!tot?` title="${esc(nameOf(x.c))}"`:""}>${v}</td>`}).join("");
 $("rkBox").innerHTML=`<div class="tw"><table class="rk"><thead><tr>${th}</tr></thead><tbody>${R.rows.map(x=>`<tr>${td(x)}</tr>`).join("")}<tr class="tot">${td(R.T,true)}</tr></tbody></table></div>`;
 // notes
 const n=[],eR=R.rows.filter(x=>x.eR).map(x=>x.c),eS=R.rows.filter(x=>x.eS).map(x=>x.c),noC=R.rows.filter(x=>x.noC).map(x=>x.c);
 n.push(`<li>Período: OS con <b>fecha origen</b> en ${monName(st.mon)}, sin las canceladas.${lastM===st.mon?" <span class=\"w\">El mes aún no termina.</span>":""}</li>`);
 if(eR.length)n.push(`<li class="w">* Reales estimado (OS con viaje iniciado) en ${eR.join(", ")}. Escribe el dato real abajo, en el punto 3.</li>`);
 if(eS.length)n.push(`<li class="w">* N° Semirremolque estimado (= Asignadas) en ${eS.join(", ")}. Escribe el dato real abajo, en el punto 3.</li>`);
 if(!R.cdo)n.push(`<li class="w">Falta el CDO: sube el Excel «CDO por sucursal». Mientras tanto el CDO cuenta 0 %.</li>`);
 else if(!R.cdo.own)n.push(`<li class="w">CDO: se usa el último cargado (${esc(R.cdo.name)}, para ${monName(R.cdo.m)}). Sube el CDO filtrado por ${monName(st.mon)} para este mes.</li>`);
 else n.push(`<li>CDO: ${esc(R.cdo.name)}. Asegúrate de exportarlo filtrado por la fecha de ${monName(st.mon)}.</li>`);
 if(noC.length&&R.cdo)n.push(`<li class="w">Sin CDO en el archivo para ${noC.join(", ")} (cuenta 0 %).</li>`);
 $("notes").innerHTML=n.join("");
 renderMan(R);
}

/* ---------- typed data ---------- */
function renderMan(R){
 const man=st.man[st.mon]||{};
 const rows=AG.map(a=>a[0]).concat(R.rows.map(x=>x.c).filter(c=>!AG.some(a=>a[0]===c)));
 const by={};for(const x of R.rows)by[x.c]=x;
 const cdoRaw=R.cdo?R.cdo.v:{};
 const keep=document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.k?[document.activeElement.dataset.c,document.activeElement.dataset.k,document.activeElement.selectionStart]:null;
 $("mn").innerHTML=`<thead><tr><th>Agencia</th><th>Reales</th><th>N° Semirrem.</th><th>CDO %</th></tr></thead><tbody>`+rows.map(c=>{
  const x=by[c]||{p:0,a:0},h=man[c]||{},est=x.p>0;
  const agg=(st.os&&st.os.agg[st.mon]&&st.os.agg[st.mon][c])||{ini:0,a:0};
  const inp=(k,val,ph,lab)=>`<input type="text" inputmode="${k==="c"?"decimal":"numeric"}" data-c="${c}" data-k="${k}" value="${val==null?"":esc(val)}" placeholder="${esc(ph)}" aria-label="${esc(lab)} de ${esc(c)}" autocomplete="off">`;
  return `<tr><td>${c}<small>${esc(nameOf(c))} · ${fN(x.p)} OS</small></td>`
   +`<td>${inp("r",h.r!=null?fN(h.r):null,est?"≈ "+fN(agg.ini):"0","Reales")}</td>`
   +`<td>${inp("s",h.s!=null?fN(h.s):null,est?"≈ "+fN(agg.a):"0","N° Semirremolque")}</td>`
   +`<td><div class="cell">${inp("c",h.c!=null?String(Math.round(h.c*1000)/10).replace(".",","):null,cdoRaw[c]!=null?String(Math.round(cdoRaw[c]*1000)/10).replace(".",","):"falta","CDO %")}<span>%</span></div></td></tr>`;
 }).join("")+"</tbody>";
 if(keep){const el=$("mn").querySelector(`input[data-c="${keep[0]}"][data-k="${keep[1]}"]`);if(el){el.focus();try{el.setSelectionRange(keep[2],keep[2])}catch(e){}}}
}
$("mn").addEventListener("input",e=>{
 const el=e.target.closest("input[data-k]");if(!el)return;
 const c=el.dataset.c,k=el.dataset.k,t=el.value.trim();
 const m=st.man[st.mon]||(st.man[st.mon]={}),h=m[c]||(m[c]={});
 if(t===""){delete h[k]}
 else if(k==="c"){const v=parseFloat(t.replace(/\s|%/g,"").replace(",","."));if(!isFinite(v))return;h.c=Math.max(0,Math.min(100,v))/100}
 else{const v=parseInt(t.replace(/[.\s]/g,""),10);if(!isFinite(v))return;h[k]=Math.max(0,v)}
 if(!Object.keys(h).length)delete m[c];if(!Object.keys(m).length)delete st.man[st.mon];
 save();clearTimeout(rt);rt=setTimeout(render,250);
});
let rt=0;
$("mn").addEventListener("focusout",()=>{clearTimeout(rt);setTimeout(()=>{if(!$("mn").contains(document.activeElement))render()},0)});
$("bClr").addEventListener("click",()=>{if(!st.man[st.mon])return;if(!confirm(`¿Borrar lo escrito a mano en ${monName(st.mon)}? Se vuelven a usar los estimados y el CDO del archivo.`))return;delete st.man[st.mon];save();render()});
/* ---------- month filter: what each base has for every month ---------- */
const MS=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
let year="";
function avail(m){
 const a=st.os&&st.os.agg[m],o={m,p:0,os:"no",cdo:st.cdo[m]?"ok":"no",man:"no",typed:0,need:0,from:0,to:0};
 if(a){for(const c in a)o.p+=a[c].p;
  const min=st.os.minDay||"",max=st.os.maxDay||"",[y,mm]=m.split("-").map(Number),last=new Date(y,mm,0).getDate();
  if(min.slice(0,7)===m&&+min.slice(8,10)>1)o.from=+min.slice(8,10);
  if(max.slice(0,7)===m&&+max.slice(8,10)<last)o.to=+max.slice(8,10);
  o.os=o.p>0?(o.from||o.to?"part":"ok"):"no";
  const man=st.man[m]||{};
  for(const c in a)if(a[c].p>0){o.need++;const h=man[c]||{};if(h.r!=null&&h.s!=null)o.typed++}
  o.man=o.need&&o.typed===o.need?"ok":o.typed||Object.keys(man).length?"part":"no";
 }
 return o;
}
function years(){
 const ys=new Set([String(new Date().getFullYear())]);
 if(st.os)for(const m in st.os.agg)ys.add(m.slice(0,4));
 for(const m in st.cdo)ys.add(m.slice(0,4));for(const m in st.man)ys.add(m.slice(0,4));
 return [...ys].sort().reverse();
}
function renderMonths(){
 if(!year)year=st.mon.slice(0,4);
 $("yrs").innerHTML=years().map(y=>`<button type="button" data-y="${y}"${y===year?' class="on" aria-pressed="true"':' aria-pressed="false"'}>${y}</button>`).join("");
 const now=new Date(),nowM=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
 $("mgrid").innerHTML=MS.map((n,i)=>{
  const m=year+"-"+String(i+1).padStart(2,"0"),v=avail(m),fut=m>nowM,dis=v.os==="no";
  const sub=fut?"Aún no llega":v.os==="no"?"Sin OS":`${fN(v.p)} OS${v.to?` · hasta el ${v.to}`:v.from?` · desde el ${v.from}`:""}`;
  const lab=`${monName(m)}: ${sub}; CDO ${v.cdo==="ok"?"cargado":"falta"}; Reales y Semirremolque ${v.man==="ok"?"escritos":v.man==="part"?"en parte":"estimados"}`;
  return `<button type="button" class="mt${m===st.mon?" on":""}" data-m="${m}"${dis?" disabled":""} aria-pressed="${m===st.mon}" aria-label="${esc(lab)}" title="${esc(lab)}"><b>${n}</b><small>${sub}</small>`
   +(fut?"":`<span class="ds"><span><i class="d ${v.os}"></i>OS</span><span><i class="d ${v.cdo}"></i>CDO</span><span><i class="d ${v.os==="no"?"no":v.man}"></i>R/S</span></span>`)+`</button>`;
 }).join("");
}
function renderAvail(){
 const v=avail(st.mon),c=cdoFor(st.mon),it=(cls,t,d)=>`<div class="av"><i class="d ${cls}"></i><div><b>${t}</b><span>${d}</span></div></div>`;
 if(!st.os){$("avail").innerHTML="";return}
 const osD=v.os==="no"?`El reporte subido no trae OS de ${monName(st.mon)}.`:`${fN(v.p)} OS sin canceladas${v.to?`, solo hasta el ${v.to} (el mes aún no termina en el archivo)`:v.from?`, solo desde el ${v.from} (el archivo parte ese día)`:", mes completo"}.`;
 const cdD=v.cdo==="ok"?`${esc(st.cdo[st.mon].name)}, cargado para este mes.`:c?`No hay uno para ${monName(st.mon)}: se usa el cargado para ${monName(c.m)}. Súbelo filtrado por este mes.`:"No se ha subido ninguno: el CDO cuenta 0 %.";
 const mnD=v.need?(v.man==="ok"?`Escritos en las ${v.need} agencias con OS.`:`Escritos en ${v.typed} de ${v.need} agencias; el resto va estimado (*). Escríbelos en el punto 3.`):"Sin agencias con OS este mes.";
 $("avail").innerHTML=it(v.os,"Reporte de OS",osD)+it(v.cdo==="ok"?"ok":c?"part":"no","CDO por sucursal",cdD)+it(v.os==="no"?"no":v.man,"Reales y N° Semirremolque",mnD);
}
$("yrs").addEventListener("click",e=>{const b=e.target.closest("[data-y]");if(!b)return;year=b.dataset.y;
 // jump to the latest month of that year that has OS
 const ms=st.os?Object.keys(st.os.agg).filter(m=>m.startsWith(year)&&avail(m).p>0).sort():[];
 if(ms.length&&!ms.includes(st.mon)){st.mon=ms.includes(prevMonthOf(st.os.maxDay))?prevMonthOf(st.os.maxDay):ms[ms.length-1];save();msg("mOut","")}
 render();if(!ms.length){renderMonths()}});
$("mgrid").addEventListener("click",e=>{const b=e.target.closest("[data-m]");if(!b||b.disabled)return;st.mon=b.dataset.m;year=st.mon.slice(0,4);save();msg("mOut","");render()});
function prevMonthOf(day){if(!day)return "";const[y,m]=day.split("-").map(Number),d=new Date(y,m-2,1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")}

/* ---------- copy for email: same look as the table sent before ---------- */
function mailHtml(R){
 const B="border:1px solid #000;padding:3px 8px;font-family:Arial,Helvetica,sans-serif;font-size:11pt;text-align:center;white-space:nowrap";
 const hd=COLS.map(([t,,h])=>`<th style="${B};background:#2F5496;color:#fff;font-weight:bold">${h?`<span style="background:#FFFF00;color:#000">${t}</span>`:t}</th>`).join("");
 const est=R.rows.some(x=>x.eR||x.eS);
 const tr=(x,tot)=>`<tr>${COLS.map(([t,k])=>`<td style="${B}${k==="ag"||k==="rank"||tot?";font-weight:bold":""}">${esc(cellText(x,k))}${!tot&&isEst(x,k)?"*":""}</td>`).join("")}</tr>`;
 return `<p style="font-family:Arial,Helvetica,sans-serif;font-size:11pt">Ranking TMS – ${monName(st.mon)}</p><table style="border-collapse:collapse">${"<tr>"+hd+"</tr>"}${R.rows.map(x=>tr(x)).join("")}${tr(R.T,true)}</table>`
  +(est?`<p style="font-family:Arial,Helvetica,sans-serif;font-size:9pt;color:#555">* Estimado desde el reporte de OS.</p>`:"");
}
function plain(R){
 const est=R.rows.some(x=>x.eR||x.eS);
 return [`Ranking TMS – ${monName(st.mon)}`,COLS.map(c=>c[0]).join("\t")].concat(R.rows.concat([R.T]).map((x,i)=>COLS.map(([t,k])=>cellText(x,k)+(i<R.rows.length&&isEst(x,k)?"*":"")).join("\t"))).concat(est?["* Estimado desde el reporte de OS."]:[]).join("\n");
}
$("bCopy").addEventListener("click",async()=>{
 const R=compute(st.mon),html=mailHtml(R),txt=plain(R);
 try{
  if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){
   await navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([html],{type:"text/html"}),"text/plain":new Blob([txt],{type:"text/plain"})})]);
   msg("mOut","Tabla copiada. Pégala en el correo (Ctrl+V): queda con el mismo formato.");return}
 }catch(e){}
 // older browsers: copy a rendered copy of the table
 const d=document.createElement("div");d.innerHTML=html;d.style.cssText="position:fixed;left:-9999px;top:0;background:#fff;color:#000";document.body.appendChild(d);
 const r=document.createRange();r.selectNodeContents(d);const s=getSelection();s.removeAllRanges();s.addRange(r);
 let ok=false;try{ok=document.execCommand("copy")}catch(e){}
 s.removeAllRanges();d.remove();
 msg("mOut",ok?"Tabla copiada. Pégala en el correo (Ctrl+V).":"No se pudo copiar en este navegador. Usa «Descargar imagen».");
});

/* ---------- image (for WhatsApp) ---------- */
function drawPng(){
 const R=compute(st.mon),sc=2,pad=16,rowH=26,fs=13;
 const cv=document.createElement("canvas"),g=cv.getContext("2d");
 const F=b=>`${b?"bold ":""}${fs}px Arial, Helvetica, sans-serif`;
 const all=R.rows.concat([R.T]),est=R.rows.some(x=>x.eR||x.eS);
 const txt=(x,k,i)=>cellText(x,k)+(i<R.rows.length&&isEst(x,k)?"*":"");
 const ws=COLS.map(([t,k])=>{g.font=F(true);let w=g.measureText(t).width;all.forEach((x,i)=>{g.font=F(k==="ag"||k==="rank"||i===R.rows.length);w=Math.max(w,g.measureText(txt(x,k,i)).width)});return Math.ceil(w)+18});
 const tw=ws.reduce((a,b)=>a+b,0),titleH=34,footH=est?22:0;
 cv.width=(tw+pad*2)*sc;cv.height=(pad+titleH+rowH*(all.length+1)+footH+pad)*sc;
 g.scale(sc,sc);g.fillStyle="#fff";g.fillRect(0,0,cv.width,cv.height);
 g.fillStyle="#000";g.font="bold 16px Arial, Helvetica, sans-serif";g.textBaseline="middle";g.textAlign="left";
 g.fillText(`Ranking TMS – ${monName(st.mon)}`,pad,pad+12);
 let y=pad+titleH;
 const row=(cells,hdr,bold)=>{let x=pad;cells.forEach((t,j)=>{
  if(hdr){g.fillStyle="#2F5496";g.fillRect(x,y,ws[j],rowH)}
  g.strokeStyle="#000";g.lineWidth=1;g.strokeRect(x+.5,y+.5,ws[j],rowH);
  g.font=F(hdr||bold||j===0||j===COLS.length-1);g.textAlign="center";
  const cx=x+ws[j]/2,cy=y+rowH/2+1;
  if(hdr&&COLS[j][2]){const w=g.measureText(t).width;g.fillStyle="#FFFF00";g.fillRect(cx-w/2-3,y+5,w+6,rowH-10);g.fillStyle="#000"}
  else g.fillStyle=hdr?"#fff":"#000";
  g.fillText(t,cx,cy);x+=ws[j]});y+=rowH};
 row(COLS.map(c=>c[0]),true);
 all.forEach((x,i)=>row(COLS.map(([t,k])=>txt(x,k,i)),false,i===R.rows.length));
 if(est){g.font="11px Arial, Helvetica, sans-serif";g.fillStyle="#555";g.textAlign="left";g.fillText("* Estimado desde el reporte de OS.",pad,y+12)}
 return new Promise(res=>cv.toBlob(b=>res({blob:b,name:`Ranking_TMS_${MES[+st.mon.slice(5)-1]}_${st.mon.slice(0,4)}.png`,R}),"image/png"));
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
function summary(R){return [`Ranking TMS – ${monName(st.mon)}`].concat(R.rows.filter(x=>x.p>0).map((x,i)=>`${i+1}. ${x.c}: ${fP(x.rank)}`)).concat([`Total: ${fP(R.T.rank)}`]).join("\n")}
$("bImg").addEventListener("click",async()=>{const r=await drawPng();if(r.blob){download(r.blob,r.name);msg("mOut","Imagen descargada: "+r.name)}});
let busy=false;
$("bWa").addEventListener("click",async()=>{
 if(busy)return;busy=true;
 try{
  const r=await drawPng();if(!r.blob)return;
  const file=new File([r.blob],r.name,{type:"image/png"}),text=summary(r.R);
  if(navigator.canShare&&navigator.canShare({files:[file]})){
   const copied=copyText(text);
   try{await navigator.share({files:[file]});msg("mOut",copied?"Listo. El resumen quedó copiado por si quieres pegarlo en el chat.":"Listo.");return}
   catch(e){if(e&&e.name==="AbortError"){msg("mOut","");return}
    if(e&&e.name==="NotAllowedError"){msg("mOut","El teléfono no dejó abrir el menú para compartir. Toca el botón otra vez.");return}}
  }
  download(r.blob,r.name);
  msg("mOut",`Se descargó ${r.name}. Adjúntala en el chat de WhatsApp que se abrió.`);
  const u=`https://wa.me/?text=${encodeURIComponent(text)}`;if(!window.open(u,"_blank"))location.href=u;
 }finally{busy=false}
});

/* ---------- «i» help ---------- */
const INFO={
 files:["Los archivos","Reporte de OS: el Excel «reporte_de_os_ulog» completo (da Programado, Asignadas y Monitoreado de todos los meses). CDO por sucursal: la tabla «% por sucursal» del tablero [ULOG] CDO exportada a Excel, filtrada por la fecha del mes; se guarda para el mes que esté elegido en el ranking. Para actualizar, vuelve a subir los archivos."],
 rank:["Ranking","Una fila por agencia, ordenadas de mayor a menor ranking. Ranking = 60 % del % Usabilidad + 10 % del % Semirrem. + 15 % del CDO + 15 % del PDG. Una agencia sin OS en el mes queda en 0 %. La fila Total suma las cantidades, calcula los % con esas sumas y usa el promedio del CDO de las agencias con OS."],
 man:["Datos a mano","Reales y N° Semirremolque vienen de otro sistema y no están en ninguno de los dos Excel. Escríbelos aquí y quedan guardados para ese mes en este equipo. Mientras falten se usan estimados: Reales = OS con viaje iniciado y N° Semirremolque = Asignadas. El CDO viene del archivo; escribe uno aquí solo si quieres reemplazarlo."],
 c_p:["Programado","OS del mes (por fecha origen) de la sucursal, sin las canceladas."],
 c_a:["Asignadas","De las programadas, las que tienen conductor y patente."],
 c_r:["Reales","Viajes reales del mes. No viene en los Excel: se escribe a mano (punto 3). Si falta, se estima con las OS que tienen viaje iniciado y se marca con *."],
 c_m:["Monitoreado","De las programadas, las que tienen registro de velocidad del GPS (velocidad mayor a 0)."],
 c_U:["% Usabilidad","Monitoreado ÷ Reales. Pesa 60 % en el ranking."],
 c_M:["% Monitoreado","Monitoreado ÷ Programado. Se muestra pero no entra en el ranking."],
 c_s:["N° Semirremolque","No viene en los Excel: se escribe a mano (punto 3). Si falta, se usa Asignadas y se marca con *."],
 c_S:["% Semirrem.","N° Semirremolque ÷ Programado. Pesa 10 % en el ranking."],
 c_cv:["CDO","CDO FINAL de la sucursal en el Excel «CDO por sucursal»: promedio de % conductores, % semirremolques y % tractos aprobados. Pesa 15 % en el ranking."],
 c_g:["PDG","Estándar 100 % para toda agencia con OS en el mes. Pesa 15 % en el ranking."],
 c_rank:["Ranking","60 % Usabilidad + 10 % Semirrem. + 15 % CDO + 15 % PDG."]
};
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
document.addEventListener("click",e=>{const b=e.target.closest(".inf");if(b){openTip(b);return}if(tipBtn&&!tip.contains(e.target))closeTip()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeTip()});
addEventListener("scroll",closeTip,{passive:true});

render();
})();
