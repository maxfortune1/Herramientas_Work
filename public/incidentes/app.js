{
/* Informe ejecutivo de incidentes (HSEQ): the ULOG "Reporte ejecutivo de investigación" filled step by step on the
   phone, saved on the device, and printed as a landscape PDF with the same sections and tables. */
const NAMES=["Datos","Personas","Hechos","Fotos","Evidencia","Causas","Acciones","Enviar"];
const LAST=NAMES.length-1;
const KEY="incidentes-v1",MAXF=8,MAXI=12;
const TXT=["titulo","num","tipo","fecha","hora","empresa","area","contratista","lugar","aprob","cons","grav","desc","pqP","fuente","peligro","actividad"];
const CLAS=["Cuasi Accidente","Incidente","Accidente sin tiempo perdido","Accidente con tiempo perdido","Daño material","Incidente ambiental"];
const DL={
 caInm:["Acción subestándar","Condición subestándar"],
 caBas:["Factor personal","Factor del trabajo"],
 caInt:["Método de trabajo","Supervisión","Comunicación","Equipos","Entorno"],
 caFc:["Programa inadecuado","Estándares inadecuados","Incumplimiento de estándares"]
};
// one entry per repeatable list: fields [key, label, kind, wide]
const LISTS={
 inv:{f:[["n","Lesionado o involucrado","t",1],["c","Cargo","t",1],["e","Edad","n"],["a","Antigüedad (meses)","n"],["t","Turno","turno"]],c:3},
 sup:{f:[["n","Supervisor directo","t"],["c","Cargo","t"]]},
 com:{f:[["n","Nombre","t"],["c","Cargo","t"]]},
 inm:{f:[["d","Acción inmediata","a",1]],c:1},
 evDec:{f:[["t","Transcripción de la declaración","a",1],["e","Evidencia","t",1]],c:1},
 evEq:{f:[["t","Equipo y herramienta","t"],["e","Evidencia","t"]]},
 evMat:{f:[["t","Material, manual o documento","t"],["e","Evidencia","t"]]},
 evAmb:{f:[["t","Ambiente de trabajo y organización","t"],["e","Evidencia","t"]]},
 caInm:{f:[["d","Descripción","a",1],["c","Causa inmediata","dl",1]],c:1},
 caInt:{f:[["d","Descripción","a",1],["c","Causa intermedia","dl",1]],c:1},
 caBas:{f:[["d","Descripción","a",1],["c","Causa básica","dl",1]],c:1},
 caFc:{f:[["d","Descripción","a",1],["c","Falta de control","dl",1]],c:1},
 acc:{f:[["a","Acción","a",1],["r","Responsable","t",1],["fc","Fecha compromiso","date"],["fx","Fecha cierre","date"],["e","Estado","estado",1]],c:2}
};
const ESTADOS=["Pendiente","En proceso","Cerrada"];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const dmy=iso=>iso&&/^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.slice(8,10)+"-"+iso.slice(5,7)+"-"+iso.slice(0,4):(iso||"");
const nowStamp=()=>{const d=new Date();return `${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`};
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const CAM='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/></svg>';

const BLANK=()=>{const o={step:0,clas:"",alto:"",fotos:[],pq:["","","","",""],acBad:{t:"",ph:null},acGood:{t:"",ph:null}};
 for(const k of TXT)o[k]="";o.empresa="ULOG";for(const k in LISTS)o[k]=[];return o};
let st=BLANK();
try{const raw=localStorage.getItem(KEY);if(raw){const s=JSON.parse(raw);st={...BLANK(),...s};for(const k in LISTS)if(!Array.isArray(st[k]))st[k]=[];if(!Array.isArray(st.pq)||st.pq.length!==5)st.pq=["","","","",""]}}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));return true}catch(e){return false}}

