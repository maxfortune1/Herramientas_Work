{
const P=[
 {k:"gd",t:"Guía de despacho (GD)",short:"GD",lead:"Toma una foto de la guía de despacho completa, con los datos legibles.",file:"GD"},
 {k:"ck",t:"Checklist del tractocamión",short:"Checklist",lead:"Toma una foto del checklist del tractocamión, completo y firmado.",file:"Checklist"},
 {k:"fx",t:"Flexibles",short:"Flexibles",lead:"Toma una foto de los flexibles del equipo.",file:"Flexibles"}
];
const NAMES=["Datos","GD","Checklist","Flexibles","Enviar"];
const KEY="control-gd-v1";
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const stamp=d=>`${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const CAM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/></svg>';

$("photoSteps").innerHTML=P.map((p,i)=>`<section class="card step" data-k="${p.k}" aria-labelledby="t${i+1}">
<span class="kick">Paso ${i+2} de 5 · opcional</span>
<h2 id="t${i+1}">Foto: ${esc(p.t)}</h2>
<p class="lead">${esc(p.lead)} Si no tienes el documento, puedes seguir sin foto.</p>
<div class="box" id="box-${p.k}">
<label class="shot" for="cam-${p.k}">${CAM}<b>Tomar foto</b><small>Se abre la cámara del teléfono</small></label>
<div class="pic"><img id="img-${p.k}" alt="Foto: ${esc(p.t)}"><span class="stamp" id="ts-${p.k}"></span>
<div class="row"><label class="btn" for="cam-${p.k}">Tomar otra</label><button class="btn" type="button" data-view="${p.k}">Ver grande</button></div></div>
</div>
<input class="hidden-file" type="file" accept="image/*" capture="environment" id="cam-${p.k}" data-k="${p.k}" tabindex="-1">
<input class="hidden-file" type="file" accept="image/*" id="gal-${p.k}" data-k="${p.k}" tabindex="-1">
<button class="alt" type="button" data-gal="${p.k}">Elegir una foto de la galería</button>
<p class="err" id="e${i+1}" role="alert"></p>
</section>`).join("");

const steps=[...document.querySelectorAll(".step")];
$("dots").innerHTML=NAMES.map((n,i)=>`<li><button type="button" data-go="${i}" aria-label="Paso ${i+1}: ${n}">${i+1}</button>${n}</li>`).join("");

const BLANK=()=>({ts:"",nombre:"",transporte:"",jornada:"",turno:"",ph:{},step:0});
const TXT=["nombre","transporte"],RAD=["jornada"];
// Shift from the clock: A 08:00–15:30, B 15:30–23:00, C 23:00–06:30. 06:30–08:00 counts as A (arrival for the 1st shift).
const TURNOS={A:"1° Turno · 08:00 a 15:30 hrs.",B:"2° Turno · 15:30 a 23:00 hrs.",C:"3° Turno · 23:00 a 06:30 hrs."};
function turnoAt(d){const m=d.getHours()*60+d.getMinutes();return m>=930&&m<1380?"B":(m>=1380||m<390)?"C":"A"}
const parseTs=t=>{const x=/^(\d+)-(\d+)-(\d+) (\d+):(\d+)/.exec(t||"");return x?new Date(+x[3],x[2]-1,+x[1],+x[4],+x[5]):null};
function showTurno(){st.turno=turnoAt(parseTs(st.ts)||new Date());$("turnoOut").textContent=`Turno ${st.turno} · ${TURNOS[st.turno]}`}
let st=BLANK();
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));return true}catch(e){return false}}
try{const raw=localStorage.getItem(KEY);if(raw)st={...BLANK(),...JSON.parse(raw)}}catch(e){}

function fill(){
 TXT.forEach(n=>$(n).value=st[n]||"");showTs();
 RAD.forEach(n=>{document.querySelectorAll(`input[name=${n}]`).forEach(r=>r.checked=r.value===st[n])});
 P.forEach(p=>showPhoto(p.k));
}
function showTs(){const o=$("tsOut");o.textContent=st.ts?st.ts+" h":"Se registra al pasar al siguiente paso";o.classList.toggle("empty",!st.ts);showTurno()}
function showPhoto(k){
 const ph=st.ph[k];$(`box-${k}`).classList.toggle("has",!!ph);
 if(ph){$(`img-${k}`).src=ph.d;$(`ts-${k}`).textContent=ph.t}
 if(typeof steps!=="undefined")navLabel();
}
const okData=()=>st.nombre.trim()&&st.transporte.trim()&&st.jornada&&st.turno;
function valid(i){
 if(i===0)return okData()?"":"Completa nombre, transporte y jornada.";
 // GD, checklist and flexibles are optional: a missing document never blocks the report.
 return "";
}
const reached=()=>{let r=0;while(r<4&&!valid(r))r++;return r};
const hasPh=j=>j>=1&&j<=3&&!!st.ph[P[j-1].k];
function navLabel(){const i=st.step;$("next").textContent=i>=1&&i<=3&&!hasPh(i)?(i===3?"Seguir sin foto y revisar →":"Seguir sin foto →"):i===3?"Revisar y enviar →":"Siguiente →"}

function go(i,dir){
 st.step=i;save();
 steps.forEach((s,j)=>{s.classList.toggle("on",j===i);if(j===i)s.style.setProperty("--from",(dir<0?-40:40)+"px")});
 document.querySelectorAll("#dots li").forEach((li,j)=>{li.classList.toggle("on",j===i);li.classList.toggle("done",j!==i&&(j===0?!valid(0):hasPh(j)));li.querySelector("button").setAttribute("aria-current",j===i?"step":"false")});
 $("prev").disabled=i===0;
 $("nav").classList.toggle("last",i===4);
 navLabel();
 steps.forEach((_,j)=>{const e=$("e"+j);if(e)e.textContent=""});
 if(i===4)summary();
 window.scrollTo({top:0,behavior:calm?"auto":"smooth"});
}
function tryNext(){
 const i=st.step,m=valid(i);
 if(i>=4)return;
 if(m){const e=$("e"+i);e.textContent=m;const c=steps[i];c.classList.remove("shake");void c.offsetWidth;c.classList.add("shake");return}
 if(!st.ts){st.ts=stamp(new Date());showTs()}
 go(i+1,1);
}
$("next").addEventListener("click",tryNext);
$("prev").addEventListener("click",()=>{if(st.step>0)go(st.step-1,-1)});
$("dots").addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(!b)return;const j=+b.dataset.go;if(j<=reached()||j<st.step||(j===4&&reached()===4))go(j,j<st.step?-1:1)});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("input[type=text]")){e.preventDefault();const nx={nombre:"transporte"}[e.target.id];if(nx)$(nx).focus();else e.target.blur()}});

document.addEventListener("input",e=>{
 if(TXT.includes(e.target.id)){st[e.target.id]=e.target.value;save()}
});
document.addEventListener("change",e=>{
 const t=e.target;
 if(RAD.includes(t.name)){st[t.name]=t.value;save();$("e0").textContent=""}
 if(t.type==="file"&&t.files&&t.files[0])takePhoto(t.dataset.k,t.files[0],t);
});
document.addEventListener("click",e=>{
 const g=e.target.closest("[data-gal]");if(g)$(`gal-${g.dataset.gal}`).click();
 const v=e.target.closest("[data-view]");if(v)openView(v.dataset.view);
});

function shrink(file){
 return new Promise((res,rej)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
   const M=1600,s=Math.min(1,M/Math.max(img.naturalWidth,img.naturalHeight));
   const w=Math.round(img.naturalWidth*s),h=Math.round(img.naturalHeight*s);
   const c=document.createElement("canvas");c.width=w;c.height=h;
   const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
   URL.revokeObjectURL(url);res({d:c.toDataURL("image/jpeg",.72),w,h});
  };
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("img"))};
  img.src=url;
 });
}
async function takePhoto(k,file,input){
 const i=P.findIndex(p=>p.k===k)+1;
 try{
  const r=await shrink(file);
  st.ph[k]={...r,t:stamp(new Date())+" h"};
  if(!st.ts){st.ts=stamp(new Date());showTs()}
  showPhoto(k);$("e"+i).textContent="";
  if(!save())$("e"+i).textContent="La foto quedó en pantalla, pero el teléfono no tiene espacio para guardarla si se cierra la página.";
 }catch(err){$("e"+i).textContent="No se pudo leer la foto. Intenta tomarla de nuevo."}
 input.value="";
 if(k===$("view").dataset.k&&$("view").open)$("viewImg").src=st.ph[k].d;
}
function openView(k){const ph=st.ph[k];if(!ph)return;$("view").dataset.k=k;$("viewImg").src=ph.d;$("viewImg").alt="Foto: "+P.find(p=>p.k===k).t;try{$("view").showModal()}catch(e){}}
$("vClose").addEventListener("click",()=>$("view").close());
$("vRetake").addEventListener("click",()=>{const k=$("view").dataset.k;$("view").close();$(`cam-${k}`).click()});

const rowsData=ts=>[["Fecha y hora",ts],["Realizó",st.nombre],["Transporte",st.transporte],["Jornada",st.jornada],["Turno",st.turno?`${st.turno} · ${TURNOS[st.turno]}`:"-"]];
function summary(){
 $("sumDl").innerHTML=rowsData(st.ts?st.ts+" h":"-").map(([a,b])=>`<dt>${a}</dt><dd>${esc(b||"-")}</dd>`).join("");
 $("thumbs").innerHTML=P.map(p=>st.ph[p.k]?`<button type="button" data-view="${p.k}"><img src="${st.ph[p.k].d}" alt="Foto: ${esc(p.t)}"><span>${esc(p.short)}</span></button>`:`<div class="none"><i>Sin foto</i><span>${esc(p.short)}</span></div>`).join("");
 const no=P.filter(p=>!st.ph[p.k]);$("doneB").textContent=no.length?"Sin foto: "+no.map(p=>p.short).join(", "):"Control completo";$("doneB").classList.toggle("warn",no.length>0);
 $("msg").textContent="";
 $("inApp").hidden=!inApp;
 if(!st.celebrated){st.celebrated=true;save();confetti()}
}
const fileName=()=>`ControlGD_${(st.transporte||"transporte").trim().replace(/[^\wÁÉÍÓÚáéíóúÑñ-]+/g,"_").slice(0,30)}_${(st.ts||stamp(new Date())).replace(" ","_").replace(":","")}.pdf`;
function buildPdf(){
 const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});
 const W=210,H=297,M=14,BLUE=[0,138,216],DEEP=[0,107,168],INK=[46,52,56],MUT=[91,103,112],BT=[227,242,252],LN=[221,228,234];
 const head=(sub)=>{d.setFillColor(...BLUE);d.rect(0,0,W,24,"F");d.setTextColor(255,255,255);d.setFont("helvetica","bold");d.setFontSize(15);d.text("Control GD, Checklist y Flexible",M,12);d.setFont("helvetica","normal");d.setFontSize(9);d.text(sub,M,18.5)};
 head(`${st.transporte} · ${st.ts||""}`);
 const rows=[...rowsData(st.ts||"-"),["Generado",stamp(new Date())]];
 let y=32;d.setFontSize(10);
 rows.forEach(([a,b],i)=>{const x2=M+40;
  if(i%2===0){d.setFillColor(...BT);d.rect(M,y-5,W-2*M,8,"F")}
  d.setTextColor(...DEEP);d.setFont("helvetica","bold");d.text(a,M+2,y);
  d.setTextColor(...INK);d.setFont("helvetica","normal");d.text(String(b||"-"),x2,y);y+=8});
 d.setDrawColor(...LN);d.setLineWidth(.2);d.line(M,y-4,W-M,y-4);
 // Document checklist: what is attached and what is missing; only the photos we have get a page.
 const have=P.filter(p=>st.ph[p.k]),miss=P.filter(p=>!st.ph[p.k]);
 y+=4;d.setTextColor(...INK);d.setFont("helvetica","bold");d.setFontSize(12);d.text("Documentos",M,y);y+=6;
 d.setFontSize(10);
 P.forEach(p=>{const ok=!!st.ph[p.k];
  d.setFont("helvetica","normal");d.setTextColor(...INK);d.text(p.t,M+2,y);
  const lab=ok?"Incluido":"Falta",tw=d.getTextWidth(lab)+6;
  d.setFillColor(...(ok?[220,244,232]:[255,232,214]));d.roundedRect(W-M-tw,y-4.3,tw,6,1.5,1.5,"F");
  d.setFont("helvetica","bold");d.setTextColor(...(ok?[0,112,76]:[166,85,0]));d.text(lab,W-M-tw/2,y,{align:"center"});
  d.setDrawColor(...LN);d.line(M,y+2.5,W-M,y+2.5);y+=8});
 if(miss.length){
  const txt=d.splitTextToSize(`Faltan: ${miss.map(p=>p.t).join(", ")}.`,W-2*M-8);const bh=8+txt.length*5;
  d.setFillColor(255,241,221);d.roundedRect(M,y,W-2*M,bh,2,2,"F");
  d.setFont("helvetica","bold");d.setFontSize(10);d.setTextColor(166,85,0);d.text(txt,M+4,y+6.5);y+=bh+6;
 }else y+=2;
 have.forEach((p,i)=>{
  const ph=st.ph[p.k];
  // the first photo stays on page 1 only if it still has a useful size there
  if(i>0||H-16-(y+10)<120){d.addPage();head(`${st.transporte} · ${st.ts||""}`);y=34}
  d.setTextColor(...INK);d.setFont("helvetica","bold");d.setFontSize(13);d.text(`${i+1}. ${p.t}`,M,y);
  d.setFont("helvetica","normal");d.setFontSize(9);d.setTextColor(...MUT);d.text("Foto tomada: "+ph.t,M,y+5.5);
  y+=10;
  const maxW=W-2*M,maxH=H-16-y;const s=Math.min(maxW/ph.w,maxH/ph.h);const w=ph.w*s,h=ph.h*s;
  d.addImage(ph.d,"JPEG",M+(maxW-w)/2,y,w,h,undefined,"FAST");
 });
 const n=d.getNumberOfPages();
 for(let p=1;p<=n;p++){d.setPage(p);d.setFontSize(8);d.setTextColor(...MUT);d.text(`Control GD · ${st.nombre} · Página ${p} de ${n}`,W-M,H-6,{align:"right"})}
 return d;
}
const msg=t=>{$("msg").textContent=t};
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 try{return{blob:buildPdf().output("blob"),name:fileName()}}catch(e){msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const subject=()=>`Control GD, Checklist y Flexible – ${st.transporte} – ${st.ts}`;
const bodyText=()=>`Control GD, Checklist y Flexible\nFecha y hora: ${st.ts}\nRealizó: ${st.nombre}\nTransporte: ${st.transporte}\nJornada: ${st.jornada} · Turno: ${st.turno}\n\n${attached()}`;
function attached(){
 const lab={gd:"la guía de despacho",ck:"el checklist del tractocamión",fx:"los flexibles"},has=P.filter(p=>st.ph[p.k]),no=P.filter(p=>!st.ph[p.k]);
 const list=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" y "+a[a.length-1];
 let s=has.length?`Se adjunta el PDF con ${list(has.map(p=>lab[p.k]))}.`:"Se adjunta el PDF con los datos de la inspección.";
 if(no.length)s+=`\nSin foto: ${list(no.map(p=>p.short))}.`;
 return s;
}
// Browsers can only attach a file through the phone's share menu; there is no link that opens WhatsApp or mail with an attachment.
// So both buttons open that menu with the PDF; where it is not available, they download the PDF and open WhatsApp or mail with the text.
// WhatsApp keeps only the text and drops the file when both are shared together (always on Android, sometimes on iPhone),
// so for WhatsApp we share the PDF alone on every phone and copy the message to the clipboard to paste in the chat.
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
// Browsers inside other apps (WhatsApp, Instagram, Facebook, Gmail, LinkedIn, Android "wv") often cannot download files or open the share menu.
const inApp=/FBAN|FBAV|Instagram|WhatsApp|Line\/|LinkedInApp|GSA\/|Snapchat|TikTok|; wv\)/i.test(navigator.userAgent);
let busy=false; // a second tap while the share menu is opening makes it fail ("share already in progress")
async function sendVia(app){
 if(busy)return;
 const r=makePdf();if(!r)return;
 busy=true;try{await shareOrSend(app,r)}finally{busy=false}
}
async function shareOrSend(app,r){
 const file=new File([r.blob],r.name,{type:"application/pdf"});
 const wa=app!=="mail";
 const data=app==="mail"?{files:[file],title:subject(),text:bodyText()}:{files:[file]};
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  const copied=wa&&copyText(bodyText());
  try{await navigator.share(data);if(copied){msg("Listo. El resumen quedó copiado: pégalo en el chat de WhatsApp para enviarlo junto al PDF.");return}msg(app==="mail"?"Listo. Si no lo enviaste, vuelve a tocar Enviar por correo.":"Listo. Si no lo enviaste, vuelve a tocar Enviar por WhatsApp.");return}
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
$("dYes").addEventListener("click",()=>{
 try{localStorage.removeItem(KEY)}catch(e){}
 st=BLANK();
 fill();$("dlg").close();go(0,-1);
});

function confetti(){
 if(calm)return;const box=document.createElement("div");box.className="confetti";box.setAttribute("aria-hidden","true");
 const C=["#008AD8","#2EC5F2","#00B37A","#F6C86B","#FFFFFF","#5CB8EE"];
 for(let i=0;i<80;i++){const p=document.createElement("i");p.style.left=Math.random()*100+"vw";p.style.background=C[i%C.length];
  p.style.setProperty("--dx",(Math.random()*160-80)+"px");p.style.setProperty("--r",(Math.random()*900-450)+"deg");
  p.style.setProperty("--t",(1.8+Math.random()*1.6)+"s");p.style.animationDelay=Math.random()*.4+"s";box.appendChild(p)}
 document.body.appendChild(box);setTimeout(()=>box.remove(),4200);
}

fill();
setInterval(()=>{if(!st.ts)showTurno()},60000);
go(Math.max(0,Math.min(+st.step||0,reached(),4)),1);
}
