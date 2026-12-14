/* Estado de pago (EDP), based on the BHP "EDP Offgrade" Excel: line items (quantity × unit price in USD),
   EDP amount → CLP with the exchange rate, IVA 19 % and total to invoice, contract summary and KPIs.
   Everything recalculates while typing. Items can take their quantity from the period's tonnage or from the
   shortfall to the guaranteed minimum. Exports a real .xlsx with formulas (built here, no libraries: CSP). */
"use strict";
const $=id=>document.getElementById(id);
const STORE="edp-v1";

/* ---------- helpers ---------- */
function num(s){
 s=String(s??"").trim().replace(/\s/g,"").replace(/[$%]/g,"").replace(/^US/i,"");if(!s)return null;
 if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");
 else if((s.match(/\./g)||[]).length>1||/^\d{1,3}\.\d{3}$/.test(s))s=s.replace(/\./g,"");
 const n=Number(s);return Number.isFinite(n)?n:NaN;
}
const ok=n=>n!=null&&!isNaN(n);
const fmt=(n,d=0)=>(+n).toLocaleString("es-CL",{minimumFractionDigits:d,maximumFractionDigits:d});
const fUSD=n=>ok(n)?"US$ "+fmt(n,2):"—";
const fCLP=n=>ok(n)?"$"+fmt(Math.round(n)):"—";
const fQ=n=>ok(n)?fmt(n,Math.abs(n%1)>1e-9?2:0):"—";
const fP=n=>ok(n)?fmt(n,Math.abs(n%1)>1e-9?1:0)+" %":"—";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fD=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||"")?iso.split("-").reverse().join("-"):"";
const ISO=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
let uid=Date.now();const nid=()=>"i"+(uid++).toString(36);

const SRC={fix:"Cantidad fija",ton:"Toneladas del período",min:"Mínimos (lo que falta al mínimo)"};
const GRP={A:"Contrato base",B:"Adendas"};
const KPI=[["op","KPI operacional"],["mo","Mano de obra"],["eq","Equipos"],["he","Herramientas"],["flp","FLP"],["sig","SIGMEL"],["d3","3D"],["lab","Cumplimiento laboral"]];
const EV=[["fa","FA"],["mt","MT"],["lti","LTI"],["hpi","HPI"],["nm","Near miss"]];
const RESP=[["mut","Mutualidad"],["f30","F30 - F30-1"],["gr","Gastos reembolsables"],["kpi","Cálculos KPI"],["rea","Cálculo reajuste"],["i3d","Informe 3D"]];
const TOP=["edp","emi","desde","hasta","nom","tc","uf","ctto","oa","po","emp","rut","fis","adc","own","ini","fin","ton","min","reajEdp","ant","mIni","aden","reaj","multAc","multPer"];

/* ---------- example: EDP N°4 Offgrade (Oct–Nov 2026) ---------- */
function sample(){
 const i=(cod,des,un,src,q,pu)=>({id:nid(),cod,des,un,src,q,pu,g:"A"});
 return{edp:"4",emi:"2026-12-03",desde:"2026-10-14",hasta:"2026-11-18",nom:"Offgrade FY 2027",tc:"986,0689285714285",uf:"38.500",
  ctto:"",oa:"",po:"",emp:"ULOG Soluciones Logisticas Integrales Ltda.",rut:"96.712.570-9",fis:"100",adc:"Daniel Coca",own:"Francisco Hernandez",
  ini:"2026-10-14",fin:"2026-11-20",ton:"11.599,97",min:"13.445",
  it:[i("A.1","Arriendo SET RT","SET","fix","1","100.000"),
   i("A.2","Recepción bateas","TON","ton","","4,2"),
   i("A.3","Mínimos recepción","TON","min","","4,2"),
   i("A.4","Homogenización","TON","ton","","3,5"),
   i("A.5","Humectación","TON","ton","","4,25"),
   i("A.6","M3","M3","fix","336","17"),
   i("A.7","Almacenaje","TON","ton","","4"),
   i("A.8","Sellado","TURNO","fix","18","750"),
   i("A.9","Despacho RT","TON","ton","","4,15"),
   i("A.11","Transporte RT CAI-TPM","VIAJE","fix","446","520"),
   i("A.14","Activación de embarque noviembre","EMB","fix","1","60.000"),
   i("A.16","Almacenaje stock remanente – Ciclo 20.10 al 20.11.2026","TON","fix","120,05","4"),
   i("A.17","Almacenaje 5° lote – Recepción parcial 08.11 al 12.11.2026","TON","fix","3.187,7","4")],
  reajEdp:"0",ant:"0",mIni:"",aden:"0",reaj:"0",multAc:"0",multPer:"0",
  kpi:{op:"100",mo:"80,09",eq:"95",he:"80,75",flp:"100",sig:"90",d3:"0",lab:"100"},
  ev:{fa:"0",mt:"0",lti:"0",hpi:"0",nm:"0"},resp:{}};
}
// "Limpiar todo": everything blank except the contractor's own name and RUT.
function blank(){
 const b={};TOP.forEach(k=>b[k]="");
 b.emp=st&&st.emp||"";b.rut=st&&st.rut||"";b.emi=ISO(new Date());
 b.it=[{id:nid(),cod:"A.1",des:"",un:"",src:"fix",q:"",pu:"",g:"A"}];b.kpi={};b.ev={};b.resp={};
 return b;
}
let st;
try{st=JSON.parse(localStorage.getItem(STORE)||"null")}catch(e){st=null}
if(!st||!Array.isArray(st.it))st=sample();
st.kpi=st.kpi||{};st.ev=st.ev||{};st.resp=st.resp||{};
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(st))}catch(e){}};