/* ---------- repeatable lists ---------- */
function fieldHtml(list,i,[k,lab,kind,wide],v){
 const a=`data-l="${list}" data-i="${i}" data-f="${k}" aria-label="${esc(lab)} ${i+1}"`;
 let ctl;
 if(kind==="a")ctl=`<textarea ${a} rows="2">${esc(v)}</textarea>`;
 else if(kind==="n")ctl=`<input type="text" inputmode="numeric" ${a} value="${esc(v)}" autocomplete="off">`;
 else if(kind==="date")ctl=`<input type="date" ${a} value="${esc(v)}">`;
 else if(kind==="estado")ctl=`<select ${a}><option value="">Sin registro</option>${ESTADOS.map(o=>`<option${o===v?" selected":""}>${o}</option>`).join("")}</select>`;
 else if(kind==="turno")ctl=`<input type="text" list="dlTurno" ${a} value="${esc(v)}" autocomplete="off">`;
 else if(kind==="dl")ctl=`<input type="text" list="dl-${list}" ${a} value="${esc(v)}" autocomplete="off" placeholder="${esc((DL[list]||[]).join(" / "))}">`;
 else ctl=`<input type="text" ${a} value="${esc(v)}" autocomplete="off">`;
 return `<label class="${wide?"w2 ":""}${wide&&kind==="a"?"w":""}">${esc(lab)}${ctl}</label>`;
}
function renderList(k){
 const L=LISTS[k],box=document.querySelector(`[data-list="${k}"]`);if(!box)return;
 box.innerHTML=st[k].map((row,i)=>`<div class="item"><span class="no">${i+1}</span><div class="flds" style="--c:${L.c||2}">${L.f.map(f=>fieldHtml(k,i,f,row[f[0]]||"")).join("")}</div><button class="rm" type="button" data-rm="${k}" data-i="${i}" aria-label="Quitar ${i+1}">×</button></div>`).join("");
 const add=document.querySelector(`[data-add="${k}"]`);if(add)add.disabled=st[k].length>=MAXI;
}
// suggestion lists for the cause types
document.body.insertAdjacentHTML("beforeend",Object.keys(DL).map(k=>`<datalist id="dl-${k}">${DL[k].map(o=>`<option value="${esc(o)}">`).join("")}</datalist>`).join(""));

/* ---------- photos ---------- */
function shrink(file,M=1400){
 return new Promise((res,rej)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const s=Math.min(1,M/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*s),h=Math.round(img.naturalHeight*s);
   const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
   URL.revokeObjectURL(url);res({d:c.toDataURL("image/jpeg",.7),w,h})};
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("img"))};img.src=url;
 });
}
function renderFotos(){
 $("fotos").innerHTML=st.fotos.map((p,i)=>`<figure><img src="${p.d}" alt="Foto ${i+1}"><button class="del" type="button" data-delf="${i}" aria-label="Quitar foto ${i+1}">×</button><figcaption><input type="text" data-nf="${i}" value="${esc(p.n||"")}" placeholder="Nota de la foto ${i+1} (opcional)" aria-label="Nota de la foto ${i+1}"></figcaption></figure>`).join("");
 $("nFotos").textContent=st.fotos.length?`${st.fotos.length} de ${MAXF} fotos`:"Sin fotos todavía.";
}
function renderAc(){
 for(const[k,id,ph] of [["acBad","acBad","Ej: Ingresar a la celda sin verificar la distancia con la carga contigua"],["acGood","acGood","Ej: Ingresar a la celda a velocidad reducida, con señalero y distancia de seguridad"]]){
  const o=st[k];
  $(id).innerHTML=`<textarea data-ac="${k}" aria-label="${k==="acBad"?"Acción o condición incorrecta":"Acción o condición correcta"}" placeholder="${esc(ph)}">${esc(o.t)}</textarea>`
   +(o.ph?`<img src="${o.ph.d}" alt="Foto">`:"")
   +`<div class="pb"><label class="btn" for="cam-${k}">${CAM}${o.ph?"Cambiar foto":"Foto"}</label><label class="btn" for="gal-${k}">Galería</label>${o.ph?`<button class="btn" type="button" data-acdel="${k}">Quitar</button>`:""}</div>`
   +`<input class="hidden-file" type="file" accept="image/*" capture="environment" id="cam-${k}" data-ph="${k}" tabindex="-1"><input class="hidden-file" type="file" accept="image/*" id="gal-${k}" data-ph="${k}" tabindex="-1">`;
 }
}
async function addPhotos(target,files,input){
 const err=$("e"+st.step);if(err)err.textContent="";
 for(const f of files){
  try{
   if(target==="fotos"){if(st.fotos.length>=MAXF){if(err)err.textContent=`Máximo ${MAXF} fotos.`;break}st.fotos.push({...(await shrink(f)),n:""})}
   else st[target].ph=await shrink(f,1200);
  }catch(e){if(err)err.textContent="No se pudo leer la foto. Intenta otra vez."}
 }
 input.value="";
 if(!save()&&err)err.textContent="Las fotos quedaron en pantalla, pero el equipo no tiene espacio para guardarlas si se cierra la página.";
 target==="fotos"?renderFotos():renderAc();
}

