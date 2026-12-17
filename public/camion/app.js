{
/* Chequeo fotográfico de camión: every photo is sealed on the image itself with the angle, the exact date and time
   it was added, who took it and the plate, so the seal travels with the photo wherever it is shared. */
const SLOTS=[
 {k:"frente",t:"Frente",req:1},{k:"izq",t:"Lado izquierdo",req:1},{k:"atras",t:"Atrás",req:1},{k:"der",t:"Lado derecho",req:1},
 {k:"pat",t:"Patente tracto"},{k:"patr",t:"Patente rampla"}
];
const NAMES=["Datos","Camión","Carga","Enviar"];
const KEY="camion-v1",WHO="camion-quien",MAXC=10;
const TXT=["nombre","cargo","patente","rampla","empresa","conductor","guia","obs"];
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const stamp=d=>`${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
const stampS=d=>stamp(d)+":"+p2(d.getSeconds());
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const CAM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.4-2h6.6l1.4 2h1.8A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.8"/></svg>';

const BLANK=()=>({ts:"",nombre:"",cargo:"",patente:"",rampla:"",empresa:"",conductor:"",guia:"",obs:"",ph:{},carga:[],step:0});
let st=BLANK();
try{const raw=localStorage.getItem(KEY);if(raw)st={...BLANK(),...JSON.parse(raw)}}catch(e){}
try{const w=JSON.parse(localStorage.getItem(WHO)||"{}");if(!st.nombre)st.nombre=w.nombre||"";if(!st.cargo)st.cargo=w.cargo||""}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));return true}catch(e){return false}}

/* ---------- Rendering ---------- */
function renderSlots(){
 $("slots").innerHTML=SLOTS.map(s=>{const p=st.ph[s.k];
  return `<div class="slot${p?" has":""}">${p
   ?`<img src="${p.d}" alt="Foto: ${esc(s.t)}" data-view="${s.k}"><div class="cap"><span><b>${esc(s.t)}</b><small>${esc(p.t.slice(11))}</small></span><label class="mini ico" for="cam-${s.k}" aria-label="Cambiar foto: ${esc(s.t)}" title="Cambiar foto">${CAM}</label></div>`
   :`<label class="take" for="cam-${s.k}">${CAM}<b>${esc(s.t)}</b>${s.req?'<span class="req">Obligatoria</span>':'<small>Opcional</small>'}</label><div class="cap" style="justify-content:center"><button class="mini" type="button" data-gal="${s.k}">Desde galería</button></div>`}
  <input class="hidden-file" type="file" accept="image/*" capture="environment" id="cam-${s.k}" data-slot="${s.k}" data-src="cámara" tabindex="-1">
  <input class="hidden-file" type="file" accept="image/*" id="gal-${s.k}" data-slot="${s.k}" data-src="galería" tabindex="-1"></div>`}).join("");
}
function renderLoad(){
 $("load").innerHTML=st.carga.map((p,i)=>`<figure><img src="${p.d}" alt="Carga ${i+1}" data-view="c${i}"><button class="del" type="button" data-del="${i}" aria-label="Quitar foto ${i+1}">×</button>
<figcaption>Carga ${i+1} · ${esc(p.t.slice(11))}${p.src==="galería"?" · galería":""}<input type="text" data-nota="${i}" value="${esc(p.nota||"")}" placeholder="Nota (opcional)" aria-label="Nota de la foto ${i+1}"></figcaption></figure>`).join("");
 $("cargaCount").textContent=st.carga.length?`${st.carga.length} de ${MAXC} fotos`:"";
}
function showTs(){const o=$("tsOut");o.textContent=st.ts?st.ts+" h":"Se registra al pasar al siguiente paso";o.classList.toggle("empty",!st.ts)}
function fill(){TXT.forEach(n=>$(n).value=st[n]||"");showTs();renderSlots();renderLoad()}

/* ---------- Steps ---------- */
const steps=[...document.querySelectorAll(".step")];
$("dots").innerHTML=NAMES.map((n,i)=>`<li><button type="button" data-go="${i}" aria-label="Paso ${i+1}: ${n}">${i+1}</button>${n}</li>`).join("");
function valid(i){
 if(i===0){const m=[];if(!st.nombre.trim())m.push("tu nombre");if(!st.patente.trim())m.push("patente del tracto");if(!st.empresa.trim())m.push("empresa de transporte");return m.length?"Falta: "+m.join(", ")+".":""}
 if(i===1){const m=SLOTS.filter(s=>s.req&&!st.ph[s.k]).map(s=>s.t.toLowerCase());return m.length?"Falta la foto: "+m.join(", ")+".":""}
 if(i===2)return st.carga.length?"":"Toma al menos una foto de la carga.";
 return "";
}
const reached=()=>{let r=0;while(r<3&&!valid(r))r++;return r};
function go(i,dir){
 st.step=i;save();
 steps.forEach((s,j)=>{s.classList.toggle("on",j===i);if(j===i)s.style.setProperty("--from",(dir<0?-40:40)+"px")});
 const r=reached();
 document.querySelectorAll("#dots li").forEach((li,j)=>{li.classList.toggle("on",j===i);li.classList.toggle("done",j!==i&&j<3&&j<r);li.querySelector("button").setAttribute("aria-current",j===i?"step":"false")});
 $("prev").disabled=i===0;$("nav").classList.toggle("last",i===3);
 $("next").textContent=i===2?"Revisar y enviar →":"Siguiente →";
 steps.forEach((_,j)=>{const e=$("e"+j);if(e)e.textContent=""});
 if(i===3)summary();
 window.scrollTo({top:0,behavior:calm?"auto":"smooth"});
}
function tryNext(){
 const i=st.step,m=valid(i);if(i>=3)return;
 if(m){$("e"+i).textContent=m;const c=steps[i];c.classList.remove("shake");void c.offsetWidth;c.classList.add("shake");return}
 if(!st.ts){st.ts=stamp(new Date());showTs()}
 go(i+1,1);
}
$("next").addEventListener("click",tryNext);
$("prev").addEventListener("click",()=>{if(st.step>0)go(st.step-1,-1)});
$("dots").addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(!b)return;const j=+b.dataset.go;if(j<=reached()||j<st.step)go(j,j<st.step?-1:1)});
const ORDER=["nombre","cargo","patente","rampla","empresa","conductor","guia"];
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("#t0 ~ * input[type=text], .step[data-k=datos] input[type=text]")){e.preventDefault();const n=ORDER[ORDER.indexOf(e.target.id)+1];if(n)$(n).focus();else e.target.blur()}});

/* ---------- Input ---------- */
document.addEventListener("input",e=>{
 const t=e.target;
 if(TXT.includes(t.id)){
  st[t.id]=["patente","rampla"].includes(t.id)?t.value.toUpperCase():t.value;
  if(t.id==="patente"||t.id==="rampla"){const p=t.selectionStart;t.value=st[t.id];t.setSelectionRange(p,p)}
  if(t.id==="nombre"||t.id==="cargo"){try{localStorage.setItem(WHO,JSON.stringify({nombre:st.nombre,cargo:st.cargo}))}catch(_){}}
  save();const e0=$("e0");if(e0)e0.textContent="";return;
 }
 if(t.dataset.nota!=null){st.carga[+t.dataset.nota].nota=t.value;save()}
});
document.addEventListener("change",e=>{
 const t=e.target;
 if(t.type==="file"&&t.files&&t.files.length)addFiles(t.dataset.slot,t.dataset.src,[...t.files],t);
});
let retake=null;
document.addEventListener("click",e=>{
 const g=e.target.closest("[data-gal]");if(g)$(`gal-${g.dataset.gal}`).click();
 const d=e.target.closest("[data-del]");if(d){st.carga.splice(+d.dataset.del,1);save();renderLoad()}
 const v=e.target.closest("[data-view]");if(v)openView(v.dataset.view);
});

/* ---------- Photos with the seal burned in ---------- */
function seal(file,label,when,src){
 return new Promise((res,rej)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{
   const M=1280,s=Math.min(1,M/Math.max(img.naturalWidth,img.naturalHeight));
   const w=Math.round(img.naturalWidth*s),h=Math.round(img.naturalHeight*s);
   const fs=Math.max(14,Math.round(Math.min(w,h)*0.034)),pad=Math.round(fs*.55),bar=fs*3+pad*2.4;
   const c=document.createElement("canvas");c.width=w;c.height=h;
   const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
   x.fillStyle="rgba(0,0,0,.62)";x.fillRect(0,h-bar,w,bar);
   x.fillStyle="#fff";x.textBaseline="top";
   const who=st.nombre.trim()+(st.cargo.trim()?` (${st.cargo.trim()})`:"");
   const plate="Patente "+st.patente.trim()+(st.rampla.trim()?" / "+st.rampla.trim():"");
   const fit=(t,f,y,bold)=>{x.font=`${bold?"700 ":"500 "}${f}px Inter, Arial, sans-serif`;let s2=t;while(x.measureText(s2).width>w-pad*2&&s2.length>4)s2=s2.slice(0,-2);if(s2!==t)s2=s2.slice(0,-1)+"…";x.fillText(s2,pad,y)};
   fit(`${label.toUpperCase()} · ${stampS(when)}${src==="galería"?" · desde galería":""}`,fs,h-bar+pad,true);
   fit(`Tomada por: ${who}`,Math.round(fs*.88),h-bar+pad+fs*1.05,false);
   fit(`${plate} · ${st.empresa.trim()}`,Math.round(fs*.88),h-bar+pad+fs*2.05,false);
   URL.revokeObjectURL(url);res({d:c.toDataURL("image/jpeg",.72),w,h});
  };
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("img"))};
  img.src=url;
 });
}
async function addFiles(slot,src,files,input){
 const err=$("e"+st.step);if(err)err.textContent="";
 for(const f of files){
  const when=new Date();
  const meta={t:stampS(when),src,ft:src==="galería"&&f.lastModified?stamp(new Date(f.lastModified)):"",by:st.nombre.trim()};
  try{
   if(slot==="carga"){
    if(st.carga.length>=MAXC){if(err)err.textContent=`Máximo ${MAXC} fotos de carga.`;break}
    const r=await seal(f,`Carga ${st.carga.length+1}`,when,src);st.carga.push({...r,...meta,nota:""});
   }else{
    const s=SLOTS.find(x=>x.k===slot);const r=await seal(f,s.t,when,src);st.ph[slot]={...r,...meta};
   }
  }catch(e){if(err)err.textContent="No se pudo leer la foto. Intenta tomarla de nuevo."}
 }
 input.value="";
 if(!st.ts){st.ts=stamp(new Date());showTs()}
 if(!save()&&err)err.textContent="Las fotos quedaron en pantalla, pero el teléfono no tiene espacio para guardarlas si se cierra la página.";
 slot==="carga"?renderLoad():renderSlots();
 if($("view").open&&$("view").dataset.k===slot)$("viewImg").src=st.ph[slot].d;
}
const photoOf=k=>k[0]==="c"&&/^c\d+$/.test(k)?st.carga[+k.slice(1)]:st.ph[k];
function openView(k){const p=photoOf(k);if(!p)return;$("view").dataset.k=k;$("viewImg").src=p.d;$("vRetake").hidden=/^c\d+$/.test(k);try{$("view").showModal()}catch(e){}}
$("vClose").addEventListener("click",()=>$("view").close());
$("vRetake").addEventListener("click",()=>{const k=$("view").dataset.k;$("view").close();$(`cam-${k}`).click()});

/* ---------- Summary and report ---------- */
const allPhotos=()=>[...SLOTS.filter(s=>st.ph[s.k]).map(s=>({...st.ph[s.k],label:s.t,k:s.k})),...st.carga.map((p,i)=>({...p,label:`Carga ${i+1}`,k:"c"+i}))];
const rowsData=()=>[["Inicio del chequeo",st.ts?st.ts+" h":"-"],["Fotos tomadas por",st.nombre+(st.cargo?` (${st.cargo})`:"")],["Patente tracto",st.patente],["Patente rampla",st.rampla||"-"],["Empresa de transporte",st.empresa],["Conductor",st.conductor||"-"],["Carga o N° de guía",st.guia||"-"]];
function summary(){
 $("sumDl").innerHTML=rowsData().map(([a,b])=>`<dt>${a}</dt><dd>${esc(b||"-")}</dd>`).join("")+`<dt>Fotos</dt><dd>${allPhotos().length} (camión ${Object.keys(st.ph).length}, carga ${st.carga.length})</dd>`;
 $("thumbs").innerHTML=allPhotos().map(p=>`<button type="button" data-view="${p.k}"><img src="${p.d}" alt="Foto: ${esc(p.label)}"><span>${esc(p.label)} · ${esc(p.t.slice(11,16))}</span></button>`).join("");
 $("msg").textContent="";
}
const fileName=()=>`Chequeo_camion_${(st.patente||"camion").trim().replace(/[^\wÑñ-]+/g,"_").slice(0,20)}_${(st.ts||stamp(new Date())).replace(" ","_").replace(":","")}.pdf`;
function buildPdf(){
 const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});
 const W=210,H=297,M=14,BLUE=[0,138,216],NAVY=[11,47,78],INK=[46,52,56],MUT=[91,103,112];
 const head=()=>{d.setFillColor(...NAVY);d.rect(0,0,W,24,"F");d.setFillColor(...BLUE);d.rect(0,22,W,2,"F");d.setTextColor(255,255,255);d.setFont("helvetica","bold");d.setFontSize(15);d.text("Chequeo fotográfico de camión",M,11);d.setFont("helvetica","normal");d.setFontSize(9);d.text(`Patente ${st.patente}${st.rampla?" / "+st.rampla:""} · ${st.empresa} · ${st.ts||""}`,M,17.5)};
 head();
 d.autoTable({startY:30,margin:{left:M,right:M,top:30},theme:"plain",styles:{fontSize:10,cellPadding:1.8,textColor:INK},columnStyles:{0:{fontStyle:"bold",textColor:[0,107,168],cellWidth:50}},
  body:[...rowsData(),["Informe generado",stamp(new Date())]],alternateRowStyles:{fillColor:[227,242,252]},didDrawPage:()=>head()});
 const ph=allPhotos();
 d.autoTable({startY:d.lastAutoTable.finalY+6,margin:{left:M,right:M,top:30},head:[[{content:"Registro de fotos",colSpan:5}],["N°","Foto","Fecha y hora","Tomada por","Origen"]],
  body:ph.map((p,i)=>[i+1,p.label+(p.nota?` – ${p.nota}`:""),p.t,p.by||st.nombre,p.src==="galería"?`Galería${p.ft?" (archivo del "+p.ft+")":""}`:"Cámara"]),
  styles:{fontSize:8.5,cellPadding:1.6,textColor:INK,lineColor:[221,228,234],lineWidth:.1},headStyles:{fillColor:BLUE,textColor:255,fontStyle:"bold"},
  columnStyles:{0:{cellWidth:9,halign:"center"},2:{cellWidth:34}},didDrawPage:()=>head()});
 if(st.obs.trim()){
  d.autoTable({startY:d.lastAutoTable.finalY+6,margin:{left:M,right:M,top:30},head:[["Observaciones"]],body:[[st.obs.trim()]],
   styles:{fontSize:9.5,cellPadding:2,textColor:INK},headStyles:{fillColor:BLUE,textColor:255},didDrawPage:()=>head()});
 }
 ph.forEach((p,i)=>{
  if(i%2===0){d.addPage();head()}
  const top=i%2===0?32:32+(H-48)/2,maxW=W-2*M,maxH=(H-48)/2-14;
  d.setTextColor(...INK);d.setFont("helvetica","bold");d.setFontSize(11);d.text(`${i+1}. ${p.label}`,M,top);
  d.setFont("helvetica","normal");d.setFontSize(8.5);d.setTextColor(...MUT);
  d.text(`${p.t} h · ${p.by||st.nombre} · ${p.src==="galería"?"desde galería":"cámara"}${p.nota?" · "+p.nota:""}`.slice(0,120),M,top+4.5);
  const s=Math.min(maxW/p.w,maxH/p.h),w=p.w*s,h=p.h*s;d.addImage(p.d,"JPEG",M+(maxW-w)/2,top+7,w,h,undefined,"FAST");
 });
 const n=d.getNumberOfPages();
 for(let p=1;p<=n;p++){d.setPage(p);d.setFontSize(8);d.setTextColor(...MUT);d.text(`Chequeo de camión · ${st.patente} · Página ${p} de ${n}`,W-M,H-6,{align:"right"})}
 return d;
}
const msg=t=>{$("msg").textContent=t};
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 try{return{blob:buildPdf().output("blob"),name:fileName()}}catch(e){msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const subject=()=>`Chequeo de camión ${st.patente} – ${st.empresa} – ${st.ts}`;
const bodyText=()=>[`*Chequeo fotográfico de camión*`,`Inicio: ${st.ts}`,`Fotos tomadas por: ${st.nombre}${st.cargo?` (${st.cargo})`:""}`,`Patente: ${st.patente}${st.rampla?" / "+st.rampla:""}`,`Empresa: ${st.empresa}`,
 ...(st.conductor?[`Conductor: ${st.conductor}`]:[]),...(st.guia?[`Carga / guía: ${st.guia}`]:[]),
 `Fotos: ${allPhotos().length} (camión ${Object.keys(st.ph).length}, carga ${st.carga.length})`,...(st.obs.trim()?[``,`Observaciones: ${st.obs.trim()}`]:[]),``,`Se adjunta el PDF con todas las fotos selladas con fecha, hora y responsable.`].join("\n");
// WhatsApp keeps only the text and drops the file when both are shared together (always on Android, sometimes on iPhone),
// so for WhatsApp we share the PDF alone on every phone and copy the message to the clipboard to paste in the chat.
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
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
  try{await navigator.share(data);if(copied){msg("Listo. El resumen quedó copiado: pégalo en el chat de WhatsApp para enviarlo junto al PDF.");return}msg("Listo. Si no lo enviaste, vuelve a tocar el botón.");return}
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
 const n=st.nombre,c=st.cargo;try{localStorage.removeItem(KEY)}catch(e){}
 st=BLANK();st.nombre=n;st.cargo=c;fill();$("dlg").close();go(0,-1);
});

fill();
go(Math.max(0,Math.min(+st.step||0,reached())),1);
}