/* ---------- calculation ---------- */
function calc(){
 const T=num(st.ton),M=num(st.min);
 const falt=ok(T)&&ok(M)?Math.max(0,Math.round((M-T)*1000)/1000):null;
 const items=st.it.map(x=>{const q=x.src==="ton"?T:x.src==="min"?falt:num(x.q),pu=num(x.pu);
  return{x,q:ok(q)?q:null,pu:ok(pu)?pu:null,m:ok(q)&&ok(pu)?q*pu:null}});
 const sum=g=>items.filter(r=>(r.x.g||"A")===g).reduce((a,r)=>a+(r.m||0),0);
 const netA=sum("A"),netB=sum("B"),net=netA+netB;
 const reajEdp=num(st.reajEdp)||0,tot=net+reajEdp,ant=num(st.ant)||0,acum=ant+tot;
 const tc=num(st.tc),hasTc=ok(tc)&&tc>0;
 const clp=hasTc?Math.round(tot*tc):null,iva=clp!=null?Math.round(clp*.19):null,fact=clp!=null?clp+iva:null;
 const mIniN=num(st.mIni),mIni=ok(mIniN)?mIniN:tot,aden=num(st.aden)||0,reaj=num(st.reaj)||0;
 const ctTot=mIni+aden+reaj,saldo=ctTot-acum,multAc=num(st.multAc)||0,multPer=num(st.multPer)||0;
 return{T,M,falt,items,netA,netB,net,reajEdp,tot,ant,acum,tc,hasTc,clp,iva,fact,mIni,mIniAuto:!ok(mIniN),aden,reaj,ctTot,saldo,multAc,multPer,
  pMult:ctTot>0?multAc/ctTot:null};
}
function months(a,b){if(!fD(a)||!fD(b))return null;const d=(new Date(b)-new Date(a))/864e5;return d<0?null:Math.max(1,Math.round(d/30.44))}

/* ---------- amount in words (Spanish), for "Son:" ---------- */
const UN=["","uno","dos","tres","cuatro","cinco","seis","siete","ocho","nueve","diez","once","doce","trece","catorce","quince","dieciséis","diecisiete","dieciocho","diecinueve",
 "veinte","veintiuno","veintidós","veintitrés","veinticuatro","veinticinco","veintiséis","veintisiete","veintiocho","veintinueve"];
const DE=["","","","treinta","cuarenta","cincuenta","sesenta","setenta","ochenta","noventa"];
const CE=["","ciento","doscientos","trescientos","cuatrocientos","quinientos","seiscientos","setecientos","ochocientos","novecientos"];
function w999(n){if(!n)return"";if(n===100)return"cien";const c=Math.floor(n/100),r=n%100;
 const t=r<30?UN[r]:DE[Math.floor(r/10)]+(r%10?" y "+UN[r%10]:"");return[CE[c],t].filter(Boolean).join(" ")}
