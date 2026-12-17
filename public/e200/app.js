{
/* Formulario E-200 (ULOG HSEQ): the monthly accident declaration of contractors, one section per step, saved on the
   device, and printed as a PDF with the look of the Word form (logo, navy titles, label column with alternating
   fills, ticked boxes). The company, operation and responsible person stay for the next month. */
const NAMES=["Empresa","Operación","Dotación","Subcontr.","Accidentes","Arrastres","Responsable","Enviar"];
const LAST=NAMES.length-1,KEY="e200-v1",MAIL="hseqanf@ulog.cl";
const MESES=["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const OPT={
 cat:["Contratista","Subcontratista"],
 mut:["ACHS","Mutual CChC","IST","ISL","Administración delegada"],
 opTipo:["Transportes","Supervisores","Servicio a la carga","Servicio Generales"],
 sub:["Sí","No"],acc:["Sí","No"],arr:["Sí","No"],
 gen:["Femenino","Masculino","Otro / Prefiere no informar"]
};
const PARTES=["Brazos","Dedos","Pies","Cara y cuello","Manos","Partes múltiples","Tronco","Cráneo","Ojos","Piernas"];
const TXT=["mes","anio","razon","rut","fantasia","dir","rpc","tel","mail","rep","repRut","repCont","opNom","opRpc","dotH","dotM","hhH","hhM","sDotH","sDotM","sHhH","sHhM","sEmp","resNom","resRun","resSns","resCargo","resTel","resMail","resFecha","firmaNom"];
const RADIO=["cat","mut","opTipo","sub","acc","arr"];
const KEEP=["razon","rut","fantasia","dir","rpc","tel","mail","rep","repRut","repCont","cat","mut","opNom","opRpc","opTipo","resNom","resRun","resSns","resCargo","resTel","resMail","firmaNom","firma"];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const dmy=iso=>iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.slice(8,10)+"-"+iso.slice(5,7)+"-"+iso.slice(0,4):(iso||"");
const today=()=>{const d=new Date();return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`};
const num=v=>{const s=String(v??"").trim().replace(/\./g,"").replace(",",".");return s===""?null:(isFinite(+s)?+s:NaN)};
const fN=(v,d=0)=>v==null||isNaN(v)?"":v.toLocaleString("es-CL",{maximumFractionDigits:d});
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;

/* RUT: módulo 11, shown as 12.345.678-9 */
const rutClean=s=>String(s||"").toUpperCase().replace(/[^0-9K]/g,"");
function rutOk(s){const c=rutClean(s);if(c.length<2)return false;const b=c.slice(0,-1),dv=c.slice(-1);if(!/^\d+$/.test(b))return false;
 let sum=0,m=2;for(let i=b.length-1;i>=0;i--){sum+=+b[i]*m;m=m===7?2:m+1}const r=11-sum%11,e=r===11?"0":r===10?"K":String(r);return e===dv}
function rutFmt(s){const c=rutClean(s);if(c.length<2)return s;const b=c.slice(0,-1).replace(/\B(?=(\d{3})+(?!\d))/g,".");return b+"-"+c.slice(-1)}

const defMonth=()=>{const d=new Date();if(d.getDate()<=15)d.setDate(0);return{mes:MESES[d.getMonth()],anio:String(d.getFullYear())}};
const BLANK=()=>{const o={step:0,fichas:[],arrs:[],decl:false,firma:null};for(const k of TXT)o[k]="";for(const k of RADIO)o[k]="";Object.assign(o,defMonth());o.resFecha=today();return o};
let st=BLANK();
try{const raw=localStorage.getItem(KEY);if(raw){st={...BLANK(),...JSON.parse(raw)};if(!Array.isArray(st.fichas))st.fichas=[];if(!Array.isArray(st.arrs))st.arrs=[]}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));return true}catch(e){return false}}

/* ---------- building the form ---------- */
$("mes").innerHTML=`<option value="">Elige…</option>`+MESES.map(m=>`<option>${m}</option>`).join("");
function seg(k){const box=document.querySelector(`[data-radio="${k}"]`);if(!box)return;
 box.innerHTML=OPT[k].map(o=>`<label><input type="radio" name="${k}" value="${esc(o)}"${st[k]===o?" checked":""}><span>${esc(o)}</span></label>`).join("")}
function conds(){document.querySelectorAll(".cond[data-if]").forEach(c=>c.hidden=st[c.dataset.if]!=="Sí")}
function tot3(){
 const s=(a,b)=>{const x=num(st[a]),y=num(st[b]);return x==null&&y==null?null:(x||0)+(y||0)};
 const d=s("dotH","dotM"),h=s("hhH","hhM"),prom=d&&h!=null?h/d:null;
 $("tot3").innerHTML=`<div>Dotación total<b>${d==null?"—":fN(d)}</b></div><div>HH totales<b>${h==null?"—":fN(h,1)}</b></div><div>HH por persona<b>${prom==null||!isFinite(prom)?"—":fN(prom,1)}</b></div>`;
}
const FL=(i,k,lab,ctl)=>`<label class="f">${lab.startsWith("<span")?lab:`<span>${lab}</span>`}${ctl}</label>`;
function renderFichas(){
 $("fichas").innerHTML=st.fichas.map((f,i)=>{const a=k=>`data-fi="${i}" data-k="${k}"`;
  return `<div class="ficha"><h3>Ficha de accidentado/a N° ${i+1}</h3><button class="rm" type="button" data-rmf="${i}" aria-label="Quitar la ficha ${i+1}">×</button>
  <div class="g2">${FL(i,"rut",'<span>RUT del accidentado/a <span class="req">*</span></span>',`<input type="text" ${a("rut")} data-rut value="${esc(f.rut)}" autocomplete="off"><span class="rutmsg" data-fr="${i}"></span>`)}${FL(i,"nom",'<span>Nombre completo <span class="req">*</span></span>',`<input type="text" ${a("nom")} value="${esc(f.nom)}" autocomplete="off">`)}</div>
  <div class="f"><span>Género</span><div class="seg">${OPT.gen.map(o=>`<label><input type="radio" name="gen${i}" ${a("gen")} value="${esc(o)}"${f.gen===o?" checked":""}><span>${esc(o)}</span></label>`).join("")}</div></div>
  <div class="g2 keep">${FL(i,"edad","Edad (años)",`<input type="text" inputmode="numeric" ${a("edad")} value="${esc(f.edad)}">`)}${FL(i,"exp","Experiencia en el cargo (meses)",`<input type="text" inputmode="numeric" ${a("exp")} value="${esc(f.exp)}">`)}</div>
  ${FL(i,"cargo","Cargo",`<input type="text" list="dlCargo" ${a("cargo")} value="${esc(f.cargo)}" autocomplete="off">`)}
  <div class="g2 keep">${FL(i,"fecha",'<span>Fecha del accidente <span class="req">*</span></span>',`<input type="date" ${a("fecha")} value="${esc(f.fecha)}">`)}${FL(i,"hora","Hora del accidente",`<input type="time" ${a("hora")} value="${esc(f.hora)}">`)}</div>
  <div class="g2 keep">${FL(i,"grav",'<span>Gravedad <span class="req">*</span></span>',`<input type="text" list="dlGrav" ${a("grav")} value="${esc(f.grav)}" autocomplete="off" placeholder="Leve, Grave…">`)}${FL(i,"dias","Días perdidos",`<input type="text" inputmode="numeric" ${a("dias")} value="${esc(f.dias)}">`)}</div>
  <div class="f"><span>Parte del cuerpo lesionada <span class="opt">(una o más)</span></span><div class="seg multi wrap3">${PARTES.map(p=>`<label><input type="checkbox" data-fi="${i}" data-parte="${esc(p)}"${(f.partes||[]).includes(p)?" checked":""}><span>${esc(p)}</span></label>`).join("")}</div></div>
  ${FL(i,"desc","Descripción breve del accidente",`<textarea ${a("desc")} rows="3">${esc(f.desc)}</textarea>`)}
  </div>`}).join("");
 $("addF").textContent=st.fichas.length?"+ Agregar otro accidentado/a":"+ Agregar accidentado/a";
 document.querySelectorAll("[data-fr]").forEach(el=>rutMsg(el,st.fichas[+el.dataset.fr].rut));
}
const ARR_F=[["rut","RUT","t"],["nom","Nombre accidentado/a","t"],["gen","Género","gen"],["fecha","Fecha accidente","date"],["grav","Gravedad","grav"],["dias","Días perdidos","n"],["origen","Mes/año origen","t"]];
const ARR_W=["rut","nom","gen"];
function renderArrs(){
 const box=document.querySelector('[data-list="arrs"]');
 box.innerHTML=st.arrs.map((r,i)=>`<div class="item"><span class="no">${i+1}</span><div class="flds" style="--c:2">${ARR_F.map(([k,lab,kind])=>{
  const a=`data-ai="${i}" data-k="${k}" aria-label="${esc(lab)} ${i+1}"`,v=esc(r[k]||"");
  const ctl=kind==="date"?`<input type="date" ${a} value="${v}">`:kind==="gen"?`<select ${a}><option value="">—</option>${OPT.gen.map(o=>`<option${r[k]===o?" selected":""}>${esc(o)}</option>`).join("")}</select>`
   :kind==="grav"?`<input type="text" list="dlGrav" ${a} value="${v}" autocomplete="off">`:kind==="n"?`<input type="text" inputmode="numeric" ${a} value="${v}">`
   :k==="origen"?`<input type="text" ${a} value="${v}" placeholder="Ej: 10/2026" autocomplete="off">`:`<input type="text" ${a} value="${v}" autocomplete="off">`;
  return `<label class="${ARR_W.includes(k)?"w2":""}">${esc(lab)}${ctl}</label>`}).join("")}</div><button class="rm" type="button" data-rma="${i}" aria-label="Quitar ${i+1}">×</button></div>`).join("");
}
function rutMsg(el,v){el.textContent=v&&v.trim()&&!rutOk(v)?"El RUT no es válido (revisa el dígito verificador).":""}
function fill(){
 for(const k of TXT)$(k).value=st[k]||"";
 for(const k of RADIO)seg(k);
 $("decl").checked=!!st.decl;
 document.querySelectorAll(".rutmsg[data-for]").forEach(el=>rutMsg(el,st[el.dataset.for]));
 conds();tot3();renderFichas();renderArrs();drawSig();
}

/* ---------- signature ---------- */
const cv=$("sig"),sx=cv.getContext("2d");let drawing=false,dirty=false;
function sizeSig(){const r=cv.getBoundingClientRect();if(!r.width)return;const d=devicePixelRatio||1;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);sx.setTransform(d,0,0,d,0,0);sx.lineWidth=2.4;sx.lineCap="round";sx.lineJoin="round";sx.strokeStyle="#0B2F4E";drawSig()}
function drawSig(){const r=cv.getBoundingClientRect();sx.clearRect(0,0,r.width||cv.width,r.height||cv.height);$("sigBox").classList.toggle("has",!!st.firma);
 if(st.firma){const im=new Image();im.onload=()=>{const R=cv.getBoundingClientRect();sx.drawImage(im,0,0,R.width,R.height)};im.src=st.firma}}
const pt=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
cv.addEventListener("pointerdown",e=>{drawing=true;dirty=true;cv.setPointerCapture(e.pointerId);const[x,y]=pt(e);sx.beginPath();sx.moveTo(x,y);sx.lineTo(x+.1,y+.1);sx.stroke();$("sigBox").classList.add("has")});
cv.addEventListener("pointermove",e=>{if(!drawing)return;const[x,y]=pt(e);sx.lineTo(x,y);sx.stroke()});
const endSig=()=>{if(!drawing)return;drawing=false;if(dirty){st.firma=cv.toDataURL("image/png");save()}};
cv.addEventListener("pointerup",endSig);cv.addEventListener("pointercancel",endSig);
$("sigClr").addEventListener("click",()=>{st.firma=null;save();drawSig()});
addEventListener("resize",()=>{if(st.step===6)sizeSig()});

/* ---------- steps ---------- */
const steps=[...document.querySelectorAll(".step")];
$("dots").innerHTML=NAMES.map((n,i)=>`<li><button type="button" data-go="${i}" aria-label="Paso ${i+1}: ${n}">${i+1}</button>${n}</li>`).join("");
const autoSig=()=>[st.resNom,st.resCargo].map(x=>String(x||"").trim()).filter(Boolean).join(", ");
const miss=m=>m.length?"Falta: "+m.join(", ")+".":"";
const badNum=ks=>ks.filter(k=>st[k]!==""&&(isNaN(num(st[k]))||num(st[k])<0));
function valid(i){
 if(i===0){const m=[];if(!st.mes)m.push("mes");if(!/^\d{4}$/.test(st.anio))m.push("año (4 dígitos)");if(!st.razon.trim())m.push("razón social");if(!st.rut.trim())m.push("RUT de la empresa");if(!st.cat)m.push("categoría");if(!st.mut)m.push("mutualidad");
  if(m.length)return miss(m);if(!rutOk(st.rut))return "El RUT de la empresa no es válido.";if(st.repRut&&!rutOk(st.repRut))return "El RUT del representante legal no es válido.";return ""}
 if(i===1){const m=[];if(!st.opNom.trim())m.push("nombre de la operación");if(!st.opTipo)m.push("tipo de operación");return miss(m)}
 if(i===2){const m=[];for(const[k,l]of[["dotH","dotación de hombres"],["dotM","dotación de mujeres"],["hhH","horas hombre de hombres"],["hhM","horas hombre de mujeres"]])if(st[k]==="")m.push(l);
  if(m.length)return miss(m)+" Si no hubo, escribe 0.";if(badNum(["dotH","dotM","hhH","hhM"]).length)return "Revisa los números: solo cifras, sin letras ni negativos.";return ""}
 if(i===3){if(!st.sub)return "Responde si hay subcontratistas.";if(st.sub==="Sí"){const m=[];if(st.sDotH===""&&st.sDotM==="")m.push("dotación de subcontratistas");if(st.sHhH===""&&st.sHhM==="")m.push("horas hombre de subcontratistas");if(st.sEmp==="")m.push("cantidad de empresas");if(m.length)return miss(m);
  if(badNum(["sDotH","sDotM","sHhH","sHhM","sEmp"]).length)return "Revisa los números: solo cifras, sin letras ni negativos."}return ""}
 if(i===4){if(!st.acc)return "Responde si hubo accidentes en el mes.";if(st.acc==="Sí"){if(!st.fichas.length)return "Agrega la ficha de cada persona accidentada.";
  for(let k=0;k<st.fichas.length;k++){const f=st.fichas[k],m=[];if(!(f.rut||"").trim())m.push("RUT");if(!(f.nom||"").trim())m.push("nombre");if(!f.fecha)m.push("fecha");if(!(f.grav||"").trim())m.push("gravedad");if(m.length)return `Ficha N° ${k+1}: falta ${m.join(", ")}.`;if(!rutOk(f.rut))return `Ficha N° ${k+1}: el RUT no es válido.`}}return ""}
 if(i===5){if(!st.arr)return "Responde si hay accidentes de meses anteriores.";if(st.arr==="Sí"){const rows=st.arrs.filter(r=>Object.values(r).some(v=>String(v||"").trim()));if(!rows.length)return "Agrega al menos un accidente anterior.";
  for(let k=0;k<st.arrs.length;k++){const r=st.arrs[k];if(Object.values(r).some(v=>String(v||"").trim())&&!(r.nom||"").trim()&&!(r.rut||"").trim())return `Accidente anterior N° ${k+1}: falta el RUT o el nombre.`}}return ""}
 if(i===6){const m=[];if(!st.resNom.trim())m.push("nombre del experto/a");if(!st.resFecha)m.push("fecha de declaración");if(!st.decl)m.push("marcar la declaración de responsabilidad");if(m.length)return miss(m);if(st.resRun&&!rutOk(st.resRun))return "El RUN del responsable no es válido.";return ""}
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
 if(i===6){if(!st.firmaNom&&st.resNom){st.firmaNom=autoSig();$("firmaNom").value=st.firmaNom;save()}requestAnimationFrame(sizeSig)}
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
 const t=e.target,er=$("e"+st.step);
 if(TXT.includes(t.id)){const auto=autoSig();st[t.id]=t.value;
  // the name under the signature follows the responsible person until it is written by hand
  if((t.id==="resNom"||t.id==="resCargo")&&(!st.firmaNom||st.firmaNom===auto)){st.firmaNom=autoSig();$("firmaNom").value=st.firmaNom}
  save();if(er)er.textContent="";if(/^(dot|hh)/.test(t.id))tot3();
  const rm=document.querySelector(`.rutmsg[data-for="${t.id}"]`);if(rm&&e.type==="change")rutMsg(rm,t.value);return}
 if(RADIO.includes(t.name)){st[t.name]=t.value;save();conds();if(er)er.textContent="";
  if(t.name==="acc"&&t.value==="Sí"&&!st.fichas.length){st.fichas.push({partes:[]});save();renderFichas()}
  if(t.name==="arr"&&t.value==="Sí"&&!st.arrs.length){st.arrs.push({});save();renderArrs()}return}
 if(t.id==="decl"){st.decl=t.checked;save();return}
 if(t.dataset.parte!=null){const f=st.fichas[+t.dataset.fi],p=t.dataset.parte;f.partes=(f.partes||[]).filter(x=>x!==p);if(t.checked)f.partes.push(p);f.partes.sort((a,b)=>PARTES.indexOf(a)-PARTES.indexOf(b));save();return}
 if(t.dataset.fi!=null&&t.dataset.k){const f=st.fichas[+t.dataset.fi];if(t.type==="radio"&&!t.checked)return;f[t.dataset.k]=t.value;save();if(er)er.textContent="";
  if(t.dataset.k==="rut"&&e.type==="change")rutMsg(document.querySelector(`[data-fr="${t.dataset.fi}"]`),t.value);return}
 if(t.dataset.ai!=null){st.arrs[+t.dataset.ai][t.dataset.k]=t.value;save();if(er)er.textContent="";return}
}
document.addEventListener("input",onField);
document.addEventListener("change",e=>{
 const t=e.target;
 // RUT fields are written as 12.345.678-9 when they are left
 if(t.matches("[data-rut]")&&t.value.trim()&&rutOk(t.value)){t.value=rutFmt(t.value)}
 onField(e);
});
document.addEventListener("click",e=>{
 if(e.target.closest("#addF")){st.fichas.push({partes:[]});save();renderFichas();const last=$("fichas").lastElementChild;if(last){last.scrollIntoView({behavior:calm?"auto":"smooth",block:"start"});last.querySelector("input").focus({preventScroll:true})}return}
 const rf=e.target.closest("[data-rmf]");if(rf){st.fichas.splice(+rf.dataset.rmf,1);save();renderFichas();return}
 if(e.target.closest('[data-add="arrs"]')){st.arrs.push({});save();renderArrs();return}
 const ra=e.target.closest("[data-rma]");if(ra){st.arrs.splice(+ra.dataset.rma,1);save();renderArrs();return}
});

/* ---------- summary ---------- */
const sumOf=(a,b)=>(num(st[a])||0)+(num(st[b])||0);
const fichasOk=()=>st.acc==="Sí"?st.fichas:[];
const arrsOk=()=>st.arr==="Sí"?st.arrs.filter(r=>Object.values(r).some(v=>String(v||"").trim())):[];
function indic(){
 const dot=sumOf("dotH","dotM"),hh=sumOf("hhH","hhM"),F=fichasOk(),n=F.length,dias=F.reduce((s,f)=>s+(num(f.dias)||0),0);
 return{dot,hh,n,dias,ta:dot?n/dot*100:null,ts:dot?dias/dot*100:null,tf:hh?n*1e6/hh:null};
}
function summary(){
 const I=indic();
 const d=[["Período",`${st.mes} ${st.anio}`],["Empresa",`${st.razon} (${st.rut})`],["Categoría",st.cat],["Mutualidad",st.mut],["Operación",`${st.opNom} · ${st.opTipo}`],
  ["Dotación",`${fN(num(st.dotH)||0)} hombres · ${fN(num(st.dotM)||0)} mujeres`],["Horas hombre",`${fN(num(st.hhH)||0,1)} H · ${fN(num(st.hhM)||0,1)} M`],
  ["Subcontratistas",st.sub==="Sí"?`Sí · ${fN(num(st.sEmp)||0)} empresa(s) · ${fN(sumOf("sDotH","sDotM"))} personas`:"No"],
  ["Accidentes del mes",st.acc==="Sí"?`${I.n} · ${fN(I.dias)} días perdidos`:"No"],["Arrastres",st.arr==="Sí"?String(arrsOk().length):"No"],
  ["Responsable",`${st.resNom}${st.resCargo?" · "+st.resCargo:""} · ${dmy(st.resFecha)}`],["Firma",st.firma?"Firmado":"Sin firma (se puede firmar impreso)"]];
 $("sumDl").innerHTML=d.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join("");
 const f=(v,dd)=>v==null?"—":fN(v,dd);
 $("ind").innerHTML=`<div>Tasa de accidentabilidad<b>${f(I.ta,2)}</b></div><div>Tasa de siniestralidad<b>${f(I.ts,2)}</b></div><div>Tasa de frecuencia<b>${f(I.tf,1)}</b></div>`;
 $("msg").textContent="";
}

/* ---------- PDF: the look of the Word form ---------- */
let LOGO=null;
fetch("/e200/logo.png").then(r=>r.ok?r.blob():null).then(b=>{if(!b)return;const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{LOGO={d:fr.result,w:im.naturalWidth,h:im.naturalHeight}};im.src=fr.result};fr.readAsDataURL(b)}).catch(()=>{});
function buildPdf(){
 const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});
 const W=210,H=297,M=16,CW=W-2*M,NAVY=[23,54,93],TEAL=[46,117,150],INK=[40,40,40],MUT=[110,110,110],F1=[247,249,250],F2=[220,234,242],LINE=[60,60,60];
 let y=0;
 const headed=new Set();
 // autotable calls didDrawPage once per table, so the header is drawn only the first time on each page
 const header=()=>{const pg=d.getCurrentPageInfo().pageNumber;if(headed.has(pg))return;headed.add(pg);
  if(LOGO){const h=10,w=LOGO.w/LOGO.h*h;d.addImage(LOGO.d,"PNG",M+2,9,w,h)}else{d.setFont("helvetica","bold");d.setFontSize(16);d.setTextColor(...TEAL);d.text("Ulog",M+2,17)}
  d.setFont("helvetica","bolditalic");d.setFontSize(8.5);d.setTextColor(...TEAL);d.text("ULOG LTDA/ GESTIÓN HSEQ",W-M,16,{align:"right"});
 };
 const TOP=26,BOT=H-16;
 const newPage=()=>{d.addPage();header();y=TOP};
 const ensure=h=>{if(y+h>BOT)newPage()};
 const sec=t=>{ensure(18);y+=4;d.setFont("helvetica","bold");d.setFontSize(11);d.setTextColor(...NAVY);d.text(t,M,y);y+=2;d.setDrawColor(...TEAL);d.setLineWidth(.5);d.line(M,y,W-M,y);y+=4};
 const para=(t,o={})=>{d.setFont("helvetica",o.bold?"bold":"normal");d.setFontSize(o.fs||9);d.setTextColor(...(o.c||INK));const L=d.splitTextToSize(t,CW);ensure(L.length*4.2);d.text(L,M,y+3);y+=L.length*4.2+(o.after??1.5)};
 // a row of tick boxes, wrapped to the cell width; returns the lines so the cell gets the right height
 const BOX=2.8,GAP=4;
 const optLines=(opts,w)=>{d.setFont("helvetica","normal");d.setFontSize(8.5);const L=[[]];let x=0;for(const o of opts){const ow=BOX+1.4+d.getTextWidth(o);if(x&&x+ow>w){L.push([]);x=0}L[L.length-1].push(o);x+=ow+GAP}return L};
 const drawOpts=(lines,sel,x0,y0)=>{d.setFont("helvetica","normal");d.setFontSize(8.5);d.setTextColor(...INK);d.setDrawColor(...LINE);d.setLineWidth(.25);
  lines.forEach((ln,k)=>{let x=x0;const yy=y0+k*4.6;for(const o of ln){d.rect(x,yy-BOX+.4,BOX,BOX);if(sel.includes(o)){d.setLineWidth(.45);d.line(x+.55,yy-BOX+.95,x+BOX-.55,yy-.15);d.line(x+BOX-.55,yy-BOX+.95,x+.55,yy-.15);d.setLineWidth(.25)}
   d.text(o,x+BOX+1.4,yy);x+=BOX+1.4+d.getTextWidth(o)+GAP}})};
 const LW=62;
 // key/value table like the form: bold navy labels with alternating fills; options drawn as boxes
 const kv=rows=>{
  const body=rows.map(([l,v])=>{if(v&&v.opts){const L=optLines(v.opts,CW-LW-5);return[l,{content:"\n".repeat(L.length-1)+" ",opt:{L,sel:v.sel}}]}return[l,String(v??"")]});
  d.autoTable({startY:y,margin:{left:M+1,right:M,top:TOP,bottom:16},theme:"plain",body,
   styles:{fontSize:8.5,cellPadding:{top:1.8,bottom:1.8,left:2.2,right:2.2},textColor:INK,lineColor:LINE,lineWidth:0,valign:"middle",minCellHeight:6.5},
   columnStyles:{0:{cellWidth:LW,fontStyle:"bold",textColor:NAVY}},
   didParseCell:h=>{const i=h.row.index;if(h.column.index===0)h.cell.styles.fillColor=i%2?F2:F1;else h.cell.styles.fillColor=i%2?[255,255,255]:F1;
    if(h.cell.raw&&h.cell.raw.opt)h.cell.styles.lineHeight=1.15},
   didDrawCell:h=>{const c=h.cell;d.setDrawColor(...LINE);d.setLineWidth(.2);
    if(h.column.index===0)d.line(c.x,c.y,c.x,c.y+c.height);if(h.column.index===1)d.line(c.x,c.y,c.x,c.y+c.height),d.line(c.x+c.width,c.y,c.x+c.width,c.y+c.height);
    d.line(c.x,c.y+c.height,c.x+c.width,c.y+c.height);if(h.row.index===0)d.line(c.x,c.y,c.x+c.width,c.y);
    if(c.raw&&c.raw.opt){const L=c.raw.opt.L;drawOpts(L,c.raw.opt.sel,c.x+2.2,c.y+c.height/2-(L.length-1)*2.3+1.1)}},
   didDrawPage:()=>header()});
  y=d.lastAutoTable.finalY+3;
 };
 // navy-header grid (sections 3, 4 and 6)
 const grid=(head,body,opts={})=>{d.autoTable({startY:y,margin:{left:M+1,right:M,top:TOP,bottom:16},head:[head],body,theme:"grid",
  styles:{fontSize:8.5,cellPadding:2,textColor:INK,lineColor:LINE,lineWidth:.2,valign:"middle"},headStyles:{fillColor:NAVY,textColor:255,fontStyle:"bold",fontSize:8},
  columnStyles:opts.cols||{},didParseCell:h=>{if(h.section==="body"&&h.column.index===0&&opts.boldFirst){h.cell.styles.fontStyle="bold";h.cell.styles.textColor=NAVY}},didDrawPage:()=>header()});y=d.lastAutoTable.finalY+3};
 const question=(q,ans)=>{d.setFont("helvetica","normal");d.setFontSize(9);d.setTextColor(...INK);ensure(7);d.text(q,M,y+3);const qx=M+d.getTextWidth(q)+3;
  if(qx+28<W-M)drawOpts([["Sí","No"]],[ans],qx,y+3);else{y+=5;drawOpts([["Sí","No"]],[ans],M,y+3)}y+=7};
 const n0=v=>{const x=num(v);return x==null||isNaN(x)?"":fN(x,1)};

 header();y=TOP+4;
 d.setFont("helvetica","bold");d.setFontSize(15);d.setTextColor(...NAVY);d.text("DECLARACIÓN MENSUAL DE ACCIDENTABILIDAD",W/2,y+4,{align:"center"});
 d.setFontSize(9.5);d.setTextColor(...TEAL);d.text("FORMULARIO E-200 | EMPRESAS CONTRATISTAS Y SUBCONTRATISTAS",W/2,y+10,{align:"center"});y+=17;
 // instructions box
 const ins=["Se debe completar un formulario por cada operación en la que su empresa preste servicios.","El envío es obligatorio y debe realizarse mensualmente, incluso cuando no se hayan registrado accidentes durante el período.","Informar la dotación y las horas hombre correspondientes al mes reportado.","En caso de requerir el registro de más accidentados o incorporar información de accidentes de períodos anteriores, se deberá adjuntar una copia de la sección correspondiente del formulario."];
 d.setFontSize(8.2);const insL=ins.map(t=>d.splitTextToSize(t,CW-14));const insH=8+insL.reduce((s,l)=>s+l.length*3.6,0)+12;
 d.setFillColor(...F1);d.setDrawColor(...LINE);d.setLineWidth(.2);d.rect(M,y,CW,insH,"FD");
 let iy=y+4.5;d.setFont("helvetica","bold");d.setTextColor(...INK);d.text("INSTRUCCIONES:",M+3,iy);iy+=4;d.setFont("helvetica","normal");
 insL.forEach(l=>{d.circle(M+7,iy-1,.55,"F");d.text(l,M+10,iy);iy+=l.length*3.6});
 iy+=2;d.setFont("helvetica","bold");d.text("PLAZO Y MEDIO DE ENTREGA:",M+3,iy);iy+=3.8;d.setFont("helvetica","normal");
 d.text("El formulario debe ser enviado durante los primeros cinco días de cada mes al correo electrónico: "+MAIL+".",M+3,iy);y+=insH+3;

 sec("1. IDENTIFICACIÓN DE LA EMPRESA CONTRATISTA");
 kv([["Mes y año informado",`Mes: ${st.mes}      Año: ${st.anio}`],["Razón social",st.razon],["RUT empresa",st.rut],["Nombre de fantasía",st.fantasia],["Categoría de empresa",{opts:OPT.cat,sel:[st.cat]}],
  ["Dirección",st.dir],["Región / Provincia / Comuna",st.rpc],["Teléfono de contacto",st.tel],["Correo electrónico de contacto",st.mail],["Representante legal",st.rep],["RUT representante legal",st.repRut],
  ["Teléfono y correo representante legal",st.repCont],["Mutualidad",{opts:OPT.mut,sel:[st.mut]}]]);
 sec("2. IDENTIFICACIÓN DE LA OPERACIÓN / SERVICIO");
 kv([["Nombre de la operación o servicio",st.opNom],["Región / Provincia / Comuna",st.opRpc],["Tipo de operación o servicio",{opts:OPT.opTipo,sel:[st.opTipo]}]]);
 sec("3. DOTACIÓN Y HORAS HOMBRE DEL MES");
 para("Informe los datos correspondientes al personal que prestó servicios en esta instalación durante el mes declarado.");
 const c3={0:{cellWidth:84},1:{halign:"center"},2:{halign:"center"},3:{halign:"center"}};
 grid(["ANTECEDENTE","HOMBRES","MUJERES","TOTAL"],[["Dotación (N° de personas)",n0(st.dotH),n0(st.dotM),fN(sumOf("dotH","dotM"))],["Horas hombre trabajadas (HH)",n0(st.hhH),n0(st.hhM),fN(sumOf("hhH","hhM"),1)]],{cols:c3,boldFirst:true});
 sec("4. INFORMACIÓN DE EMPRESAS SUBCONTRATISTAS");
 question("¿Su empresa cuenta con subcontratistas prestando servicios en esta instalación?",st.sub);
 if(st.sub==="Sí")grid(["ANTECEDENTE","HOMBRES","MUJERES","TOTAL"],[["Dotación subcontratistas (N°)",n0(st.sDotH),n0(st.sDotM),fN(sumOf("sDotH","sDotM"))],["Horas hombre subcontratistas (HH)",n0(st.sHhH),n0(st.sHhM),fN(sumOf("sHhH","sHhM"),1)],["Cantidad de empresas subcontratistas",{content:n0(st.sEmp),colSpan:3,styles:{halign:"center"}}]],{cols:c3,boldFirst:true});
 sec("5. ACCIDENTABILIDAD DEL MES INFORMADO");
 question("¿Se registraron accidentes laborales durante el mes informado?",st.acc);
 if(st.acc==="Sí")fichasOk().forEach((f,i)=>{ensure(30);d.setFont("helvetica","bold");d.setFontSize(9.5);d.setTextColor(...TEAL);d.text(`FICHA DE ACCIDENTADO/A N° ${i+1}`,M,y+3);y+=6;
  kv([["RUT del accidentado/a",f.rut],["Nombre completo",f.nom],["Género",{opts:OPT.gen,sel:[f.gen]}],["Edad (años)",f.edad],["Cargo",f.cargo],["Experiencia en el cargo (meses)",f.exp],
   ["Fecha del accidente",dmy(f.fecha)],["Hora del accidente",f.hora],["Gravedad",f.grav],["Días perdidos",f.dias],["Parte del cuerpo lesionada",{opts:PARTES,sel:f.partes||[]}],["Descripción breve del accidente",f.desc]])});
 sec("6. ACCIDENTES DE MESES ANTERIORES (ARRASTRES)");
 question("¿Mantiene accidentes originados en meses anteriores que deban informarse en este período?",st.arr);
 if(st.arr==="Sí")grid(["RUT","Nombre accidentado/a","Fecha accidente","Género","Gravedad","Días perdidos","Mes/año origen"],arrsOk().map(r=>[r.rut||"",r.nom||"",dmy(r.fecha),r.gen||"",r.grav||"",r.dias||"",r.origen||""]),{cols:{1:{cellWidth:38}}});
 sec("7. RESPONSABLE DE LA DECLARACIÓN");
 kv([["Nombre del experto/a en prevención de riesgos",st.resNom],["RUN",st.resRun],["Registro SNS",st.resSns],["Cargo",st.resCargo],["Teléfono",st.resTel],["Correo electrónico",st.resMail],["Fecha de declaración",dmy(st.resFecha)]]);
 ensure(52);y+=2;
 d.setFont("helvetica","bold");d.setFontSize(9.5);d.setTextColor(...NAVY);d.text("DECLARACIÓN DE RESPONSABILIDAD",M,y+3);y+=6;
 para("Declaro que la información proporcionada en este formulario es correcta y corresponde a los antecedentes de dotación, horas hombre y accidentabilidad de la empresa para el período y la instalación informados.",{after:3});
 const bw=CW/2,bh=26;d.setDrawColor(...LINE);d.setLineWidth(.2);d.setFillColor(...F1);d.rect(M,y,bw,bh,"FD");d.rect(M+bw,y,bw,bh,"FD");
 d.setFillColor(255,255,255);d.rect(M,y+bh,bw,7,"FD");d.rect(M+bw,y+bh,bw,7,"FD");
 d.line(M+6,y+bh-5,M+bw-6,y+bh-5);d.line(M+bw+6,y+bh-5,M+CW-6,y+bh-5);
 d.setFont("helvetica","normal");d.setFontSize(9);d.setTextColor(...INK);const fn=st.firmaNom||autoSig();
 if(fn){const L=d.splitTextToSize(fn,bw-12).slice(0,3);d.text(L,M+bw/2,y+bh-7-(L.length-1)*3.9,{align:"center"})}
 if(st.firma){const iw=bw-20,ih=bh-8;d.addImage(st.firma,"PNG",M+bw+10,y+1.5,iw,ih,undefined,"FAST")}
 d.setFont("helvetica","bold");d.setFontSize(8.5);d.text("Nombre y cargo del responsable",M+2,y+bh+4.7);d.text("Firma y timbre de la empresa",M+bw+2,y+bh+4.7);
 y+=bh+10;
 const n=d.getNumberOfPages();
 for(let p=1;p<=n;p++){d.setPage(p);d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(...MUT);
  d.text("ULOG Ltda. | Gestión HSEQ | Formulario E-200 – Declaración mensual de accidentabilidad",W/2,H-9,{align:"center"});d.text(`${p} / ${n}`,W-M,H-9,{align:"right"})}
 return d;
}
const msg=t=>{$("msg").textContent=t};
const slug=s=>String(s||"").trim().replace(/[^\wÑñáéíóúÁÉÍÓÚ-]+/g,"_").replace(/^_|_$/g,"").slice(0,30);
const fileName=()=>`E200_${slug(st.razon)||"empresa"}_${slug(st.opNom)||"operacion"}_${slug(st.mes)}_${st.anio}.pdf`;
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 try{return{blob:buildPdf().output("blob"),name:fileName()}}catch(e){console.error(e);msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const subject=()=>`Formulario E-200 – ${st.razon} – ${st.opNom} – ${st.mes} ${st.anio}`;
const bodyText=()=>{const I=indic();return[`*Formulario E-200 – Declaración mensual de accidentabilidad*`,`Período: ${st.mes} ${st.anio}`,`Empresa: ${st.razon} (${st.rut}) · ${st.cat}`,`Operación: ${st.opNom} · ${st.opTipo}`,
 `Dotación: ${fN(I.dot)} personas · HH: ${fN(I.hh,1)}`,`Subcontratistas: ${st.sub}`,`Accidentes del mes: ${st.acc==="Sí"?I.n+" ("+fN(I.dias)+" días perdidos)":"No"}`,`Arrastres: ${st.arr==="Sí"?arrsOk().length:"No"}`,
 `Responsable: ${st.resNom}${st.resCargo?", "+st.resCargo:""}`,``,`Se adjunta el formulario en PDF.`].join("\n")};
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
let busy=false;
async function sendVia(app){if(busy)return;const r=makePdf();if(!r)return;busy=true;try{await shareOrSend(app,r)}finally{busy=false}}
async function shareOrSend(app,r){
 const file=new File([r.blob],r.name,{type:"application/pdf"}),wa=app!=="mail";
 const data=wa?{files:[file]}:{files:[file],title:subject(),text:bodyText()};
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  const copied=copyText(wa?bodyText():MAIL);
  try{await navigator.share(data);msg(wa?(copied?"Listo. El resumen quedó copiado: pégalo en el chat junto al PDF.":"Listo."):`Listo. Envíalo a ${MAIL}${copied?" (el correo quedó copiado: pégalo en Para)":""}.`);return}
  catch(e){if(e&&e.name==="AbortError"){msg("");return}if(e&&e.name==="NotAllowedError"){msg("El teléfono no dejó abrir el menú para compartir. Toca el botón otra vez.");return}}
 }
 download(r.blob,r.name);
 if(app==="mail"){msg(`Se descargó ${r.name}. Adjúntalo en el correo que se abrió para ${MAIL}.`);location.href=`mailto:${MAIL}?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(bodyText()+`\n\n(Adjuntar el archivo ${r.name})`)}`}
 else{msg(`Se descargó ${r.name}. Adjúntalo en el chat de WhatsApp que se abrió (clip › Documento).`);const u=`https://wa.me/?text=${encodeURIComponent(bodyText())}`;if(!window.open(u,"_blank"))location.href=u}
}
$("wa").addEventListener("click",()=>sendVia("wa"));
$("mail2").addEventListener("click",()=>sendVia("mail"));
$("pdf").addEventListener("click",()=>{const r=makePdf();if(r){download(r.blob,r.name);msg("PDF descargado: "+r.name)}});
$("reset").addEventListener("click",()=>{try{$("dlg").showModal()}catch(e){}});
// the header button offers the same clean start from any step
document.getElementById("clrTop").addEventListener("click",()=>document.getElementById("reset").click());
$("dNo").addEventListener("click",()=>$("dlg").close());
$("dAll").addEventListener("click",()=>{st=BLANK();save();fill();$("dlg").close();go(0,-1)});
$("dMes").addEventListener("click",()=>{const k={};for(const x of KEEP)k[x]=st[x];st={...BLANK(),...k};save();fill();$("dlg").close();go(0,-1)});

fill();
go(Math.max(0,Math.min(+st.step||0,reached())),1);
}