/* ---------- filling the form ---------- */
function fill(){
 for(const k of TXT)$(k).value=st[k]||"";
 $("clasSeg").innerHTML=CLAS.map(c=>`<label><input type="radio" name="clas" value="${esc(c)}"${st.clas===c?" checked":""}><span>${esc(c)}</span></label>`).join("");
 document.querySelectorAll('input[name=alto]').forEach(r=>r.checked=r.value===st.alto);
 $("pq").innerHTML=st.pq.map((v,i)=>`<label><span>¿Por qué? ${i+1}</span><textarea data-pq="${i}" rows="1" placeholder="${i===0?"¿Por qué ocurrió el problema?":"¿Por qué ocurrió lo anterior?"}">${esc(v)}</textarea></label>`).join("");
 for(const k in LISTS)renderList(k);
 renderFotos();renderAc();
}

/* ---------- steps ---------- */
const steps=[...document.querySelectorAll(".step")];
$("dots").innerHTML=NAMES.map((n,i)=>`<li><button type="button" data-go="${i}" aria-label="Paso ${i+1}: ${n}">${i+1}</button>${n}</li>`).join("");
function valid(i){
 if(i===0){const m=[];if(!st.titulo.trim())m.push("título");if(!st.tipo)m.push("tipo de incidente");if(!st.fecha)m.push("fecha");if(!st.hora)m.push("hora");if(!st.lugar.trim())m.push("lugar de ocurrencia");return m.length?"Falta: "+m.join(", ")+".":""}
 if(i===2){const m=[];if(!st.clas)m.push("clasificación");if(!st.desc.trim())m.push("descripción");return m.length?"Falta: "+m.join(", ")+".":""}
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
 const t=e.target;
 if(TXT.includes(t.id)){st[t.id]=t.value;save();const er=$("e"+st.step);if(er)er.textContent="";return}
 if(t.name==="clas"){st.clas=t.value;save();return}
 if(t.name==="alto"){st.alto=t.value;save();return}
 if(t.dataset.l){const row=st[t.dataset.l][+t.dataset.i];if(row){row[t.dataset.f]=t.value;save()}return}
 if(t.dataset.pq!=null){st.pq[+t.dataset.pq]=t.value;save();return}
 if(t.dataset.nf!=null){st.fotos[+t.dataset.nf].n=t.value;save();return}
 if(t.dataset.ac){st[t.dataset.ac].t=t.value;save();return}
}
document.addEventListener("input",onField);
document.addEventListener("change",e=>{
 const t=e.target;
 if(t.type==="file"&&t.files&&t.files.length){addPhotos(t.dataset.ph,[...t.files],t);return}
 onField(e);
});
document.addEventListener("click",e=>{
 const a=e.target.closest("[data-add]");
 if(a){const k=a.dataset.add;if(st[k].length>=MAXI)return;st[k].push({});save();renderList(k);
  const box=document.querySelector(`[data-list="${k}"]`),f=box.lastElementChild&&box.lastElementChild.querySelector("input,textarea,select");if(f)f.focus();return}
 const r=e.target.closest("[data-rm]");
 if(r){const k=r.dataset.rm;st[k].splice(+r.dataset.i,1);save();renderList(k);return}
 const df=e.target.closest("[data-delf]");if(df){st.fotos.splice(+df.dataset.delf,1);save();renderFotos();return}
 const ad=e.target.closest("[data-acdel]");if(ad){st[ad.dataset.acdel].ph=null;save();renderAc();return}
});