const apoc=s=>s.replace(/veintiuno$/,"veintiún").replace(/uno$/,"un");
function w6(n){const m=Math.floor(n/1000),u=n%1000;return[m?(m===1?"mil":apoc(w999(m))+" mil"):"",w999(u)].filter(Boolean).join(" ")}
function letras(n){n=Math.round(Math.abs(n));if(!n)return"Cero pesos";
 const mi=Math.floor(n/1e6),r=n%1e6;
 let s=[mi?(mi===1?"un millón":apoc(w6(mi))+" millones"):"",w6(r)].filter(Boolean).join(" ");
 s+=(mi&&!r?" de pesos":" pesos");return s[0].toUpperCase()+s.slice(1)}

/* ---------- inputs ---------- */
function fillTop(){
 document.querySelectorAll("[data-k]").forEach(i=>i.value=st[i.dataset.k]??"");
 document.querySelectorAll("[data-kpi]").forEach(i=>i.value=st.kpi[i.dataset.kpi]??"");
 document.querySelectorAll("[data-ev]").forEach(i=>i.value=st.ev[i.dataset.ev]??"");
 document.querySelectorAll("[data-resp]").forEach(i=>i.checked=!!st.resp[i.dataset.resp]);
}
const X=`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
function renderIt(){
 $("itList").innerHTML=st.it.map((x,n)=>{const lk=x.src!=="fix";return `<div class="it${lk?" lk":""}" data-id="${x.id}">
  <div class="it-h"><input type="text" class="cod" data-f="cod" value="${esc(x.cod)}" placeholder="A.${n+1}" aria-label="Ítem">
   <input type="text" class="des" data-f="des" value="${esc(x.des)}" placeholder="Descripción de la partida" aria-label="Descripción de la partida">
   <button class="ib" type="button" data-del aria-label="Quitar partida ${esc(x.cod||n+1)}">${X}</button></div>
  <div class="g2">
   <label class="f">Cantidad de<select data-f="src">${Object.entries(SRC).map(([k,v])=>`<option value="${k}"${x.src===k?" selected":""}>${v}</option>`).join("")}</select></label>
   <label class="f">Cantidad<input type="text" data-f="q" inputmode="decimal" value="${esc(x.q)}"${lk?" readonly":""}></label>
   <label class="f">Unidad<input type="text" data-f="un" list="unidades" value="${esc(x.un)}" placeholder="TON"></label>
   <label class="f">Precio unit. (USD)<input type="text" data-f="pu" inputmode="decimal" value="${esc(x.pu)}"></label>
  </div>
  <div class="it-f"><select data-f="g" aria-label="Grupo">${Object.entries(GRP).map(([k,v])=>`<option value="${k}"${(x.g||"A")===k?" selected":""}>${v}</option>`).join("")}</select><b data-m></b></div>
 </div>`}).join("");
 refresh();
}

/* ---------- output ---------- */
let raf=0;
function refresh(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;draw()})}
function draw(){
 const R=calc();
 // per-item: linked quantities and amount
 R.items.forEach(r=>{const el=document.querySelector(`.it[data-id="${r.x.id}"]`);if(!el)return;
  if(r.x.src!=="fix"){const q=el.querySelector("[data-f=q]");q.value=r.q!=null?fQ(r.q):"";q.placeholder=r.x.src==="ton"?"faltan las toneladas":"falta el mínimo"}
  const b=el.querySelector("[data-m]");
  if(r.m!=null){b.className="";b.textContent=fUSD(r.m)}else{b.className="no";b.textContent=r.pu==null?"Falta el precio":"Falta la cantidad"}});
 $("minH").textContent=R.falt!=null?`Mínimos a cobrar: ${fQ(R.falt)} t.`:"";
 const mo=months(st.ini,st.fin);$("durH").textContent=mo?`Duración del contrato: ${mo} ${mo===1?"mes":"meses"}.`:"";
 const mi=document.querySelector('[data-k="mIni"]');mi.placeholder="este EDP";

 // tiles
 $("res").innerHTML=`<div class="main"><small>Total a facturar (con IVA)</small><b>${fCLP(R.fact)}</b></div>
  <div><small>Valor EDP neto (CLP)</small><b>${fCLP(R.clp)}</b></div>
  <div><small>IVA 19 %</small><b>${fCLP(R.iva)}</b></div>
  <div><small>Monto EDP (USD)</small><b>${fUSD(R.tot)}</b></div>
  <div><small>Tipo de cambio</small><b>${R.hasTc?fmt(R.tc,2):"—"}</b></div>`;
 $("son").innerHTML=R.fact!=null?`Son: <b>${esc(letras(R.fact))}</b>`:"";
 const miss=[];
 if(!R.hasTc)miss.push("Ingresa el tipo de cambio para ver los montos en pesos.");
 R.items.forEach((r,n)=>{if(r.m==null&&(r.x.des||r.x.pu||r.x.q))miss.push(`A la partida ${r.x.cod||n+1} le falta ${r.pu==null?"el precio":"la cantidad"}.`)});
 $("eR").textContent=miss.slice(0,3).join(" ");

 // itemized table
 let h=`<tr><th>Ítem</th><th>Descripción</th><th>Un</th><th class="n">Cantidad</th><th class="n">P. unit. (USD)</th><th class="n">Monto (USD)</th></tr>`;
 ["A","B"].forEach(g=>{const rows=R.items.filter(r=>(r.x.g||"A")===g);if(!rows.length)return;
  h+=`<tr class="gr"><td>${g}</td><td colspan="5">${GRP[g]}</td></tr>`;
  rows.forEach(r=>{h+=`<tr><td>${esc(r.x.cod)}</td><td class="d">${esc(r.x.des)}</td><td>${esc(r.x.un)}</td>
   <td class="n${r.x.src!=="fix"?" lk":""}"${r.x.src!=="fix"?` title="${SRC[r.x.src]}"`:""}>${fQ(r.q)}</td><td class="n">${r.pu!=null?fmt(r.pu,2):"—"}</td><td class="n${r.m==null?" no":""}">${r.m!=null?fmt(r.m,2):"—"}</td></tr>`})});
 h+=`<tr class="tot"><td colspan="5">Valores totales</td><td class="n">${fmt(R.net,2)}</td></tr>`;
 $("tIt").innerHTML=h;

 // amounts summary (same rows as the Portada)
 $("tMon").innerHTML=`<tr><th></th><th>Moneda</th><th class="n">Neto</th><th class="n">Reajuste</th><th class="n">Total</th></tr>
  <tr><td>Monto EDP actual</td><td>USD</td><td class="n">${fmt(R.net,2)}</td><td class="n">${fmt(R.reajEdp,2)}</td><td class="n"><b>${fmt(R.tot,2)}</b></td></tr>
  <tr><td>Monto acumulado anterior</td><td>USD</td><td class="n">${fmt(R.ant,2)}</td><td class="n">0,00</td><td class="n">${fmt(R.ant,2)}</td></tr>
  <tr class="tot"><td>Monto acumulado a la fecha</td><td>USD</td><td class="n">${fmt(R.ant+R.net,2)}</td><td class="n">${fmt(R.reajEdp,2)}</td><td class="n">${fmt(R.acum,2)}</td></tr>
  <tr><td>Valor total EDP actual</td><td>CLP</td><td></td><td></td><td class="n">${fCLP(R.clp)}</td></tr>
  <tr><td>IVA 19 %</td><td>CLP</td><td></td><td></td><td class="n">${fCLP(R.iva)}</td></tr>
  <tr class="tot big"><td>Total a facturar</td><td>CLP</td><td></td><td></td><td class="n">${fCLP(R.fact)}</td></tr>`;

 // contract summary
 const ct=[["1. Fecha inicio del contrato",fD(st.ini)||"—"],["2. Fecha término del contrato",fD(st.fin)||"—"],["3. Duración del contrato (meses)",mo??"—"],
  ["4. Avance físico",ok(num(st.fis))?fP(num(st.fis)):"—"],["7. Monto inicial contrato",fUSD(R.mIni)+(R.mIniAuto?" (este EDP)":"")],["8. Adendas",fUSD(R.aden)],["9. Reajustes",fUSD(R.reaj)],
  ["10. Monto total contrato",fUSD(R.ctTot),1],["11. Consumo total a la fecha",fUSD(R.acum)],["12. Saldo actual",fUSD(R.saldo),1],
  ["Multas acumuladas del contrato",fUSD(R.multAc)],["Multa del presente período",fUSD(R.multPer)],["% multas",R.pMult!=null?fP(R.pMult*100):"—"]];
 $("tCt").innerHTML=ct.map(([a,b,t])=>`<tr${t?' class="tot"':""}><td>${a}</td><td class="n">${esc(b)}</td></tr>`).join("");

 // KPIs and events
 $("ind").innerHTML=KPI.map(([k,l])=>{const v=num(st.kpi[k]);return `<div><small>${l}</small><b>${ok(v)?fP(v):"—"}</b></div>`}).join("")+
  EV.map(([k,l])=>{const v=num(st.ev[k]);return `<div${ok(v)&&v>0?' class="bad"':""}><small>${l}</small><b>${ok(v)?fmt(v):"—"}</b></div>`}).join("");
}

/* ---------- events ---------- */
document.addEventListener("input",e=>{const t=e.target;
 if(t.dataset.k){st[t.dataset.k]=t.value;save();refresh();return}
 if(t.dataset.kpi){st.kpi[t.dataset.kpi]=t.value;save();refresh();return}
 if(t.dataset.ev){st.ev[t.dataset.ev]=t.value;save();refresh();return}
 const box=t.closest(".it");
 if(box&&t.dataset.f&&t.tagName!=="SELECT"){const x=st.it.find(i=>i.id===box.dataset.id);if(!x||t.readOnly)return;x[t.dataset.f]=t.value;save();refresh()}
});
document.addEventListener("change",e=>{const t=e.target;
 if(t.dataset.resp){st.resp[t.dataset.resp]=t.checked;save();return}
 const box=t.closest(".it");if(!box||t.tagName!=="SELECT")return;
 const x=st.it.find(i=>i.id===box.dataset.id);if(!x)return;x[t.dataset.f]=t.value;
 if(t.dataset.f==="src"){if(t.value!=="fix")x.q="";if(t.value!=="fix"&&!x.un)x.un="TON";save();renderIt();return}
 save();refresh();
});
$("itList").addEventListener("click",e=>{const b=e.target.closest("[data-del]");if(!b)return;
 const id=b.closest(".it").dataset.id;st.it=st.it.filter(i=>i.id!==id);save();renderIt()});
$("addIt").addEventListener("click",()=>{
 const last=st.it[st.it.length-1];let cod="A."+(st.it.length+1);
 const m=last&&/^([A-Za-z]+)\.(\d+)$/.exec(last.cod||"");if(m)cod=`${m[1]}.${+m[2]+1}`;
 st.it.push({id:nid(),cod,des:"",un:"",src:"fix",q:"",pu:"",g:last?last.g||"A":"A"});save();renderIt();
 const els=document.querySelectorAll(".it .des");els[els.length-1].focus();
});

/* ---------- clear / example ---------- */
let rstMode="";
function askReset(mode){rstMode=mode;
 $("rdT").textContent=mode==="clear"?"¿Limpiar todo?":"¿Cargar el ejemplo?";
 $("rdP").textContent=mode==="clear"?"Se borran los datos, las partidas, los montos y los indicadores en este equipo. Se conservan el nombre y RUT de la empresa contratista.":"Se reemplaza lo que tienes por el ejemplo del EDP N°4 Offgrade. Lo que ingresaste en este equipo se pierde.";
 $("rdYes").textContent=mode==="clear"?"Limpiar todo":"Cargar ejemplo";$("rstDlg").showModal()}
document.querySelectorAll("[data-clear]").forEach(b=>b.addEventListener("click",()=>askReset("clear")));
$("reset").addEventListener("click",()=>askReset("sample"));
$("rdNo").addEventListener("click",()=>$("rstDlg").close());
$("rdYes").addEventListener("click",()=>{st=rstMode==="clear"?blank():sample();save();$("rstDlg").close();$("mR").textContent="";fillTop();renderIt();window.scrollTo({top:0})});

/* ---------- copy summary ---------- */
function summary(){const R=calc();
 const L=[`Estado de pago N°${st.edp||"-"}${st.nom?" – "+st.nom:""}`,st.desde||st.hasta?`Período: ${fD(st.desde)} al ${fD(st.hasta)}`:"",""];
 R.items.forEach(r=>{if(r.m!=null)L.push(`${r.x.cod} ${r.x.des}: ${fQ(r.q)} ${r.x.un} × ${fmt(r.pu,2)} = US$ ${fmt(r.m,2)}`)});
 L.push("",`Monto EDP: US$ ${fmt(R.tot,2)}`);
 if(R.hasTc)L.push(`Tipo de cambio: ${fmt(R.tc,2)}`,`Valor EDP neto: ${fCLP(R.clp)}`,`IVA 19%: ${fCLP(R.iva)}`,`Total a facturar: ${fCLP(R.fact)}`);
 return L.filter((l,i,a)=>!(l===""&&a[i-1]==="")).join("\n").trim();
}
async function copyText(t){
 try{await navigator.clipboard.writeText(t);return true}catch(e){}
 try{const a=document.createElement("textarea");a.value=t;a.style.position="fixed";a.style.opacity="0";document.body.appendChild(a);a.select();const r=document.execCommand("copy");a.remove();return r}catch(e){return false}
}
$("copy").addEventListener("click",async()=>{$("mR").textContent=await copyText(summary())?"Resumen copiado. Pégalo en WhatsApp o en un correo.":"No se pudo copiar el resumen."});

/* ---------- Excel (.xlsx) with formulas ---------- */
const xe=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"");
const colL=n=>{let s="";n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
// styles: 1 title, 2 header, 3 bold, 4 number 2 dec, 5 USD, 6 USD bold, 7 CLP, 8 CLP bold, 9 %, 10 text, 11 exchange rate, 12 bold band, 13 integer
function sheetXml(rows,widths,merges=[]){
 const r=rows.map((cells,ri)=>`<row r="${ri+1}">${cells.map((c,ci)=>{if(c==null)return"";const ref=colL(ci)+(ri+1);
  const o=typeof c==="object"?c:{v:c};const s=o.s?` s="${o.s}"`:"";
  if(o.f)return `<c r="${ref}"${s}><f>${xe(o.f)}</f>${typeof o.v==="number"&&isFinite(o.v)?`<v>${o.v}</v>`:""}</c>`;
  if(o.v===""||o.v==null)return o.s?`<c r="${ref}"${s}/>`:"";
  return typeof o.v==="number"?`<c r="${ref}"${s}><v>${o.v}</v></c>`:`<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(o.v)}</t></is></c>`}).join("")}</row>`).join("");
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${r}</sheetData>${merges.length?`<mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join("")}</mergeCells>`:""}</worksheet>`;
}
const STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="4"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0"/><numFmt numFmtId="165" formatCode="#,##0.00"/><numFmt numFmtId="166" formatCode="#,##0.0000"/><numFmt numFmtId="167" formatCode="&quot;US$ &quot;#,##0.00"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FF1F4E79"/><name val="Calibri"/></font></fonts>
<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFBDD7EE"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFC9D3DC"/></left><right style="thin"><color rgb="FFC9D3DC"/></right><top style="thin"><color rgb="FFC9D3DC"/></top><bottom style="thin"><color rgb="FFC9D3DC"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="14"><xf/>
<xf fontId="3" applyFont="1"/>
<xf fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"><alignment wrapText="1" vertical="center"/></xf>
<xf fontId="1" applyFont="1"/>
<xf numFmtId="165" borderId="1" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="167" borderId="1" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="167" fontId="1" fillId="4" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="164" borderId="1" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="164" fontId="1" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="10" borderId="1" applyNumberFormat="1" applyBorder="1"/>
<xf borderId="1" applyBorder="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="166" borderId="1" applyNumberFormat="1" applyBorder="1"/>
<xf fontId="1" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="3" borderId="1" applyNumberFormat="1" applyBorder="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
function books(){
 const R=calc(),P=[],R_={},per=`${fD(st.desde)} al ${fD(st.hasta)}`;
 const push=(row,key)=>{P.push(row);if(key)R_[key]=P.length};
 const L=(t,v,s=10,key)=>push([{v:t,s:3},v==null||v===""?{v:"",s:10}:typeof v==="object"?v:{v,s}],key);
 // Portada, part 1 (fixed rows, so the itemized sheet can point at the tonnage cells)
 push([{v:"ESTADO DE PAGO",s:1}]);push([]);
 L("N° EDP",ok(num(st.edp))?{v:num(st.edp),s:13}:st.edp);L("Fecha emisión EDP",fD(st.emi));L("Período",per);L("Nombre del contrato",st.nom);
 L("N° contrato",st.ctto);L("N° OA",st.oa);L("N° PO",st.po);L("Empresa contratista",st.emp);L("RUT",st.rut);
 L("ADC contratista",st.adc);L("Contract owner",st.own);
 L("T/C USD",R.hasTc?{v:R.tc,s:11}:"",10,"tc");L("T/C UF",ok(num(st.uf))?{v:num(st.uf),s:7}:"");
 push([]);push([{v:"TONELADAS DEL PERÍODO",s:2},{v:"",s:2}]);
 L("Toneladas recibidas",ok(R.T)?{v:R.T,s:4}:{v:0,s:4},10,"ton");
 L("Mínimo garantizado (t)",ok(R.M)?{v:R.M,s:4}:{v:0,s:4},10,"min");
 push([{v:"Mínimos a cobrar (t)",s:3},{f:`MAX(0,B${R_.min}-B${R_.ton})`,v:R.falt??0,s:4}]);
 push([]);
 // Avance itemizado
 const A=[[{v:"AVANCE POR ITEMIZADO",s:1}],[],[{v:"Nombre del contrato",s:3},st.nom],[{v:"Estado de pago N°",s:3},st.edp],[{v:"Período",s:3},per],[],
  ["ITEM","DESCRIPCIÓN DE LA ACTIVIDAD (partidas del contrato)","UN","CANTIDAD","PRECIO UNITARIO (USD)","MONTO (USD)","CANTIDAD DE"].map(v=>({v,s:2}))];
 const first=A.length+1;
 ["A","B"].forEach(g=>{const rows=R.items.filter(r=>(r.x.g||"A")===g);if(!rows.length)return;
  A.push([{v:g,s:12},{v:GRP[g],s:12},{v:"",s:12},{v:"",s:12},{v:"",s:12},{v:"",s:12},{v:"",s:12}]);
  rows.forEach(r=>{const n=A.length+1;
   const q=r.x.src==="ton"?{f:`Portada!$B$${R_.ton}`,v:r.q??0,s:4}:r.x.src==="min"?{f:`MAX(0,Portada!$B$${R_.min}-Portada!$B$${R_.ton})`,v:r.q??0,s:4}:{v:r.q??0,s:4};
   A.push([{v:r.x.cod,s:10},{v:r.x.des,s:10},{v:r.x.un,s:10},q,{v:r.pu??0,s:5},{f:`D${n}*E${n}`,v:r.m??0,s:5},{v:r.x.src==="fix"?"":SRC[r.x.src],s:10}])})});
 const last=A.length;A.push([{v:"VALORES TOTALES",s:12},{v:"",s:12},{v:"",s:12},{v:"",s:12},{v:"",s:12},last>=first?{f:`SUM(F${first}:F${last})`,v:R.net,s:6}:{v:0,s:6},{v:"",s:12}]);
 const avTot=A.length;
 // Portada, part 2: amounts
 push(["","Moneda","Neto","Reajuste","Total"].map(v=>({v,s:2})));
 let n=P.length+1;
 push([{v:"Monto EDP actual",s:3},{v:"USD",s:10},{f:`'Avance Itemizado'!F${avTot}`,v:R.net,s:5},{v:R.reajEdp,s:5},{f:`C${n}+D${n}`,v:R.tot,s:6}],"act");
 n=P.length+1;push([{v:"Monto acumulado anterior",s:3},{v:"USD",s:10},{v:R.ant,s:5},{v:0,s:5},{f:`C${n}+D${n}`,v:R.ant,s:5}],"ant");
 n=P.length+1;push([{v:"Monto acumulado a la fecha",s:3},{v:"USD",s:10},{f:`C${R_.act}+C${R_.ant}`,v:R.ant+R.net,s:5},{f:`D${R_.act}+D${R_.ant}`,v:R.reajEdp,s:5},{f:`C${n}+D${n}`,v:R.acum,s:6}],"acum");
 push([]);
 push([{v:"Valor total EDP actual (CLP)",s:3},"","","",{f:`ROUND(E${R_.act}*B${R_.tc},0)`,v:R.clp??0,s:7}],"clp");
 push([{v:"IVA 19%",s:3},"","","",{f:`ROUND(E${R_.clp}*19%,0)`,v:R.iva??0,s:7}],"iva");
 push([{v:"TOTAL A FACTURAR",s:3},"","","",{f:`E${R_.clp}+E${R_.iva}`,v:R.fact??0,s:8}]);
 push([{v:"Son:",s:3},R.fact!=null?letras(R.fact):""]);
 push([]);push([{v:"RESUMEN DEL CONTRATO",s:2},{v:"",s:2}]);
 const mo=months(st.ini,st.fin);
 L("1. Fecha inicio del contrato",fD(st.ini));L("2. Fecha término del contrato",fD(st.fin));L("3. Duración del contrato (meses)",mo!=null?{v:mo,s:13}:"");
 L("4. Avance físico",ok(num(st.fis))?{v:num(st.fis)/100,s:9}:"");
 L("7. Monto inicial contrato (USD)",R.mIniAuto?{f:`E${R_.act}`,v:R.tot,s:5}:{v:R.mIni,s:5},10,"ini");
 L("8. Adendas (USD)",{v:R.aden,s:5});L("9. Reajustes (USD)",{v:R.reaj,s:5});
 L("10. Monto total contrato (USD)",{f:`SUM(B${R_.ini}:B${R_.ini+2})`,v:R.ctTot,s:6},10,"ctt");
 L("11. Consumo total a la fecha (USD)",{f:`E${R_.acum}`,v:R.acum,s:5},10,"cons");
 L("12. Saldo actual (USD)",{f:`B${R_.ctt}-B${R_.cons}`,v:R.saldo,s:6});
 L("Multas acumuladas del contrato (USD)",{v:R.multAc,s:5},10,"mac");L("Multa presente período (USD)",{v:R.multPer,s:5});
 L("% multas",{f:`IF(B${R_.ctt}=0,0,B${R_.mac}/B${R_.ctt})`,v:R.pMult??0,s:9});
 push([]);push([{v:"INDICADORES DE GESTIÓN",s:2},{v:"",s:2}]);
 KPI.forEach(([k,l])=>{const v=num(st.kpi[k]);L(l,ok(v)?{v:v/100,s:9}:"")});
 EV.forEach(([k,l])=>{const v=num(st.ev[k]);L(l,ok(v)?{v,s:13}:"")});
 push([]);push([{v:"RESPALDOS ADJUNTOS",s:2},{v:"",s:2}]);
 RESP.forEach(([k,l])=>L(l,st.resp[k]?"Sí":"No"));
 return{P,A};
}
function zip(files){
 const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}})();
 const enc=new TextEncoder(),parts=[],cen=[];let off=0;
 const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
 files.forEach(([name,txt])=>{const nb=enc.encode(name),data=enc.encode(txt),crc=CRC(data);
  const lh=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0)]);
  parts.push(lh,nb,data);
  cen.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),...u32(crc),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);
  off+=lh.length+nb.length+data.length});
 const cl=cen.reduce((a,b)=>a+b.length,0);
 const end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(cl),...u32(off),...u16(0)]);
 return new Blob([...parts,...cen,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function xlsx(){
 const {P,A}=books(),ws="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";
 return zip([
  ["[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ws}"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${ws}"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
  ["_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ["xl/workbook.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Portada" sheetId="1" r:id="rId1"/><sheet name="Avance Itemizado" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
  ["xl/_rels/workbook.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
  ["xl/styles.xml",STYLES],
  ["xl/worksheets/sheet1.xml",sheetXml(P,[38,24,18,16,20],["A1:E1"])],
  ["xl/worksheets/sheet2.xml",sheetXml(A,[9,52,9,14,18,18,24],["A1:G1"])]
 ]);
}
function download(){
 try{const b=xlsx();const name=`EDP_${(st.edp||"").replace(/\W+/g,"")||"sin_numero"}_${(st.nom||"").replace(/[^\wáéíóúñÁÉÍÓÚÑ-]+/g,"_").replace(/_+/g,"_").slice(0,50)}.xlsx`.replace(/_\.xlsx$/,".xlsx");
  const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
  $("mR").textContent=`Se descargó ${name}.`}
 catch(e){$("mR").textContent="No se pudo generar el Excel."}
}
$("xls1").addEventListener("click",download);
$("xls2").addEventListener("click",download);

fillTop();renderIt();
