{
/* Propuesta comercial: the proposal letter of the Word format "Formato Propuesta Comercial" (cover box with title,
   date and client; letter; rate tables with navy headers, each followed by its conditions; signature), one part per
   step, saved on the device and printed as a letter-size PDF without logo. The signature and conditions stay for the
   next proposal. */
const NAMES=["Portada","Tarifas","Condiciones","Firma","Enviar"];
const LAST=NAMES.length-1,KEY="propuesta-v1",SIGN="propuesta-firma";
const MESES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const INTRO="Junto con saludar, se adjunta la siguiente propuesta de servicios para la operación:";
const TXT=["ofi","tit","ope","fecha","ciu","cli","sal","con","intro","desp","fNom","fCar","fEmp","fTel","fMail"];
const SIGN_K=["desp","fNom","fCar","fEmp","fTel","fMail"];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const today=()=>{const d=new Date();return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`};
const dmy=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||"")?iso.slice(8,10)+"-"+iso.slice(5,7)+"-"+iso.slice(0,4):(iso||"");
const longDate=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||"")?`${iso.slice(8,10)} de ${MESES[+iso.slice(5,7)-1]} de ${iso.slice(0,4)}`:"";
const num=v=>{const s=String(v??"").trim().replace(/\s/g,"");if(!s)return null;
 // 1.300,00 / 1300,5 / 1300.50 → number; anything else (like "A convenir") stays as text
 const t=/,/.test(s)?s.replace(/\./g,"").replace(",","."):(/^\d{1,3}(\.\d{3})+$/.test(s)?s.replace(/\./g,""):s);return /^-?\d+(\.\d+)?$/.test(t)?+t:NaN};
const rate=v=>{const n=num(v);return n==null?"":isNaN(n)?String(v).trim():n.toLocaleString("es-CL",{minimumFractionDigits:2,maximumFractionDigits:2})};
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const lines=t=>String(t||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean);

/* conditions taken from the Word, without client data (general wording only) */
const TPL={
 log:[
  {t:"Servicio logístico incluye:",k:"v",p:["Todas nuestras tarifas están expresadas en dólares de los EE. UU.","Para efectos del pago en pesos chilenos, el tipo de cambio considerado será el del dólar observado el día que se emite o indica en la proforma del servicio.","Tratándose del desembarque, estos servicios incluyen el plazo del tiempo de ocupación de la nave y las veinticuatro (24) horas siguientes al momento en que se complete el desamarre de la nave.","Favor indicar a quién se deberá facturar cada uno de los servicios cotizados.","Esta cotización expira dentro de 30 días desde la fecha de emisión, por lo que agradeceremos confirmar su aceptación indicando el detalle de naves y naviera involucrada y un programa tentativo de fechas de embarque o descarga, para así mantener la cotización válida para todo el proyecto; de lo contrario, una vez expirado el plazo se debe volver a cotizar.","Todas nuestras tarifas son más IVA."]},
  {t:"Servicio logístico no incluye:",k:"v",p:["Providencia en caso de ser necesario.","Almacenes."]},
  {t:"Nota:",k:"v",p:["Para validar esta cotización deberán enviar la siguiente información antes del arribo de la nave; de lo contrario se aplicará tarifa de lista, dado que el sistema no discrimina sin los antecedentes aportados por ustedes.","> Nombre de la nave.","> Nombre del cliente a quien facturar.","> Información que permita identificar la carga (B/L, marca, manifiesto, etc.)."]}],
 mar:[
  {t:"Términos y condiciones:",k:"v",p:["Flete marítimo sujeto a GRI.","Sujeto a cargos en destino y a disponibilidad de equipos y espacios de la nave.","Sujeto a penalidades por cancelación de booking, no show fee, entre otros.","El cliente es responsable de cumplir con las leyes locales y la limitación de peso.","Tarifa sujeta a los recargos vigentes al momento de embarcar."]},
  {t:"",k:"p",p:["No nos hacemos responsables por la calidad de la carga en origen ni en destino.","No se incluye cualquier costo adicional que no haya sido incluido explícitamente como parte del alcance del servicio.","No nos hacemos responsables por ningún tipo de costo que pudiera generarse producto de retrasos en la obtención de permisos o documentación requerida. El servicio no incluye en origen ni en destino trámite aduanero, seguro de transporte, impuestos, almacenamiento ni cualquier otro gasto no mencionado expresamente en esta oferta."]},
  {t:"Condiciones:",k:"v",p:["Tarifas para carga general no IMO y sin sobredimensión ni sobrepeso.","Tarifas sujetas a disponibilidad de equipos y espacios.","Tarifas no incluyen seguro a la carga.","Tarifa no incluye emisión de EUR1/COO.","Tarifas no incluyen cobro VGM / SOLAS.","Tarifa no incluye DTHC ni recargos en destino.","Tarifas no incluyen demurrage o detention ni gastos en puerto como inspecciones o scanners.","Tarifas no incluyen garantización de contenedores o comodato.","Valores no incluyen gastos aduaneros, aforos físicos o documentales y/o de internación.","Tarifa no incluye carga/descarga ni Gate In/Out.","La información sobre el tiempo de tránsito y el routing es solo una estimación al momento de elaborar la propuesta y podría sufrir variaciones.","Es responsabilidad del cliente respetar las restricciones de peso.","La tarifa será cobrada en USD al valor del día."]}]
};
const tplSecs=(k,at)=>TPL[k].map(s=>({t:s.t,k:s.k,at,p:s.p.join("\n")}));
const newTable=()=>({t:"",rows:[{}]});

const BLANK=()=>{const o={step:0,tbls:[newTable()],secs:tplSecs("log",0)};for(const k of TXT)o[k]="";o.tit="Propuesta de Servicios";o.fecha=today();o.sal="Estimado(a)";o.intro=INTRO;o.desp="Saluda atentamente,";return o};
let st=BLANK();
try{const raw=localStorage.getItem(KEY);if(raw){st={...BLANK(),...JSON.parse(raw)};if(!Array.isArray(st.tbls)||!st.tbls.length)st.tbls=[newTable()];if(!Array.isArray(st.secs))st.secs=[]}
 else{const sg=JSON.parse(localStorage.getItem(SIGN)||"null");if(sg)for(const k of SIGN_K)if(sg[k])st[k]=sg[k]}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));const sg={};for(const k of SIGN_K)sg[k]=st[k];localStorage.setItem(SIGN,JSON.stringify(sg));return true}catch(e){return false}}

/* ---------- rate tables ---------- */
const mv=(kind,i,n,extra="")=>`<div class="mv"><button type="button" data-up="${kind}" data-i="${i}"${extra} aria-label="Subir"${i===0?" disabled":""}>↑</button><button type="button" data-dn="${kind}" data-i="${i}"${extra} aria-label="Bajar"${i===n-1?" disabled":""}>↓</button></div>`;
function renderT(){
 $("tbls").innerHTML=st.tbls.map((t,i)=>`<div class="tbl"><h3>Tabla de tarifas ${i+1}</h3>${st.tbls.length>1?`<button class="rm" type="button" data-rmt="${i}" aria-label="Quitar la tabla ${i+1}">×</button>`:""}
  <label class="f"><span>Título de la tabla <span class="req">*</span></span><input type="text" data-ti="${i}" value="${esc(t.t)}" autocomplete="off" placeholder="Ej.: Operación Logística // Valparaíso"></label>
  <div class="items">${t.rows.map((r,j)=>{const a=k=>`data-ti="${i}" data-ri="${j}" data-k="${k}"`;
   return `<div class="item"><span class="no">${j+1}</span><div class="flds">
   <label class="w">Servicio<input type="text" ${a("s")} value="${esc(r.s)}" autocomplete="off" placeholder="Ej.: Retiro de contenedor vacío"></label>
   <label class="w">Detalle <span class="opt">(opcional, una línea por punto)</span><textarea ${a("d")} rows="2">${esc(r.d)}</textarea></label>
   <label>Tarifa<input type="text" ${a("v")} value="${esc(r.v)}" inputmode="decimal" autocomplete="off" placeholder="0,00"></label>
   <label>Unidad<input type="text" ${a("u")} value="${esc(r.u)}" list="dlUni" autocomplete="off" placeholder="USD/Viaje"></label>
   </div><div class="side"><button class="rm" type="button" data-rmr="${i}" data-ri="${j}" aria-label="Quitar el servicio ${j+1}">×</button>${t.rows.length>1?mv("r",j,t.rows.length,` data-ti="${i}"`):""}</div></div>`}).join("")}</div>
  <button class="add" type="button" data-addr="${i}">+ Agregar servicio</button>
  ${st.tbls.length>1?mv("t",i,st.tbls.length):""}</div>`).join("");
}
/* ---------- conditions ---------- */
const atLabel=a=>{const t=st.tbls[a];return `Bajo la tabla ${a+1}${t&&t.t.trim()?": "+t.t.trim():""}`};
const atOf=s=>s.at>=0&&s.at<st.tbls.length?s.at:-1;
function renderS(){
 $("secs").innerHTML=st.secs.map((s,i)=>`<div class="sec"><h3>Sección ${i+1}</h3><button class="rm" type="button" data-rms="${i}" aria-label="Quitar la sección ${i+1}">×</button>
  <label class="f">Título <span class="opt">(puede ir vacío)</span><input type="text" data-si="${i}" data-k="t" value="${esc(s.t)}" autocomplete="off" placeholder="Ej.: Servicio logístico incluye:"></label>
  <div class="g2 keep"><label class="f">Dónde va<select data-si="${i}" data-k="at">${st.tbls.map((_,a)=>`<option value="${a}"${atOf(s)===a?" selected":""}>${esc(atLabel(a))}</option>`).join("")}<option value="-1"${atOf(s)===-1?" selected":""}>Al final, antes de la firma</option></select></label>
  <label class="f">Formato<select data-si="${i}" data-k="k"><option value="v"${s.k!=="p"?" selected":""}>Con viñetas</option><option value="p"${s.k==="p"?" selected":""}>Párrafos</option></select></label></div>
  <label class="f">Puntos <span class="opt">(uno por línea; con &gt; al inicio queda como sub-punto)</span><textarea data-si="${i}" data-k="p" rows="6">${esc(s.p)}</textarea></label>
  ${st.secs.length>1?mv("s",i,st.secs.length):""}</div>`).join("");
}
function fill(){for(const k of TXT)$(k).value=st[k]||"";renderT();renderS()}

/* ---------- steps ---------- */
const steps=[...document.querySelectorAll(".step")];
$("dots").innerHTML=NAMES.map((n,i)=>`<li><button type="button" data-go="${i}" aria-label="Paso ${i+1}: ${n}">${i+1}</button>${n}</li>`).join("");
const miss=m=>m.length?"Falta: "+m.join(", ")+".":"";
const filled=r=>["s","d","v","u"].some(k=>String(r[k]||"").trim());
function valid(i){
 if(i===0){const m=[];if(!st.tit.trim())m.push("título");if(!st.fecha)m.push("fecha");if(!st.cli.trim())m.push("cliente");return miss(m)}
 if(i===1){let any=false;
  for(let a=0;a<st.tbls.length;a++){const t=st.tbls[a],rows=t.rows.filter(filled);if(!rows.length)continue;any=true;
   if(!t.t.trim())return `Tabla ${a+1}: falta el título.`;
   for(let j=0;j<t.rows.length;j++){const r=t.rows[j];if(!filled(r))continue;const m=[];if(!String(r.s||"").trim())m.push("servicio");if(!String(r.v||"").trim())m.push("tarifa");if(!String(r.u||"").trim())m.push("unidad");
    if(m.length)return `Tabla ${a+1}, servicio ${j+1}: falta ${m.join(", ")}.`}}
  return any?"":"Agrega al menos un servicio con su tarifa y unidad."}
 if(i===3)return st.fNom.trim()?"":"Falta: nombre de quien firma.";
 return "";
}
const reached=()=>{let r=0;while(r<LAST&&!valid(r))r++;return r};
function go(i,dir){
 st.step=i;save();
 steps.forEach((s,j)=>{s.classList.toggle("on",j===i);if(j===i)s.style.setProperty("--from",(dir<0?-40:40)+"px")});
 const r=reached();
 document.querySelectorAll("#dots li").forEach((li,j)=>{li.classList.toggle("on",j===i);li.classList.toggle("done",j!==i&&j<r);li.querySelector("button").setAttribute("aria-current",j===i?"step":"false")});
 $("prev").disabled=i===0;$("nav").classList.toggle("last",i===LAST);
 $("next").textContent=i===LAST-1?"Revisar y enviar →":"Siguiente →";
 steps.forEach((_,j)=>{const e=$("e"+j);if(e)e.textContent=""});
 if(i===2)renderS();   // the "Dónde va" list follows the table titles
 if(i===LAST)summary();
 window.scrollTo({top:0,behavior:calm?"auto":"smooth"});
}
function tryNext(){
 const i=st.step,m=valid(i);if(i>=LAST)return;
 if(m){$("e"+i).textContent=m;const c=steps[i];c.classList.remove("shake");void c.offsetWidth;c.classList.add("shake");return}
 go(i+1,1);
}
$("next").addEventListener("click",tryNext);
$("prev").addEventListener("click",()=>{if(st.step>0)go(st.step-1,-1)});
$("dots").addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(!b)return;const j=+b.dataset.go;if(j<=reached()||j<st.step)go(j,j<st.step?-1:1)});

/* ---------- input ---------- */
function onField(e){
 const t=e.target,er=$("e"+st.step);if(er)er.textContent="";
 if(TXT.includes(t.id)){st[t.id]=t.value;save();return}
 if(t.dataset.ti!=null&&t.dataset.ri!=null&&t.dataset.k){st.tbls[+t.dataset.ti].rows[+t.dataset.ri][t.dataset.k]=t.value;save();return}
 if(t.dataset.ti!=null&&!t.dataset.k){st.tbls[+t.dataset.ti].t=t.value;save();return}
 if(t.dataset.si!=null){const s=st.secs[+t.dataset.si];s[t.dataset.k]=t.dataset.k==="at"?+t.value:t.value;save();return}
}
document.addEventListener("input",onField);
document.addEventListener("change",e=>{
 // a rate is written back as 1.300,00 when the field is left
 const t=e.target;if(t.dataset&&t.dataset.k==="v"&&t.dataset.ri!=null){const n=num(t.value);if(n!=null&&!isNaN(n))t.value=rate(t.value)}
 onField(e)});
const swap=(a,i,j)=>{if(j<0||j>=a.length)return false;[a[i],a[j]]=[a[j],a[i]];return true};
document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(b.id==="addT"){st.tbls.push(newTable());save();renderT();const l=$("tbls").lastElementChild;l.scrollIntoView({behavior:calm?"auto":"smooth",block:"start"});l.querySelector("input").focus({preventScroll:true});return}
 if(d.addr!=null){const t=st.tbls[+d.addr];t.rows.push({});save();renderT();const its=$("tbls").children[+d.addr].querySelectorAll(".item");its[its.length-1].querySelector("input").focus();return}
 if(d.rmt!=null){const k=+d.rmt;st.tbls.splice(k,1);st.secs.forEach(s=>{if(s.at===k)s.at=Math.max(0,k-1);else if(s.at>k)s.at--});save();renderT();return}
 if(d.rmr!=null){const t=st.tbls[+d.rmr];t.rows.splice(+d.ri,1);if(!t.rows.length)t.rows.push({});save();renderT();return}
 if(b.id==="addS"){st.secs.push({t:"",k:"v",at:-1,p:""});save();renderS();const l=$("secs").lastElementChild;l.scrollIntoView({behavior:calm?"auto":"smooth",block:"start"});l.querySelector("input").focus({preventScroll:true});return}
 if(d.tpl){st.secs.push(...tplSecs(d.tpl,st.tbls.length-1));save();renderS();$("msg").textContent="";const n=TPL[d.tpl].length,ch=$("secs").children;ch[ch.length-n].scrollIntoView({behavior:calm?"auto":"smooth",block:"start"});return}
 if(d.rms!=null){st.secs.splice(+d.rms,1);save();renderS();return}
 const up=d.up!=null,dn=d.dn!=null;if(up||dn){const kind=up?d.up:d.dn,i=+d.i,j=i+(up?-1:1);
  if(kind==="t"){if(swap(st.tbls,i,j)){st.secs.forEach(s=>{if(s.at===i)s.at=j;else if(s.at===j)s.at=i});save();renderT()}}
  else if(kind==="r"){if(swap(st.tbls[+d.ti].rows,i,j)){save();renderT()}}
  else if(kind==="s"){if(swap(st.secs,i,j)){save();renderS()}}}
});

/* ---------- summary ---------- */
const usedTables=()=>st.tbls.map((t,i)=>({i,t:t.t.trim(),rows:t.rows.filter(r=>String(r.s||"").trim())})).filter(t=>t.rows.length);
function summary(){
 const T=usedTables(),nS=T.reduce((s,t)=>s+t.rows.length,0),secs=st.secs.filter(s=>lines(s.p).length||s.t.trim());
 const d=[["Cliente",st.cli],["Contacto",st.con||"—"],["Fecha",[st.ciu,longDate(st.fecha)].filter(Boolean).join(", ")],["Encabezado",[st.ofi,st.tit,st.ope].filter(x=>x&&x.trim()).join(" · ")],
  ["Tarifas",`${T.length} tabla${T.length===1?"":"s"} · ${nS} servicio${nS===1?"":"s"}`],["Condiciones",secs.length===1?"1 sección":secs.length?`${secs.length} secciones`:"Sin condiciones"],["Firma",[st.fNom,st.fCar].filter(Boolean).join(" · ")]];
 $("sumDl").innerHTML=d.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join("");
 $("sumT").innerHTML=T.map(t=>`<li><b>${esc(t.t)}</b>${t.rows.map(r=>`<span><i>${esc(r.s)}</i><em>${esc(rate(r.v))} ${esc(r.u||"")}</em></span>`).join("")}</li>`).join("");
 $("msg").textContent="";
}

/* ---------- PDF: letter size, the layout of the Word ---------- */
function buildPdf(){
 const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"letter"});
 const W=d.internal.pageSize.getWidth(),H=d.internal.pageSize.getHeight(),M=19,CW=W-2*M,NAVY=[31,78,120],BLUE=[0,138,216],INK=[28,32,36],MUT=[105,112,118],LN=[190,200,210];
 const TOP=20,BOT=H-22;let y=TOP;
 const ensure=h=>{if(y+h>BOT){d.addPage();y=TOP}};
 const font=(s,sz,c)=>{d.setFont("helvetica",s);d.setFontSize(sz);d.setTextColor(...(c||INK))};
 const LH=sz=>sz*.3528*1.32;   // line height in mm for a font size in pt
 // the PDF font has no ➢ / ’ / “ ”: use the closest it has
 const pt=s=>String(s||"").replace(/[➢►▶]/g,"»").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[★]/g,"*").replace(/≤/g,"<=").replace(/≥/g,">=");

 /* cover box: office, title and operation on the left; date and client on the right */
 const LWd=CW*.58,bx=M+CW*.6,bw=CW*.4,lab=20;
 let ly=y;
 if(st.ofi.trim()){font("bold",10.5,BLUE);d.text(pt(st.ofi.trim()),M,ly+4);ly+=6}
 font("bold",20,INK);const tl=d.splitTextToSize(pt(st.tit.trim()||"Propuesta de Servicios"),LWd);d.text(tl,M,ly+7);ly+=7+(tl.length-1)*LH(20)+2;
 if(st.ope.trim()){font("normal",11.5,MUT);const ol=d.splitTextToSize(pt(st.ope.trim()),LWd);d.text(ol,M,ly+5);ly+=5+(ol.length-1)*LH(11.5)+1}
 font("normal",9.5);const cl=d.splitTextToSize(pt(st.cli.trim()),bw-lab-4);
 const rowsB=[["Fecha",[dmy(st.fecha)]],["Cliente",cl]];let by=y+1;
 d.setDrawColor(...LN);d.setLineWidth(.25);
 for(const[l,v]of rowsB){const h=Math.max(8,v.length*LH(9.5)+4);d.setFillColor(...NAVY);d.rect(bx,by,lab,h,"F");d.rect(bx+lab,by,bw-lab,h,"S");
  font("bold",9,[255,255,255]);d.text(l,bx+2.5,by+h/2+1.1);font("normal",9.5);d.text(v,bx+lab+2.5,by+h/2+1.2-(v.length-1)*LH(9.5)/2);by+=h}
 y=Math.max(ly,by)+4;d.setDrawColor(...BLUE);d.setLineWidth(.7);d.line(M,y,W-M,y);y+=9;

 /* letter */
 font("normal",10);const dl=[st.ciu.trim(),longDate(st.fecha)].filter(Boolean).join(", ");if(dl){d.text(pt(dl),W-M,y,{align:"right"});y+=10}
 const to=[[st.sal,"normal"],[st.con,"bold"],[st.cli,"bold"],["Presente","normal"]].filter(x=>String(x[0]||"").trim());
 for(const[t,s]of to){font(s,10);d.text(pt(t.trim()),M,y);y+=LH(10)}
 y+=4;if(st.intro.trim()){font("normal",10);const il=d.splitTextToSize(pt(st.intro.trim()),CW);ensure(il.length*LH(10));d.text(il,M,y);y+=il.length*LH(10)+4}

 const section=s=>{const P=lines(s.p);if(!P.length&&!s.t.trim())return;
  if(s.t.trim()){font("bold",10.5);const tt=d.splitTextToSize(pt(s.t.trim()),CW);ensure(tt.length*LH(10.5)+LH(10)+2);d.text(tt,M,y+3.5);y+=tt.length*LH(10.5)+2.5}
  for(const raw of P){const sub=/^>\s*/.test(raw),t=pt(raw.replace(/^[>•*\-–]\s*/,""));
   if(s.k==="p"){font("normal",10);const L=d.splitTextToSize(t,CW);ensure(L.length*LH(10)+1);d.text(L,M,y+3.5);y+=L.length*LH(10)+2;continue}
   const ind=sub?13:6,L=(font("normal",9.8),d.splitTextToSize(t,CW-ind));ensure(L.length*LH(9.8)+.5);
   font("bold",9.8);d.text(sub?"»":"•",M+ind-4,y+3.5);font("normal",9.8);d.text(L,M+ind,y+3.5);y+=L.length*LH(9.8)+1}
  y+=4};
 const secsAt=a=>st.secs.filter(s=>atOf(s)===a);

 /* rate tables, each one followed by its sections */
 st.tbls.forEach((t,a)=>{
  const rows=t.rows.filter(r=>String(r.s||"").trim());
  if(rows.length){
   ensure(26);
   const body=rows.map(r=>{const det=lines(r.d);return[{content:pt([r.s.trim(),...det].join("\n")),nS:0,serv:pt(r.s.trim())},rate(r.v),pt(String(r.u||"").trim())]});
   d.autoTable({startY:y,margin:{left:M,right:M,top:TOP,bottom:H-BOT},head:[[pt(t.t.trim()),"Tarifa","Unidad"]],body,theme:"grid",
    styles:{font:"helvetica",fontSize:9.5,cellPadding:{top:2.4,bottom:2.4,left:2.6,right:2.6},textColor:INK,lineColor:LN,lineWidth:.25,valign:"middle",overflow:"linebreak"},
    headStyles:{fillColor:NAVY,textColor:255,fontStyle:"bold",fontSize:10},
    columnStyles:{1:{halign:"right",cellWidth:30},2:{cellWidth:38}},
    didParseCell:h=>{if(h.section==="head"&&h.column.index>0)h.cell.styles.halign=h.column.index===1?"right":"left"},
    // the service name in bold, its detail lines in normal type below
    willDrawCell:h=>{if(h.section==="body"&&h.column.index===0){const c=h.cell;d.setFont("helvetica","normal");d.setFontSize(9.5);
     c.raw.nS=d.splitTextToSize(c.raw.serv,c.width-c.padding("horizontal")).length;c.raw.L=c.text.slice();c.text=[]}},
    didDrawCell:h=>{if(h.section==="body"&&h.column.index===0&&h.cell.raw.L){const c=h.cell,L=c.raw.L,lh=LH(9.5)*.86,top=c.y+c.height/2-(L.length-1)*lh/2+1.1;
     L.forEach((l,k)=>{const b=k<c.raw.nS;font(b?"bold":"normal",9.5,b?INK:[70,76,82]);d.text(l,c.x+c.padding("left"),top+k*lh)})}}});
   y=d.lastAutoTable.finalY+6}
  for(const s of secsAt(a))section(s);
 });
 for(const s of secsAt(-1))section(s);

 /* signature */
 const sig=[[st.desp,"bold",10],["",null,0],[st.fNom,"bold",10.5],[st.fCar,"normal",10],[st.fEmp,"italic",10],[[st.fTel,st.fMail].filter(x=>x&&x.trim()).join(" · "),"normal",9.5]];
 // the signature block is kept whole on one page
 const sigH=sig.reduce((h,[t,s,sz])=>h+(s===null?12:String(t||"").trim()?LH(sz)+.5:0),0);ensure(sigH+4);y+=2;
 for(const[t,s,sz]of sig){if(s===null){y+=12;continue}if(!String(t||"").trim())continue;font(s,sz);const L=d.splitTextToSize(pt(t.trim()),CW);d.text(L,M,y+3.5);y+=L.length*LH(sz)+.5}

 const n=d.getNumberOfPages();
 for(let p=1;p<=n;p++){d.setPage(p);d.setDrawColor(...LN);d.setLineWidth(.3);d.line(M,H-15,W-M,H-15);font("normal",8,MUT);
  d.text(pt(`${st.tit.trim()||"Propuesta de Servicios"} · ${st.cli.trim()}`).slice(0,110),M,H-10.5);d.text(`Página ${p} de ${n}`,W-M,H-10.5,{align:"right"})}
 return d;
}
const msg=t=>{$("msg").textContent=t};
const slug=s=>String(s||"").trim().replace(/[^\wÑñáéíóúÁÉÍÓÚ-]+/g,"_").replace(/^_|_$/g,"").slice(0,40);
const fileName=()=>`Propuesta_${slug(st.cli)||"cliente"}_${dmy(st.fecha)}.pdf`;
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 try{return{blob:buildPdf().output("blob"),name:fileName()}}catch(e){console.error(e);msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const subject=()=>`${st.tit.trim()||"Propuesta de Servicios"} – ${st.cli.trim()}${st.ope.trim()?" – "+st.ope.trim():""}`;
const bodyText=()=>{const T=usedTables();return[`*${subject()}*`,`Fecha: ${dmy(st.fecha)}`,...T.flatMap(t=>[``,`*${t.t}*`,...t.rows.map(r=>`• ${r.s.trim()}: ${rate(r.v)} ${String(r.u||"").trim()}`)]),``,`Se adjunta la propuesta en PDF.`,[st.fNom,st.fCar].filter(Boolean).join(" · ")].join("\n")};
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
let busy=false;
async function sendVia(app){if(busy)return;const r=makePdf();if(!r)return;busy=true;try{await shareOrSend(app,r)}finally{busy=false}}
async function shareOrSend(app,r){
 const file=new File([r.blob],r.name,{type:"application/pdf"}),wa=app!=="mail";
 // WhatsApp drops the PDF when text goes with it: the file alone, and the summary to the clipboard
 const data=wa?{files:[file]}:{files:[file],title:subject(),text:bodyText()};
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  const copied=wa&&copyText(bodyText());
  try{await navigator.share(data);msg(wa?(copied?"Listo. El resumen quedó copiado: pégalo en el chat junto al PDF.":"Listo."):"Listo.");return}
  catch(e){if(e&&e.name==="AbortError"){msg("");return}if(e&&e.name==="NotAllowedError"){msg("El teléfono no dejó abrir el menú para compartir. Toca el botón otra vez.");return}}
 }
 download(r.blob,r.name);
 if(app==="mail"){msg(`Se descargó ${r.name}. Adjúntalo en el correo que se abrió.`);location.href=`mailto:?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(bodyText()+`\n\n(Adjuntar el archivo ${r.name})`)}`}
 else{msg(`Se descargó ${r.name}. Adjúntalo en el chat de WhatsApp que se abrió (clip › Documento).`);const u=`https://wa.me/?text=${encodeURIComponent(bodyText())}`;if(!window.open(u,"_blank"))location.href=u}
}
$("wa").addEventListener("click",()=>sendVia("wa"));
$("mail2").addEventListener("click",()=>sendVia("mail"));
$("pdf").addEventListener("click",()=>{const r=makePdf();if(r){download(r.blob,r.name);msg("PDF descargado: "+r.name)}});
$("reset").addEventListener("click",()=>{try{$("dlg").showModal()}catch(e){}});
// the header button offers the same clean start from any step
$("clrTop").addEventListener("click",()=>$("reset").click());
$("dNo").addEventListener("click",()=>$("dlg").close());
$("dAll").addEventListener("click",()=>{st=BLANK();for(const k of SIGN_K)st[k]=BLANK()[k];save();fill();$("dlg").close();go(0,-1)});
$("dNew").addEventListener("click",()=>{const keep={ofi:st.ofi,tit:st.tit,ope:st.ope,ciu:st.ciu,sal:st.sal,intro:st.intro,secs:st.secs.map(s=>({...s,at:atOf(s)<0?-1:0}))};for(const k of SIGN_K)keep[k]=st[k];
 st={...BLANK(),...keep};save();fill();$("dlg").close();go(0,-1)});

fill();
go(Math.max(0,Math.min(+st.step||0,reached())),1);
}
