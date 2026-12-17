{
/* Inspección de Seguridad en Terreno – ANF (SPO-PRO-ANF-001), replicating the Microsoft Form:
   posición → tipo de carga → operación → controles, then requisitos generales, ítems mínimos,
   mercancías peligrosas (only when the load has a UN number), detalle de NC, Stop Work and evidence. */
const GESTORES=["JORGE BUSTOS","VANESA PAREJA","MANUEL SALAZAR","MAURICIO PACHECO","EMMANUEL GONZALEZ","MANUEL VIDAL"];
const EECC=["Inter Sea SpA","Servicios Mercosur Ltda.","TyS Mercosur SpA","Transportes R&D","Transportes Romero","Transportes A. Laury","NORTERE","Transportes San Antonio","Euro Escolta","Transportes Navarro","Ultraport","Otra"];
// Each position offers the load types the form branches to (TyS and Mercosur go straight to one).
const POS={"PANG":["NEU","MAX"],"Inter Sea CAI 1-2-3":["GRA","MAX","PQI"],"TyS":["PQI"],"Mercosur 1-2-3":["GRA"],"Mercosur 4 (concentrado de cobre)":["GRA"]};
const CARGA={NEU:"Neumático minero (OTR)",MAX:"Maxisacos (big bags)",GRA:"Concentrado minero a granel",PQI:"Productos químicos industriales (ceniza de soda)"};
const OPN={DES:"Desconsolidado",ALM:"Almacenaje",DSP:"Despacho",SER:"Servicios a la carga"};
const CAUSAS=["Incumplimiento EPP","Tránsito e Interacción Persona - Equipo","Deficiencia en Aseguramiento Carga - Equipo","Condición Subestándar Equipo - Instalación","Causa Externa"];
// [code, text]; a leading * marks a critical control.
const ITEMS={
"NEU-DES":[["NEU-DES-01","*Camión inmovilizado: motor apagado, freno aplicado y cuñas instaladas antes de intervenir"],["NEU-DES-02","*Eslingas, fajas o cadenas certificadas"],["NEU-DES-03","*Nadie en la línea de fuego del neumático durante el desamarre y la descarga"],["NEU-DES-04","*Radio de acción de la grúa o manipulador libre de personas (zona roja)"],["NEU-DES-05","Uñas de la grúa con funda de protección y protecciones en buen estado"],["NEU-DES-06","Contacto visual y radial operador–señalero; la maniobra se detiene si se pierde"]],
"NEU-ALM":[["NEU-ALM-01","*Ruta acopio–carguío sin personas mientras circula el equipo"],["NEU-ALM-02","*Neumáticos acopiados estables, con soportes o cuñas que impiden su rodadura"],["NEU-ALM-03","Zona de acopio según layout, demarcada y con pasillos libres; sin personas entre neumáticos"],["NEU-ALM-04","Inspección de recepción realizada, matrícula ingresada en WMS y etiqueta visible"]],
"NEU-DSP":[["NEU-DSP-01","*Camión inmovilizado (motor apagado, freno y cuñas) y conductor en zona segura durante la carga"],["NEU-DSP-02","*Radio de acción del equipo libre de personas (zona roja)"],["NEU-DSP-03","Carga alternada derecha–izquierda, desde los bordes hacia la viga central"],["NEU-DSP-04","*Amarre según el patrón del PTS del transportista (en X o paralelo), con todas las eslingas tensadas y verificado con el equipo detenido"]],
"MAX-DES":[["MAX-DES-01","*Camión inmovilizado (motor apagado y cuñas) y conductor en cabina o zona peatonal segura"],["MAX-DES-02","Contenedor y carga inspeccionados antes de abrir; superficie nivelada"],["MAX-DES-03","*Nadie dentro del contenedor ni bajo carga suspendida mientras opera la grúa"],["MAX-DES-04","*Peso dentro de la capacidad de la grúa; pallet bien tomado o, sin pallet, maxisaco tomado de sus 4 asas en buen estado"],["MAX-DES-05","Asas enganchadas con bastón de enganche, sin acercar manos ni cuerpo a la carga"],["MAX-DES-06","*Traslado con carga baja (≤30 cm) y ≤10 km/h; un equipo a la vez en el portón, con bocina"]],
"MAX-ALM":[["MAX-ALM-01","*Acopio en filas con máximo 2 alturas, sobre suelo firme y nivelado, con pasillos de 1,5 m"],["MAX-ALM-02","Pallets en buen estado y maxisaco centrado; sin pallet, asas accesibles"],["MAX-ALM-03","*Encarpado/trincado: nadie sobre la pila sin alza-hombre o sistema anticaídas"],["MAX-ALM-04","Lona asegurada en la base con fajas"],["MAX-ALM-05","Maxisacos dañados sellados y segregados; kit antiderrame disponible"]],
"MAX-DSP":[["MAX-DSP-01","*Camión inmovilizado y conductor en zona peatonal segura, fuera del radio de la grúa"],["MAX-DSP-02","Lote, cantidad y estado de los maxisacos verificados contra la orden de despacho"],["MAX-DSP-03","Rampla inspeccionada (limpia, seca, sin clavos) y carga centrada de adelante hacia atrás"],["MAX-DSP-04","*Trincado con fajas y encarpado con la grúa detenida; sobre 1,80 m, arnés, línea de vida"]],
"MAX-SER":[["MAX-SER-01","*Nadie bajo el maxisaco suspendido durante el corte o vaciado; zona delimitada"],["MAX-SER-02","*Manos fuera de zonas de corte o guillotina, con guantes de seguridad; sacos con asas dañadas rechazados"],["MAX-SER-03","Asas enganchadas con bastón desde distancia segura"],["MAX-SER-04","Límite de carga del saco respetado (1.000–1.200 kg en báscula)"],["MAX-SER-05","Respirador con filtro para particulado y antiparras durante el vaciado o ensacado"],["MAX-SER-06","Cargador frontal a 10 m del personal; maxisacos vacíos dispuestos para retiro"]],
"GRA-DES":[["GRA-DES-01","Sellos cortados por el surveyor con el motor apagado"],["GRA-DES-02","*Un camión a la vez por galpón, guiado por el movilizador con contacto visual permanente"],["GRA-DES-03","*Batea: nadie al costado del camión durante la elevación hidráulica de la tolva"],["GRA-DES-04","*Rotainer: movilizador fuera de la línea de fuego, indicaciones por radio desde el portón y giro a ≥1 m del piso"],["GRA-DES-05","*Rotainer: reachstacker y cargador frontal no operan en simultáneo"],["GRA-DES-06","*Respirador con filtro para particulado en toda persona dentro de la bodega con carga"]],
"GRA-ALM":[["GRA-ALM-01","*Cargador frontal toca bocina al entrar/salir; nadie en su radio de acción"],["GRA-ALM-02","Lotes identificados y ubicados según instrucción del supervisor"],["GRA-ALM-03","*Respirador con filtro para particulado en toda persona dentro de la bodega con carga"],["GRA-ALM-04","Vías de circulación humectadas (control de polvo) y kit antiderrame disponible"]],
"GRA-DSP":[["GRA-DSP-01","*Un camión a la vez, guiado; conductor en cabina o zona segura"],["GRA-DSP-02","*Cargador frontal con bocina; nadie en su radio de acción durante el carguío"],["GRA-DSP-03","Rotainer cargado según tara (sin sobrecarga), con tapa y sellos instalados"],["GRA-DSP-04","Ticket de romana dentro del máximo y guía de despacho antes de salir"],["GRA-DSP-05","*Respirador con filtro para particulado en toda persona dentro de la bodega con carga"]],
"GRA-SER":[["GRA-SER-01","*Secado: calefactores a 1–2 m de la ruma, sin combustibles cerca, conexiones certificadas y vigilancia permanente"],["GRA-SER-02","Secado: temperatura medida con pirómetro cada hora y bodega ventilada"],["GRA-SER-03","Humectación: hidrolavadora revisada; humedad certificada por el surveyor"],["GRA-SER-04","Mezcla: lotes y proporciones confirmados por el supervisor"],["GRA-SER-05","*Harneo y equipos eléctricos: guardas instaladas y energía bloqueada antes de intervenir"],["GRA-SER-06","*Respirador con filtro para particulado en toda persona dentro de la bodega con carga"]],
"PQI-DES":[["PQI-DES-01","Conos instalados antes de descargar; conductor retira la carpa con 3 puntos de apoyo"],["PQI-DES-02","*Señalero fuera del costado y visible durante la elevación de la tolva"],["PQI-DES-03","*Soplado de tolva: conductor no desciende dentro de la bodega; soplador con antiparras y respirador"]],
"PQI-ALM":[["PQI-ALM-01","*Máximo 2 alturas sobre pallet en buen estado y pasillos libres"],["PQI-ALM-02","*Encarpado sin subir a la pila salvo con alza-hombre o sistema anticaídas"],["PQI-ALM-03","Producto protegido de la humedad; maxisacos dañados sellados"],["PQI-ALM-04","Kit antiderrame disponible (recogida en seco, sin agua)"]],
"PQI-DSP":[["PQI-DSP-01","*Camión silo: movilizadores con arnés anclado durante todo el trabajo sobre el techo"],["PQI-DSP-02","*Nadie bajo el maxisaco suspendido; manos y pies fuera del alcance de las uñas"],["PQI-DSP-03","Plataforma posicionada antes del camión; operador con cinturón y bocina (1 avanzar / 2 reversa)"],["PQI-DSP-04","Escotillas cerradas y verificadas por el supervisor antes de la salida"],["PQI-DSP-05","Camión rampla: carga centrada, trincada y encarpada; pesaje y guía"]],
"PQI-SER":[["PQI-SER-01","*Manos fuera de zonas de atrapamiento; asas con bastón; sacos dañados rechazados"],["PQI-SER-02","Límite de carga respetado (1.000–1.200 kg)"],["PQI-SER-03","*Respirador según HDS (P100 rostro completo) y antiparras durante el ensacado"],["PQI-SER-04","Derrame recogido en seco (sin agua) y separado en maxibags marcados"]],
GEN:[["G1","Charla de inicio y AST/ART firmados por todos los participantes antes de iniciar la maniobra."],["G2","PTS vigente disponible en terreno y con registro de difusión/toma de conocimiento del personal."],["G3","Check list pre-uso del equipo (grúa horquilla, cargador frontal, reachstacker, manipulador, camión) completo del turno."],["G4","Operador con licencia (clase D/A5 según equipo) y autorización interna vigente."],["G5","Área segregada (conos, cadenas, letreros) y acceso restringido a personal autorizado por el supervisor."],["G6","Comunicación radial operativa y contacto visual entre señalero/movilizador y operador."],["G7","Supervisor/jefe de turno del EECC presente en terreno durante la maniobra."]],
MIN:[["M01","Uso correcto de EPP"],["M02","Orden y limpieza"],["M03","Segregación de áreas vehiculares y peatonal correctamente delimitada"],["M04","Condiciones de equipos"],["M05","Cumplimiento de PTS Contratista"]],
MMP:[["MMP-01","*HDS vigente, en español y disponible en la cabina"],["MMP-02","*N° ONU, clase de riesgo y grupo de embalaje identificados (HDS sección 14) coincidentes con la guía de despacho"],["MMP-03","Cantidad, restricciones, segregación e incompatibilidades revisadas (sin alimentos, medicamentos ni animales)"],["MMP-04","*Rótulos de clase visibles en frente, atrás y costados; letreros con nombre de la carga y teléfonos de expedidor, transportista y destinatario"],["MMP-05","Vehículo: ≤15 años, tacógrafo o registro electrónico, comunicación, luz de seguridad (>3.500 kg) y cuñas"],["MMP-06","*Extintores compatibles con la carga"],["MMP-07","*Motor detenido y vehículo con cuñas durante la carga/descarga; nadie fuma a menos de 10 m"],["MMP-08","Carga estibada contra desplazamientos; bultos sensibles a la humedad en vehículo cerrado o con lona"],["MMP-09","Conductor conoce las medidas de respuesta ante emergencias y los requisitos específicos de la HDS"]]
};
const LBL={C:"Cumple",NC:"No cumple",NA:"NA"};
const item=([c,t])=>({c,crit:t[0]==="*",t:t.replace(/^\*/,"")});
const NAMES=["Datos","Operación","Controles","Generales","Mínimos","NC","Enviar"];
const KEY="inspeccion-anf-v1",MAXF=8;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const p2=n=>String(n).padStart(2,"0");
const stamp=d=>`${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;

const BLANK=()=>({ts:"",nombre:"",gestor:"",eecc:"",eeccOtra:"",pos:"",carga:"",op:"",ans:{},onu:"",obs:{},accion:"",fecha:"",sw:"",causa:"",ph:{nc:[],gen:[]},step:0});
let st=BLANK();
try{const raw=localStorage.getItem(KEY);if(raw){const o=JSON.parse(raw);st={...BLANK(),...o,ph:{nc:[],gen:[],...(o.ph||{})}};if(!st.nombre)st.nombre=localStorage.getItem("anf-nombre")||""}else st.nombre=localStorage.getItem("anf-nombre")||""}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));return true}catch(e){return false}}

/* ---------- Route helpers ---------- */
const cargas=()=>POS[st.pos]||[];
const opsFor=k=>Object.keys(OPN).filter(o=>ITEMS[`${k}-${o}`]);
const secKey=()=>st.carga&&st.op?`${st.carga}-${st.op}`:"";
const groups=()=>{const g=[];if(secKey())g.push({k:"ctl",t:`${CARGA[st.carga]} – ${OPN[st.op]}`,items:ITEMS[secKey()].map(item)});
 g.push({k:"gen",t:"Requisitos generales",items:ITEMS.GEN.map(item)},{k:"min",t:"Ítems mínimos de verificación",items:ITEMS.MIN.map(item)});
 if(st.onu==="Sí")g.push({k:"mmp",t:"Mercancías peligrosas",items:ITEMS.MMP.map(item)});return g};
const allItems=()=>groups().flatMap(g=>g.items);
const ncItems=()=>allItems().filter(i=>st.ans[i.c]==="NC");
const eeccName=()=>st.eecc==="Otra"?(st.eeccOtra.trim()||"Otra"):st.eecc;

/* ---------- Rendering ---------- */
const chips=(id,name,opts,labels)=>{$(id).innerHTML=opts.map((o,i)=>`<label><input type="radio" name="${name}" value="${esc(o)}"${st[name]===o?" checked":""}><span>${esc(labels?labels[i]:o)}</span></label>`).join("")};
function renderDatos(){
 chips("gestorC","gestor",GESTORES);chips("eeccC","eecc",EECC);chips("posC","pos",Object.keys(POS));
 $("nombre").value=st.nombre;$("eeccOtra").value=st.eeccOtra;$("otraF").hidden=st.eecc!=="Otra";showTs();
}
function renderOp(){
 const cs=cargas();
 if(cs.length===1&&st.carga!==cs[0]){st.carga=cs[0];st.op=""}
 if(st.carga&&!cs.includes(st.carga)){st.carga="";st.op=""}
 $("cargaF").hidden=cs.length<2;
 chips("cargaC","carga",cs,cs.map(k=>CARGA[k]));
 $("opLead").textContent=st.pos?(cs.length===1?`${st.pos}: ${CARGA[cs[0]]}.`:`Posición ${st.pos}.`):"";
 const ops=st.carga?opsFor(st.carga):[];
 $("opF").hidden=!ops.length;
 chips("opC","op",ops,ops.map(o=>OPN[o]));
}
function qList(id,list){
 $(id).innerHTML=list.map(i=>`<li class="q${st.ans[i.c]==="NC"?" nc":""}" data-c="${i.c}"><p><code>${i.c}</code>${i.crit?'<span class="crit" title="Control crítico">★ Crítico</span>':""}${esc(i.t)}</p>
<div class="cna" role="radiogroup" aria-label="${i.c}">${["C","NC","NA"].map(v=>`<label><input type="radio" name="a-${i.c}" value="${v}"${st.ans[i.c]===v?" checked":""}><span>${LBL[v]}</span></label>`).join("")}</div></li>`).join("");
}
const groupItems=k=>({ctl:secKey()?ITEMS[secKey()]:[],gen:ITEMS.GEN,min:ITEMS.MIN,mmp:ITEMS.MMP}[k]||[]).map(item);
function counts(k,id){const it=groupItems(k);const n=it.filter(i=>st.ans[i.c]).length;$(id).textContent=`${n} de ${it.length} respondidos`}
function renderCtl(){
 $("route").innerHTML=[st.pos,CARGA[st.carga],OPN[st.op]].filter(Boolean).map(s=>`<span>${esc(s)}</span>`).join("");
 qList("q2",groupItems("ctl"));counts("ctl","cnt2");
}
function renderGen(){qList("q3",groupItems("gen"));counts("gen","cnt3")}
function renderMin(){
 qList("q4",groupItems("min"));counts("min","cnt4");
 document.querySelectorAll("input[name=onu]").forEach(r=>r.checked=r.value===st.onu);
 $("mmpBox").hidden=st.onu!=="Sí";qList("q5",groupItems("mmp"));
}
function renderNc(){
 const nc=ncItems(),crit=nc.filter(i=>i.crit);
 $("ncNone").hidden=nc.length>0;$("ncBox").hidden=!nc.length;
 $("critAlert").textContent=crit.length?`${crit.length===1?"Hay 1 control crítico":"Hay "+crit.length+" controles críticos"} en No cumple (${crit.map(i=>i.c).join(", ")}): corresponde aplicar Stop Work.`:"";
 $("ncList").innerHTML=nc.map(i=>`<li><b>${i.crit?"★ ":""}${i.c} · ${esc(i.t)}</b><label class="f" style="margin:0">Observación<textarea data-obs="${i.c}" placeholder="Qué se observó">${esc(st.obs[i.c]||"")}</textarea></label></li>`).join("");
 $("accion").value=st.accion;$("fecha").value=st.fecha;
 document.querySelectorAll("input[name=sw]").forEach(r=>r.checked=r.value===st.sw);
 $("causaF").hidden=st.sw!=="Sí";chips("causaC","causa",CAUSAS);
 renderPhotos("nc");
}
function renderPhotos(k){
 $("phs-"+k).innerHTML=st.ph[k].map((p,i)=>`<div><img src="${p.d}" alt="Foto ${i+1}"><button type="button" data-del="${k}:${i}" aria-label="Quitar foto ${i+1}">×</button></div>`).join("");
}
function showTs(){const o=$("tsOut");o.textContent=st.ts?st.ts+" h":"Se registra al pasar al siguiente paso";o.classList.toggle("empty",!st.ts)}

/* ---------- Validation and navigation ---------- */
const steps=[...document.querySelectorAll(".step")];
$("dots").innerHTML=NAMES.map((n,i)=>`<li><button type="button" data-go="${i}" aria-label="Paso ${i+1}: ${n}">${i+1}</button>${n}</li>`).join("");
const unanswered=k=>groupItems(k).filter(i=>!st.ans[i.c]).length;
function valid(i){
 if(i===0){const miss=[];if(!st.nombre.trim())miss.push("tu nombre");if(!st.gestor)miss.push("gestor");if(!st.eecc||(st.eecc==="Otra"&&!st.eeccOtra.trim()))miss.push("empresa contratista");if(!st.pos)miss.push("posición");return miss.length?"Falta: "+miss.join(", ")+".":""}
 if(i===1)return !st.carga?"Elige el tipo de carga.":!st.op?"Elige la operación a inspeccionar.":"";
 if(i===2){const n=unanswered("ctl");return n?`Faltan ${n} controles por responder.`:""}
 if(i===3){const n=unanswered("gen");return n?`Faltan ${n} requisitos por responder.`:""}
 if(i===4){const n=unanswered("min");if(n)return `Faltan ${n} ítems por responder.`;if(!st.onu)return "Responde si la carga tiene N° ONU.";if(st.onu==="Sí"){const m=unanswered("mmp");if(m)return `Faltan ${m} controles de mercancías peligrosas.`}return ""}
 if(i===5)return !st.sw?"Responde si se aplicó Stop Work.":(st.sw==="Sí"&&!st.causa)?"Elige la causa del Stop Work.":"";
 return "";
}
const reached=()=>{let r=0;while(r<6&&!valid(r))r++;return r};
function renderStep(i){[renderDatos,renderOp,renderCtl,renderGen,renderMin,renderNc,summary][i]()}
function go(i,dir){
 st.step=i;save();renderStep(i);
 steps.forEach((s,j)=>{s.classList.toggle("on",j===i);if(j===i)s.style.setProperty("--from",(dir<0?-40:40)+"px")});
 const r=reached();
 document.querySelectorAll("#dots li").forEach((li,j)=>{li.classList.toggle("on",j===i);li.classList.toggle("done",j!==i&&j<6&&j<r);li.querySelector("button").setAttribute("aria-current",j===i?"step":"false")});
 $("prev").disabled=i===0;
 $("nav").classList.toggle("last",i===6);
 $("next").textContent=i===5?"Revisar y enviar →":"Siguiente →";
 steps.forEach((_,j)=>{const e=$("e"+j);if(e)e.textContent=""});
 window.scrollTo({top:0,behavior:calm?"auto":"smooth"});
}
function tryNext(){
 const i=st.step,m=valid(i);if(i>=6)return;
 if(m){const e=$("e"+i);e.textContent=m;const c=steps[i];c.classList.remove("shake");void c.offsetWidth;c.classList.add("shake");
  const first=c.querySelector(".q:not(:has(input:checked))");if(first&&i>=2&&i<=4)first.scrollIntoView({block:"center",behavior:calm?"auto":"smooth"});return}
 if(!st.ts){st.ts=stamp(new Date());showTs()}
 go(i+1,1);
}
$("next").addEventListener("click",tryNext);
$("prev").addEventListener("click",()=>{if(st.step>0)go(st.step-1,-1)});
$("dots").addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(!b)return;const j=+b.dataset.go;if(j<=reached()||j<st.step)go(j,j<st.step?-1:1)});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("input[type=text]")){e.preventDefault();e.target.blur()}});

/* ---------- Input ---------- */
document.addEventListener("input",e=>{
 const t=e.target;
 if(t.id==="nombre"){st.nombre=t.value;try{localStorage.setItem("anf-nombre",t.value)}catch(_){}}
 else if(t.id==="eeccOtra")st.eeccOtra=t.value;
 else if(t.id==="accion")st.accion=t.value;
 else if(t.dataset.obs)st.obs[t.dataset.obs]=t.value;
 else return;
 save();
});
document.addEventListener("change",e=>{
 const t=e.target;
 if(t.type==="radio"){
  const n=t.name,v=t.value;
  if(n.startsWith("a-")){const c=n.slice(2);st.ans[c]=v;t.closest(".q").classList.toggle("nc",v==="NC");
   counts(st.step===2?"ctl":st.step===3?"gen":"min",st.step===2?"cnt2":st.step===3?"cnt3":"cnt4")}
  else{
   if(n==="pos"&&st.pos!==v){st.carga="";st.op=""}
   if(n==="carga"&&st.carga!==v){st.op="";st[n]=v;renderOp()}
   st[n]=v;
   if(n==="eecc")$("otraF").hidden=v!=="Otra";
   if(n==="onu")$("mmpBox").hidden=v!=="Sí";
   if(n==="sw"){$("causaF").hidden=v!=="Sí";if(v==="No")st.causa="";chips("causaC","causa",CAUSAS)}
  }
  save();const e2=$("e"+st.step);if(e2)e2.textContent="";
 }
 if(t.id==="fecha"){st.fecha=t.value;save()}
 if(t.type==="file"&&t.files&&t.files.length)addPhotos(t.dataset.ph,[...t.files],t);
});
document.addEventListener("click",e=>{
 const a=e.target.closest("[data-allc]");
 if(a){const k=a.dataset.allc;groupItems(k).forEach(i=>{if(!st.ans[i.c])st.ans[i.c]="C"});save();renderStep(st.step)}
 const d=e.target.closest("[data-del]");
 if(d){const[k,i]=d.dataset.del.split(":");st.ph[k].splice(+i,1);save();renderPhotos(k)}
});

/* ---------- Photos ---------- */
function shrink(file){
 return new Promise((res,rej)=>{
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const M=1280,s=Math.min(1,M/Math.max(img.naturalWidth,img.naturalHeight));const w=Math.round(img.naturalWidth*s),h=Math.round(img.naturalHeight*s);
   const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
   URL.revokeObjectURL(url);res({d:c.toDataURL("image/jpeg",.7),w,h})};
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("img"))};img.src=url;
 });
}
async function addPhotos(k,files,input){
 const err=$("e"+st.step);
 for(const f of files){
  if(st.ph[k].length>=MAXF){err.textContent=`Máximo ${MAXF} fotos.`;break}
  try{const r=await shrink(f);st.ph[k].push({...r,t:stamp(new Date())+" h"})}catch(e){err.textContent="No se pudo leer una de las fotos."}
 }
 input.value="";
 if(!save())err.textContent="Las fotos quedaron en pantalla, pero el teléfono no tiene espacio para guardarlas si se cierra la página.";
 renderPhotos(k);
}

/* ---------- Summary and report ---------- */
function tally(){const it=allItems();const c={C:0,NC:0,NA:0};it.forEach(i=>{const v=st.ans[i.c];if(v)c[v]++});c.pct=c.C+c.NC?Math.round(c.C*100/(c.C+c.NC)):100;return c}
const rowsData=()=>[["Fecha y hora",st.ts?st.ts+" h":"-"],["Realizó",st.nombre],["Gestor de operaciones",st.gestor],["Empresa contratista",eeccName()],["Posición",st.pos],["Tipo de carga",CARGA[st.carga]||"-"],["Operación",OPN[st.op]||"-"],["Carga con N° ONU",st.onu||"-"],["Stop Work",st.sw==="Sí"?"Sí · "+st.causa:(st.sw||"-")]];
function summary(){
 renderPhotos("gen");
 const t=tally(),nc=ncItems(),crit=nc.filter(i=>i.crit);
 $("kpis").innerHTML=[["Cumple",t.C],["No cumple",t.NC],["NA",t.NA],["Cumplimiento",t.pct+"%"]].map(([a,b])=>`<div><b>${b}</b><small>${a}</small></div>`).join("");
 $("sumAlert").textContent=crit.length&&st.sw!=="Sí"?`Hay controles críticos en No cumple (${crit.map(i=>i.c).join(", ")}) y no se registró Stop Work.`:"";
 $("sumDl").innerHTML=rowsData().map(([a,b])=>`<dt>${a}</dt><dd>${esc(b||"-")}</dd>`).join("")+(nc.length?`<dt>No cumple</dt><dd>${nc.map(i=>esc(i.c)).join(", ")}</dd>`:"");
 $("msg").textContent="";
}
const fileName=()=>`Inspeccion_ANF_${(eeccName()||"EECC").replace(/[^\wÁÉÍÓÚáéíóúÑñ-]+/g,"_").slice(0,30)}_${(st.ts||stamp(new Date())).replace(" ","_").replace(":","")}.pdf`;
// jsPDF's built-in font has no star or ≤/≥ glyphs: critical controls get "*" and the comparisons are spelled out.
const pt=x=>String(x).replace(/≤/g,"<=").replace(/≥/g,">=").replace(/★/g,"*");
function buildPdf(){
 const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});
 const W=210,H=297,M=14,BLUE=[0,138,216],NAVY=[11,47,78],INK=[46,52,56],MUT=[91,103,112],RED=[214,69,69],GREEN=[0,179,122];
 const head=()=>{d.setFillColor(...NAVY);d.rect(0,0,W,24,"F");d.setFillColor(...BLUE);d.rect(0,22,W,2,"F");d.setTextColor(255,255,255);d.setFont("helvetica","bold");d.setFontSize(14);d.text("Inspección de Seguridad en Terreno – ANF",M,11);d.setFont("helvetica","normal");d.setFontSize(9);d.text(`SPO-PRO-ANF-001 · ${eeccName()} · ${st.ts||""}`,M,17.5)};
 head();
 const t=tally();
 d.autoTable({startY:30,margin:{left:M,right:M,top:30},theme:"plain",styles:{fontSize:9.5,cellPadding:1.8,textColor:INK},columnStyles:{0:{fontStyle:"bold",textColor:[0,107,168],cellWidth:48}},
  body:[...rowsData(),["Resultado",`Cumple ${t.C} · No cumple ${t.NC} · NA ${t.NA} · Cumplimiento ${t.pct}%`],["Generado",stamp(new Date())],["Leyenda","* = control crítico: un No cumple obliga a aplicar Stop Work"]].map(([a,b])=>[a,pt(b)]),
  alternateRowStyles:{fillColor:[227,242,252]},didDrawPage:()=>head()});
 groups().forEach(g=>{
  d.autoTable({startY:d.lastAutoTable.finalY+6,margin:{left:M,right:M,top:30},head:[[{content:g.t,colSpan:3}],["Código","Control","Respuesta"]],
   body:g.items.map(i=>[i.c,pt((i.crit?"* ":"")+i.t),LBL[st.ans[i.c]]||"-"]),
   styles:{fontSize:8.5,cellPadding:1.6,textColor:INK,lineColor:[221,228,234],lineWidth:.1},headStyles:{fillColor:BLUE,textColor:255,fontStyle:"bold"},
   columnStyles:{0:{cellWidth:24,fontStyle:"bold"},2:{cellWidth:22,halign:"center",fontStyle:"bold"}},
   didParseCell:c=>{if(c.section==="body"&&c.column.index===2){const v=c.cell.raw;if(v==="No cumple"){c.cell.styles.fillColor=RED;c.cell.styles.textColor=255}else if(v==="Cumple")c.cell.styles.textColor=GREEN}},
   didDrawPage:()=>head()});
 });
 const nc=ncItems();
 if(nc.length||st.sw){
  const body=nc.map(i=>[(i.crit?"* ":"")+i.c,pt(i.t),pt(st.obs[i.c]||"-")]);
  d.autoTable({startY:d.lastAutoTable.finalY+6,margin:{left:M,right:M,top:30},head:[[{content:"Detalle de los No cumple y Stop Work",colSpan:3}],["Código","Control","Observación"]],
   body:[...(body.length?body:[["-","Sin NC","-"]]),
    [{content:"Acción acordada con el EECC",styles:{fontStyle:"bold"}},{content:pt(st.accion||"-"),colSpan:2}],
    [{content:"Fecha compromiso de cierre",styles:{fontStyle:"bold"}},{content:st.fecha?st.fecha.split("-").reverse().join("-"):"-",colSpan:2}],
    [{content:"¿Se aplicó Stop Work?",styles:{fontStyle:"bold"}},{content:st.sw==="Sí"?"Sí · Causa: "+st.causa:(st.sw||"-"),colSpan:2}]],
   styles:{fontSize:8.5,cellPadding:1.6,textColor:INK,lineColor:[221,228,234],lineWidth:.1},headStyles:{fillColor:RED,textColor:255,fontStyle:"bold"},
   columnStyles:{0:{cellWidth:24,fontStyle:"bold"},1:{cellWidth:80}},didDrawPage:()=>head()});
 }
 const pics=[...st.ph.nc.map((p,j)=>({...p,k:"Evidencia No cumple "+(j+1)})),...st.ph.gen.map((p,j)=>({...p,k:"Imagen de respaldo "+(j+1)}))];
 pics.forEach((p,i)=>{
  if(i%2===0){d.addPage();head()}
  const top=i%2===0?32:32+(H-48)/2,maxW=W-2*M,maxH=(H-48)/2-12;
  d.setTextColor(...INK);d.setFont("helvetica","bold");d.setFontSize(10);d.text(`${p.k} · ${p.t}`,M,top);
  const s=Math.min(maxW/p.w,maxH/p.h),w=p.w*s,h=p.h*s;d.addImage(p.d,"JPEG",M+(maxW-w)/2,top+3,w,h,undefined,"FAST");
 });
 const n=d.getNumberOfPages();
 for(let p=1;p<=n;p++){d.setPage(p);d.setFontSize(8);d.setTextColor(...MUT);d.text(`Inspección ANF · ${st.nombre} · Página ${p} de ${n}`,W-M,H-6,{align:"right"})}
 return d;
}
const msg=t=>{$("msg").textContent=t};
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 try{return{blob:buildPdf().output("blob"),name:fileName()}}catch(e){msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
const subject=()=>`Inspección de Seguridad en Terreno ANF – ${eeccName()} – ${st.ts}`;
function bodyText(){
 const t=tally(),nc=ncItems();
 return [`*Inspección de Seguridad en Terreno – ANF*`,`Fecha y hora: ${st.ts}`,`Realizó: ${st.nombre}`,`Gestor: ${st.gestor}`,`EECC: ${eeccName()}`,`Ruta: ${st.pos} › ${CARGA[st.carga]} › ${OPN[st.op]}`,
  ``,`Resultado: Cumple ${t.C} · No cumple ${t.NC} · NA ${t.NA} · Cumplimiento ${t.pct}%`,
  ...(nc.length?[``,`No cumple:`,...nc.map(i=>`- ${i.crit?"★ ":""}${i.c} ${i.t}${st.obs[i.c]?" → "+st.obs[i.c]:""}`),...(st.accion?[`Acción acordada: ${st.accion}`]:[]),...(st.fecha?[`Fecha compromiso: ${st.fecha.split("-").reverse().join("-")}`]:[])]:[]),
  ``,`Stop Work: ${st.sw==="Sí"?"Sí · "+st.causa:st.sw}`].join("\n");
}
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
 const n=st.nombre;try{localStorage.removeItem(KEY)}catch(e){}
 st=BLANK();st.nombre=n;$("dlg").close();go(0,-1);
});

go(Math.max(0,Math.min(+st.step||0,reached())),1);
}