/* ---------- summary ---------- */
const filled=row=>Object.values(row||{}).some(v=>String(v||"").trim());
const rowsOf=k=>st[k].filter(filled);
function summary(){
 const d=[["Incidente",(st.num?"N° "+st.num+" · ":"")+st.titulo],["Tipo",st.tipo],["Fecha y hora",`${dmy(st.fecha)} ${st.hora}`],["Lugar",st.lugar],["Área",st.area||"Sin registro"],["Clasificación",st.clas],["Gravedad",st.grav||"Sin registro"]];
 $("sumDl").innerHTML=d.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b||"-")}</dd>`).join("");
 const n=k=>rowsOf(k).length,ev=n("evDec")+n("evEq")+n("evMat")+n("evAmb"),ca=n("caInm")+n("caInt")+n("caBas")+n("caFc"),pq=st.pq.filter(x=>x.trim()).length;
 const pl=(x,a,b)=>`${x} ${x===1?a:b}`;
 const items=[[n("inv")+n("sup"),`${pl(n("inv"),"involucrado","involucrados")} y ${pl(n("sup"),"supervisor","supervisores")}`,"Involucrados y supervisores"],[n("inm"),pl(n("inm"),"acción inmediata","acciones inmediatas"),"Acciones inmediatas"],[st.fotos.length,pl(st.fotos.length,"foto","fotos"),"Fotografías"],
  [n("com"),`Comisión investigadora: ${n("com")}`,"Comisión investigadora"],[ev,pl(ev,"evidencia","evidencias"),"Evidencia recolectada"],[pq,`5 ¿por qué?: ${pq} de 5`,"5 ¿por qué?"],[ca,pl(ca,"causa","causas"),"Causas"],[n("acc"),pl(n("acc"),"acción correctiva","acciones correctivas"),"Acciones correctivas"],
  [st.fuente||st.peligro||st.actividad||st.acBad.t||st.acGood.t?1:0,"Aprendizaje","Aprendizaje"]];
 $("chk").innerHTML=items.map(([v,t,e])=>`<li class="${v?"":"no"}">${esc(v?t:e+": sin registro")}</li>`).join("");
 $("msg").textContent="";
}

/* ---------- PDF: same sections as the investigation report, landscape A4 ---------- */
function buildPdf(){
 const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4",orientation:"landscape"});
 const W=297,H=210,M=14,NAVY=[11,47,78],BLUE=[0,138,216],INK=[46,52,56],MUT=[110,122,132],ROW=[244,246,249],LINE=[221,228,234];
 const SR="Sin registro";
 let section="";const headed=new Set();
 const header=()=>{
  const pg=d.getCurrentPageInfo().pageNumber;if(headed.has(pg))return;headed.add(pg);
  // brand mark: a blue hexagon with the company name, then the section title
  const cx=M+5,cy=13,r=5;d.setDrawColor(...BLUE);d.setLineWidth(1.1);
  const pts=[...Array(6)].map((_,k)=>[cx+r*Math.cos(Math.PI/6+k*Math.PI/3),cy+r*Math.sin(Math.PI/6+k*Math.PI/3)]);
  for(let k=0;k<6;k++){const a=pts[k],b=pts[(k+1)%6];d.line(a[0],a[1],b[0],b[1])}
  d.setLineWidth(.6);const r2=2.6,p2s=[...Array(6)].map((_,k)=>[cx+r2*Math.cos(Math.PI/6+k*Math.PI/3),cy+r2*Math.sin(Math.PI/6+k*Math.PI/3)]);
  for(let k=0;k<6;k++){const a=p2s[k],b=p2s[(k+1)%6];d.line(a[0],a[1],b[0],b[1])}
  d.setTextColor(...NAVY);d.setFont("helvetica","bold");d.setFontSize(15);d.text((st.empresa||"ULOG").trim().slice(0,24),M+13,15.2);
  d.setFont("helvetica","bold");d.setFontSize(14);d.setTextColor(...INK);if(section)d.text(section,M,27);
  d.setFont("helvetica","normal");d.setFontSize(8.5);d.setTextColor(...MUT);d.text("Reporte ejecutivo de investigación",W-M,section?27:22,{align:"right"});
  d.setDrawColor(...LINE);d.setLineWidth(.35);d.line(M,30,W-M,30);
  d.setFillColor(...BLUE);d.rect(M,29.6,28,.9,"F");
 };
 const page=t=>{if(d.__used)d.addPage();d.__used=true;section=t;header()};
 const TOP=35;
 const base={margin:{left:M,right:M,top:TOP,bottom:14},styles:{fontSize:9,cellPadding:2.2,textColor:INK,lineColor:LINE,lineWidth:.15,valign:"middle"},
  headStyles:{fillColor:NAVY,textColor:255,fontStyle:"bold",halign:"center",lineColor:[255,255,255],lineWidth:.3},bodyStyles:{fillColor:ROW},alternateRowStyles:{fillColor:[255,255,255]},didDrawPage:()=>header()};
 // an empty table keeps its column widths: "Sin registro" goes in the first text column
 const empty=n=>[[...Array(n)].map((_,i)=>i===(n>2?1:0)?{content:SR,styles:{textColor:MUT,fontStyle:"italic",halign:"center"}}:"")];
 const y=()=>d.lastAutoTable?d.lastAutoTable.finalY+5:TOP;
 const table=(head,body,opts={})=>{d.autoTable({...base,startY:opts.startY??y(),head:[head],body:body.length?body:empty(head.length),columnStyles:opts.cols||{},...(opts.extra||{})})};
 const nCol={0:{cellWidth:12,halign:"center"}};
 const v=x=>String(x??"").trim()||SR;

 // 1. cover
 page("");
 d.setTextColor(...INK);d.setFont("helvetica","normal");d.setFontSize(19);
 const tl=d.splitTextToSize(st.titulo||"Incidente",W-80);d.text(tl,W/2,44,{align:"center"});
 const cw=150;
 d.autoTable({...base,startY:44+tl.length*8+4,margin:{left:(W-cw)/2,right:(W-cw)/2,top:TOP},theme:"plain",
  styles:{fontSize:10.5,cellPadding:{top:2.6,bottom:2.6,left:4,right:4},textColor:INK,fontStyle:"bold",lineColor:LINE,lineWidth:{bottom:.2}},
  columnStyles:{0:{cellWidth:62},1:{halign:"right"}},
  body:[["Número del incidente :",v(st.num)],["Tipo de incidente :",v(st.tipo)],["Empresa :",v(st.empresa)],["Área organizacional :",v(st.area)],["Empresa contratista :",v(st.contratista)],["Lugar de ocurrencia :",v(st.lugar)],["Aprobado por :",v(st.aprob)],["Fecha incidente :",v(dmy(st.fecha))],["Hora incidente :",v(st.hora)]]});
 d.setDrawColor(...LINE);d.setLineWidth(.3);const fy=d.lastAutoTable.finalY;d.roundedRect((W-cw)/2,44+tl.length*8+4,cw,fy-(44+tl.length*8+4),1.5,1.5,"S");

 // 2. people
 page("Antecedentes Generales");d.lastAutoTable=null;
 table(["N°","Lesionado o involucrado","Cargo","Edad","Antigüedad en la empresa (meses)","Turno"],rowsOf("inv").map((r,i)=>[i+1,v(r.n),v(r.c),r.e||"",r.a||"",r.t||""]),{cols:{...nCol,3:{cellWidth:18,halign:"center"},4:{cellWidth:50,halign:"center"},5:{cellWidth:20,halign:"center"}},extra:{bodyStyles:{fillColor:ROW,halign:"center"}}});
 table(["N°","Supervisor directo","Cargo"],rowsOf("sup").map((r,i)=>[i+1,v(r.n),v(r.c)]),{cols:nCol,extra:{bodyStyles:{fillColor:ROW,halign:"center"}}});

 // 3. the event
 page("Antecedentes del Incidente");d.lastAutoTable=null;
 const pair=(a,b,va,vb,wa)=>table([a,b],[[v(va),v(vb)]],{cols:{0:{cellWidth:wa||(W-2*M)/2}},extra:{headStyles:{...base.headStyles,fontSize:10.5},bodyStyles:{fillColor:ROW,halign:"center"}}});
 pair("Fecha","Área organizacional",dmy(st.fecha)+(st.hora?" "+st.hora:""),st.area,80);
 pair("Título","Tipo incidente",st.titulo,st.tipo,170);
 pair("Clasificación","Consecuencia",st.clas,st.cons);
 pair("Alto potencial","Gravedad del evento",st.alto,st.grav,125);
 table(["Descripción"],[[v(st.desc)]],{extra:{headStyles:{...base.headStyles,halign:"left",fontSize:10.5},bodyStyles:{fillColor:ROW,cellPadding:3.2,fontSize:9.5}}});
 table(["N°","Acciones inmediatas"],rowsOf("inm").map((r,i)=>[i+1,v(r.d)]),{cols:nCol,extra:{headStyles:{...base.headStyles,halign:"left"}}});

 // 4. photos
 page("Fotografías");d.lastAutoTable=null;
 if(!st.fotos.length)table(["N°","Fotografía"],[],{cols:nCol});
 else{
  const cols=3,gap=6,cwid=(W-2*M-gap*(cols-1))/cols,ch=cwid*.72;let yy=TOP;
  st.fotos.forEach((p,i)=>{
   const c=i%cols;if(c===0&&i>0)yy+=ch+16;
   if(yy+ch+14>H-14){d.addPage();header();yy=TOP}
   const x=M+c*(cwid+gap);
   d.setFillColor(...ROW);d.setDrawColor(...LINE);d.setLineWidth(.2);d.roundedRect(x,yy,cwid,ch+12,1.5,1.5,"FD");
   const s=Math.min((cwid-4)/p.w,(ch-4)/p.h),w=p.w*s,h=p.h*s;d.addImage(p.d,"JPEG",x+(cwid-w)/2,yy+2+(ch-4-h)/2,w,h,undefined,"FAST");
   d.setFillColor(...NAVY);d.circle(x+5,yy+ch+5.5,2.6,"F");d.setTextColor(255,255,255);d.setFont("helvetica","bold");d.setFontSize(7.5);d.text(String(i+1),x+5,yy+ch+6.6,{align:"center"});
   d.setTextColor(...INK);d.setFont("helvetica","normal");d.setFontSize(8.5);d.text(d.splitTextToSize(p.n||"",cwid-14).slice(0,2),x+10,yy+ch+6.4);
  });
 }

 // 5. commission and evidence
 page("Comisión Investigadora");d.lastAutoTable=null;
 table(["N°","Nombre","Cargo"],rowsOf("com").map((r,i)=>[i+1,v(r.n),v(r.c)]),{cols:nCol,extra:{bodyStyles:{fillColor:ROW,halign:"center"}}});
 section="Evidencia Recolectada";
 d.setFont("helvetica","bold");d.setFontSize(13);d.setTextColor(...INK);
 let ey=y()+4;if(ey>H-40){d.addPage();header();ey=TOP+4}else d.text("Evidencia Recolectada",M,ey-1);
 d.lastAutoTable.finalY=ey;
 table(["N°","Declaración o reuniones con el involucrado","Evidencia"],rowsOf("evDec").map((r,i)=>[i+1,v(r.t),r.e||""]),{cols:{...nCol,2:{cellWidth:60}}});
 table(["N°","Equipos y herramientas","Evidencia"],rowsOf("evEq").map((r,i)=>[i+1,v(r.t),r.e||""]),{cols:{...nCol,2:{cellWidth:60}}});
 table(["N°","Materiales, manuales y documentos","Evidencia"],rowsOf("evMat").map((r,i)=>[i+1,v(r.t),r.e||""]),{cols:{...nCol,2:{cellWidth:60}}});
 table(["N°","Ambiente de trabajo y organización","Evidencia"],rowsOf("evAmb").map((r,i)=>[i+1,v(r.t),r.e||""]),{cols:{...nCol,2:{cellWidth:60}}});

 // 6. five whys and causes
 page("5 ¿Por qué?");d.lastAutoTable=null;
 const pqRows=[];// header row of this table has an empty first cell
if(st.pqP.trim())pqRows.push([{content:"Problema",styles:{fontStyle:"bold",textColor:NAVY}},st.pqP.trim()]);
 st.pq.forEach((x,i)=>{if(x.trim())pqRows.push([{content:`¿Por qué? ${i+1}`,styles:{fontStyle:"bold",textColor:NAVY}},x.trim()])});
 table(["","Respuesta"],pqRows,{cols:{0:{cellWidth:34,halign:"center"}}});
 section="Causas";
 d.setFont("helvetica","bold");d.setFontSize(13);d.setTextColor(...INK);
 let cy2=y()+4;if(cy2>H-40){d.addPage();header();cy2=TOP+4}else d.text("Causas",M,cy2-1);
 d.lastAutoTable.finalY=cy2;
 for(const[k,t] of [["caInm","Causa inmediata"],["caInt","Causa intermedia"],["caBas","Causa básica"],["caFc","Falta de control"]])
  table(["N°","Descripción",t],rowsOf(k).map((r,i)=>[i+1,v(r.d),r.c||""]),{cols:{...nCol,2:{cellWidth:95}}});

 // 7. corrective actions
 page("Acciones Correctivas y/o Preventivas");d.lastAutoTable=null;
 const EC={"Cerrada":[0,135,80],"En proceso":[176,110,0],"Pendiente":[200,40,50]};
 table(["N°","Acción","Responsable","Fecha compromiso","Fecha cierre","Estado"],rowsOf("acc").map((r,i)=>[i+1,v(r.a),r.r||"",dmy(r.fc),dmy(r.fx),r.e||""]),
  {cols:{...nCol,2:{cellWidth:50},3:{cellWidth:32,halign:"center"},4:{cellWidth:28,halign:"center"},5:{cellWidth:26,halign:"center",fontStyle:"bold"}},
   extra:{didParseCell:h=>{if(h.section==="body"&&h.column.index===5&&EC[h.cell.raw])h.cell.styles.textColor=EC[h.cell.raw]}}});

 // 8. learning
 page("Aprendizaje");d.lastAutoTable=null;
 for(const[t,x] of [["FUENTE O AGENTE DE LA INTERACCIÓN",st.fuente],["PELIGRO RELACIONADO CON EL INCIDENTE",st.peligro],["ACTIVIDAD RELACIONADA ESPECÍFICA",st.actividad]])
  d.autoTable({...base,startY:y(),body:[[t,x.trim()||SR]],columnStyles:{0:{cellWidth:150,fillColor:NAVY,textColor:255,fontStyle:"bold",halign:"center"},1:{fontStyle:x.trim()?"normal":"italic",textColor:x.trim()?INK:MUT}},styles:{...base.styles,fontSize:10,cellPadding:3}});
 let ay=y()+3;const bw=(W-2*M-8)/2;
 const box=(o,x,title,col)=>{
  let yy=ay;d.setFillColor(...col);d.roundedRect(x,yy,bw,9,2,2,"F");d.setTextColor(255,255,255);d.setFont("helvetica","bold");d.setFontSize(10.5);d.text(title,x+bw/2,yy+6.1,{align:"center"});
  yy+=12;d.setTextColor(...(o.t.trim()?INK:MUT));d.setFont("helvetica",o.t.trim()?"normal":"italic");d.setFontSize(9.5);
  const lines=d.splitTextToSize(o.t.trim()||SR,bw-4).slice(0,10);d.text(lines,x+2,yy+3);yy+=lines.length*4.4+4;
  if(o.ph){const maxH=H-16-yy,s=Math.min((bw-4)/o.ph.w,maxH/o.ph.h);if(s>0&&maxH>20){const w=o.ph.w*s,h=o.ph.h*s;d.addImage(o.ph.d,"JPEG",x+(bw-w)/2,yy,w,h,undefined,"FAST");yy+=h}}
  return yy;
 };
 if(ay>H-60){d.addPage();header();ay=TOP}
 box(st.acBad,M,"ACCIÓN O CONDICIÓN INCORRECTA",[215,38,61]);
 box(st.acGood,M+bw+8,"ACCIÓN O CONDICIÓN CORRECTA",[30,158,74]);

 const n=d.getNumberOfPages(),gen=nowStamp();
 for(let p=1;p<=n;p++){d.setPage(p);d.setFont("helvetica","normal");d.setFontSize(7.5);d.setTextColor(...MUT);
  d.text(`Informe ejecutivo de incidentes${st.num?" · N° "+st.num:""} · ${(st.titulo||"").slice(0,60)}`,M,H-6);
  d.text(`Generado ${gen} · Página ${p} de ${n}`,W-M,H-6,{align:"right"})}
 return d;
}
const msg=t=>{$("msg").textContent=t};
const fileName=()=>`Informe_incidente_${(st.num?st.num+"_":"")+(st.titulo||"incidente").trim().replace(/[^\wÑñáéíóúÁÉÍÓÚ-]+/g,"_").slice(0,40)}_${dmy(st.fecha)||"sin_fecha"}.pdf`;
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 try{return{blob:buildPdf().output("blob"),name:fileName()}}catch(e){console.error(e);msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const subject=()=>`Informe ejecutivo de incidente${st.num?" N° "+st.num:""} – ${st.titulo} – ${dmy(st.fecha)}`;
const bodyText=()=>[`*Informe ejecutivo de incidente${st.num?" N° "+st.num:""}*`,st.titulo,`Tipo: ${st.tipo}`,`Fecha: ${dmy(st.fecha)} ${st.hora}`,`Lugar: ${st.lugar}`,...(st.area?[`Área: ${st.area}`]:[]),
 `Clasificación: ${st.clas}${st.grav?" · Gravedad: "+st.grav:""}${st.alto?" · Alto potencial: "+st.alto:""}`,``,`Descripción: ${st.desc.trim()}`,
 ...(rowsOf("inm").length?[``,`Acciones inmediatas:`,...rowsOf("inm").map((r,i)=>`${i+1}. ${r.d||""}`)]:[]),
 ...(rowsOf("acc").length?[``,`Acciones correctivas: ${rowsOf("acc").length}`]:[]),``,`Se adjunta el informe en PDF.`].join("\n");
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
let busy=false; // a second tap while the share menu is opening makes it fail ("share already in progress")
async function sendVia(app){
 if(busy)return;
 const r=makePdf();if(!r)return;
 busy=true;try{await shareOrSend(app,r)}finally{busy=false}
}
async function shareOrSend(app,r){
 const file=new File([r.blob],r.name,{type:"application/pdf"}),wa=app!=="mail";
 // WhatsApp drops the PDF when text goes with it: share the file alone and copy the summary to paste
 const data=wa?{files:[file]}:{files:[file],title:subject(),text:bodyText()};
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
$("dYes").addEventListener("click",()=>{try{localStorage.removeItem(KEY)}catch(e){}st=BLANK();fill();$("dlg").close();go(0,-1)});

fill();
go(Math.max(0,Math.min(+st.step||0,reached())),1);
}
