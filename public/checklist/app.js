{
// One question set per procedure, written from that procedure's own document:
// §6 equipos, §8 EPP, §9 medio ambiente, §10 descripción del proceso, §11 análisis de riesgo.
const sec=(t,s,items,o={})=>({t,s,k:o.k||"sn",items,qty:o.qty});
const EQ=items=>sec("Equipos y maquinaria","Equipos",items,{k:"eq",qty:["Equipos operando en el área"]});
const EPP=items=>sec("Elementos de protección personal","EPP",[...items,"EPP en buenas condiciones de operatividad"],{qty:["Trabajadores en la faena","Trabajadores sin EPP completo"]});
const EPP_STD=["Casco de seguridad con barbiquejo","Lentes de seguridad claros u oscuros","Zapatos de seguridad","Guantes de cabritilla o nitrilo","Chaleco geólogo","Buzo de papel","Bloqueador solar","Respirador de medio rostro con filtros","Mascarilla desechable"];
const PREV_STD=["Charla de seguridad de 5 minutos realizada","Análisis de riesgo del trabajo (ART) realizado y firmado","Check list de maquinarias realizado","Autorización del Supervisor para iniciar, con registro","Procedimiento difundido al personal (DS N°44, deber de informar los riesgos)"];
// §9 is the same in PTO-CAI-001, 002, 003 and 010.
const MA_STD=extra=>sec("Medio ambiente y orden","Medio ambiente",[...extra,"Agua salada aplicada en caminos para evitar la polución","Sin derrames de combustible (si ocurre, se contiene según el procedimiento de emergencias ambientales)","Residuos peligrosos dispuestos en la bodega RESPEL","Agentes extintores disponibles","Residuos dispuestos en contenedores según su naturaleza","Área limpia y ordenada antes, durante y al término de la jornada"]);
// §11 of 003 and 010 (cargador frontal en galpón).
const CARGADOR=["Estado operativo del cargador frontal verificado","Uso de los tres puntos de apoyo al subir y bajar del equipo","Operador verifica que el área esté libre y expedita antes de iniciar","Trabajadores fuera del radio de acción del cargador en movimiento","Bocina al ingresar y salir del galpón de acopio","Acciones temerarias o condiciones anormales de los equipos informadas a la jefatura"];
const PROCS=[
 {code:"PTO-CAI-001",short:"Recepción",name:"Recepción de concentrados minerales",desc:"Camión batea o rotainer",sections:[
  sec("Controles previos a la faena","Controles previos",[...PREV_STD.filter(x=>!x.startsWith("Autorización")),"Gestiones operativas informadas (galpón de almacenamiento y cantidad por lote)"]),
  sec("Segregación del área de trabajo","Segregación",["Área segregada con conos y cadenas","Letreros de advertencia que exigen pedir permiso para ingresar","Control de acceso al área durante la actividad"]),
  EQ(["Cargador frontal","Reach stacker","Equipo RAM Revolver","Romana"]),
  EPP(EPP_STD),
  sec("Ingreso y pesaje inicial","Ingreso y pesaje",["Nómina de equipos entregada por el cliente","Camión verificado en la nómina por el personal de seguridad","Tara registrada en romana y cotejada con la guía del transportista","Camión con diferencia de pesaje devuelto a la empresa de origen","Camión dirigido a la descarga según indicaciones del movilizador"]),
  sec("Descarga en camión batea","Descarga batea",["Sellos retirados por el surveyor después del pesaje","Camión alineado en la zona de descarga designada","Carpa retirada por el conductor con EPP adecuado","Entorno verificado como seguro antes de accionar la batea","Tolva descendida al finalizar la descarga","Restos de material limpiados de la estructura del camión"]),
  sec("Descarga en camión rampa (rotainer)","Descarga rotainer",["Camión guiado por el movilizador a un lugar apto para reach stacker y RAM Revolver","Operador de reach stacker inicia solo con la señal del movilizador","Área de descarga despejada antes de cualquier movimiento","Sin maniobras en paralelo con otros equipos (cargador frontal)","Rotainer volteado en el sector de acopio definido y reposicionado sobre la rampa"]),
  sec("Pesaje final y cierre","Pesaje final",["Pesaje final con ticket y documentación entregados","Salida autorizada y a velocidad controlada","Planilla de despacho de la jornada enviada al cliente"]),
  sec("Medidas de control del riesgo","Control de riesgos",["Comunicación permanente entre conductor y movilizador","Velocidad máxima respetada, conducción a la defensiva","Motor apagado con el camión estacionado","Descarga controlada bajo supervisión","Supervisión permanente para evitar robo o pérdida de carga"]),
  MA_STD([])]},
 {code:"PTO-CAI-002",short:"Despacho",name:"Despacho de concentrados minerales en rotainer",desc:"Carga de rotainer con cargador frontal",sections:[
  sec("Controles previos a la faena","Controles previos",[...PREV_STD,"Galpón de despacho ratificado por el Supervisor (coordinado con el Jefe de Operaciones)"]),
  EQ(["Cargador frontal","Grúa horquilla","Romana"]),
  EPP(EPP_STD),
  sec("Ingreso y pesaje inicial","Ingreso y pesaje",["Nómina confirmada por el cliente entregada a vigilancia","Camión chequeado por vigilancia antes de ingresar","Camión espera en el umbral de la romana hasta su turno","Tara registrada en romana","Conductor informado del galpón donde se cargará"]),
  sec("Carga del rotainer en galpón","Carga",["Ingreso al galpón guiado por el movilizador","Camión en la posición indicada por el movilizador","Tapa del rotainer retirada con grúa horquilla","Cantidad de material calculada según la tara del equipo","Rotainer cargado con cargador frontal","Tapa repuesta con grúa horquilla antes de salir del galpón"]),
  sec("Pesaje final y salida","Pesaje final",["Pesaje final en romana","Ticket y guía de despacho entregados al conductor","Sellos puestos por el surveyor en las pasarelas","Conductor autorizado a retirarse después de romaneo y sellos"]),
  sec("Medidas de control del riesgo","Control de riesgos",["Chequeo de maquinaria: estado y operatividad verificados","Uso de los tres puntos de apoyo al subir y bajar de equipos","Área de trabajo demarcada","Comunicación permanente entre conductor y movilizador","Indicaciones oportunas del puntero","Motor apagado con el camión estacionado","Velocidad máxima respetada, conducción a la defensiva","Distancia de seguridad con los equipos en movimiento","Operadores calificados en cargador frontal y grúa horquilla"]),
  MA_STD([])]},
 {code:"PTO-CAI-003",short:"Mezcla",name:"Mezcla de concentrados minerales (homogenizar)",desc:"Homogenizar lotes con cargador frontal",sections:[
  sec("Controles previos a la faena","Controles previos",[...PREV_STD,"Lotes a intervenir identificados según lo solicitado por el cliente","Instrucción ratificada por el Supervisor (coordinada con el Jefe de Operaciones)"]),
  EQ(["Cargador frontal"]),
  EPP(EPP_STD),
  sec("Mezcla del concentrado","Mezcla",["Lote a homogenizar indicado al operador del cargador frontal","Proporción de mezcla según las especificaciones solicitadas","Material mezclado acopiado en el nuevo lote programado dentro del galpón","Proceso repetido hasta completar el material solicitado","Resultados informados al cliente para coordinar el muestreo"]),
  sec("Medidas de control del riesgo","Control de riesgos",CARGADOR),
  MA_STD(["Retiro de materiales sobrantes y limpieza de superficies","Contaminantes en el concentrado reportados al Supervisor"])]},
 {code:"PTO-CAI-010",short:"Harneo",name:"Harneo de concentrados minerales",desc:"Harnero y cargador frontal",sections:[
  sec("Controles previos a la faena","Controles previos",[...PREV_STD,"Lote a harnear identificado","Medida de harneo ratificada por el Supervisor con el cliente (2\", 1\", ½\", ¼\" o ⅛\")"]),
  EQ(["Cargador frontal","Harnero"]),
  EPP(EPP_STD),
  sec("Harneo de la carga","Harneo",["Harnero ubicado a 2 o 3 metros del lote","Producto fino depositado en el lugar asignado para el nuevo acopio","Material que no pasa repasado con la pala y harneado de nuevo","Carga rechazada acopiada en maxibags resistentes, en el área designada","Área de acopio de carga rechazada delimitada","Harnero retirado al terminar la faena","Sector del galpón limpio, sin producto rechazado"]),
  sec("Medidas de control del riesgo","Control de riesgos",CARGADOR),
  MA_STD(["Contaminantes reportados al Supervisor"])]},
 {code:"PTO-CAI-015",short:"Ceniza de soda",name:"Ceniza de soda: recepción, ensacado, acopio y despacho",desc:"Maxisacos, pallets, encarpado y despacho",sections:[
  sec("Controles previos a la faena","Controles previos",["ART, charla de 5 minutos y check list de equipos firmados por el Supervisor","Inspección pre-operacional de cargador frontal y grúa horquilla","Capacidad nominal de carga de la maquinaria y horquillas verificada","Hoja de Datos de Seguridad (HDS) disponible en terreno","Procedimiento difundido al personal"]),
  EQ(["Cargador frontal (alarma de retroceso y baliza)","Grúa horquilla (mín. 3,0 t)","Reach stacker","Excavadora o retroexcavadora","Cinta transportadora","Estación de ensacado (buzón)","Romana camionera","Transpaleta con báscula","Alza-hombre o pértigas para encarpado"]),
  EPP(["Casco de seguridad con barbiquejo","Calzado de seguridad","Chaleco alta visibilidad o geólogo con reflectantes","Bloqueador solar FPS 50+","Respirador full face con filtros P100","Antiparras herméticas (goggles)","Guantes de cabritilla o nitrilo","Buzo tipo Tyvek","Arnés de 4 argollas y cabo de vida (sobre 1,80 m)"]),
  sec("Recepción a granel","Recepción",["Nómina y documentación verificadas en portería","Pesaje inicial en romana","Ingreso a la zona de acopio a máx. 10 km/h","Área segregada con conos y paso peatonal delimitado","Desencarpe a nivel de piso, sin trepar a la tolva","Descarga guiada por el señalero o movilizador","Restos de material limpiados del camión (aire o escobas)","Pesaje final y ticket entregado"]),
  sec("Acopio y ensacado","Ensacado",["Terraplén formado con el cargador a una altura adecuada","Cinta transportadora en óptimas condiciones mecánicas","Buzón de ensacado trasladado trincado con fajas","Funcionamiento mecánico del buzón revisado","Paleta corta flujo del buzón operativa","Vertido lento y a baja altura sobre la tolva","Asas del maxisaco revisadas (sacos dañados rechazados)","Maxisaco llenado al peso objetivo (1.000 a 1.200 kg)","Boca del maxisaco anudada o sellada","Manos fuera de zonas de corte o guillotina"]),
  sec("Paletizado, acopio exterior y encarpado","Acopio y encarpado",["Pallets inspeccionados (sin tablas rotas ni clavos expuestos)","Maxisaco centrado sobre el pallet","Traslado a máx. 10 km/h con la carga a no más de 30 cm","Patio firme, nivelado y con drenaje","Apilamiento de máximo 2 niveles","Pasillos de 1,5 m entre filas","Sin pallets defectuosos ni maxisacos deformados en las pilas","Sin subir a los maxisacos sin alza-hombre o sistema anticaídas","Lona desplegada con pértigas o plataforma, entre 2 o más personas","Carpa asegurada con fajas rachet a nivel de piso","Sin bolsas de viento ni solapas sueltas"]),
  sec("Despacho y carguío","Despacho",["Orden de despacho, HDS y documentación del vehículo verificadas","Tara registrada en romana","Rampla limpia, seca y sin objetos punzantes","Zona de despacho segregada con conos y cadenas","Chofer en la zona peatonal de seguridad durante la carga","Carga centrada, de adelante hacia atrás","Sin sobrepasar la capacidad ni la altura máxima del camión","Trincado con fajas rachet con la grúa apagada o alejada","Arnés y línea de vida sobre 1,80 m","Camión encarpado","Pesaje final y guía de despacho timbrada"]),
  sec("Medidas de control del riesgo","Control de riesgos",["Distancia de seguridad de 10 m del cargador frontal","Peatones fuera de la zona de maniobra de la grúa horquilla","Nadie bajo cargas suspendidas ni en el radio de giro de los equipos"]),
  sec("Medio ambiente y orden","Medio ambiente",["Supresión de polvo o mangas confinadas en vertido y desencarpe","Derrames recogidos en seco (pala o aspirado), sin aplicar agua","Maxisacos rotos y material contaminado dispuestos como residuo (DS 148)","Zonas limpias de astillas, zunchos y fajas sueltas"])]},
 {code:"PGC-8618",short:"Secado",name:"Secado de concentrado de cobre",desc:"Turbo calefactores y cargador frontal",sections:[
  sec("Controles previos a la faena","Controles previos",["Charla de seguridad realizada","Autorización del Supervisor de terreno, con registro","Inducción de seguridad registrada y firmada (personal y empresas externas)","Charla de uso y mantenimiento del EPP","Check list de maquinaria pesada al inicio de la jornada","Riesgos e índice UV del día informados","Lote a secar identificado y ratificado por el Supervisor"]),
  EQ(["Turbo calefactores","Ventilador","Extensión eléctrica","Cargador frontal","Harnero"]),
  EPP(EPP_STD.map(x=>x==="Zapatos de seguridad"?"Zapatos de seguridad dieléctricos":x)),
  sec("Secado de la carga","Secado",["Portones del galpón abiertos para ventilación (09:00 a 19:00)","Turbo calefactores ubicados a 2 metros del lote","Extensión eléctrica conectada antes del encendido","Turbo calefactor encendido ya en su ubicación","Carga con exceso de humedad removida con el cargador frontal","Turbo calefactor movido cada 2 horas, apagado antes de moverlo","Turbo calefactor tomado desde las manillas de agarre","Humedad confirmada por la empresa especialista (muestreo)","Carga apta despachada con cargador frontal al camión designado","Portones cerrados a las 19:00"]),
  sec("Medidas de control del riesgo","Control de riesgos",["Trabajadores fuera del radio de acción de camiones y cargador","Camión completamente detenido antes del carguío","Escaleras de base para subir y bajar del camión","Operador verifica que el área esté libre antes del carguío","Bocina al ingresar y salir del galpón","Nadie bajo carga suspendida","Áreas con vehículos en movimiento señalizadas","Velocidades señalizadas respetadas","Elementos de primeros auxilios disponibles","Prohibido fumar en el área de trabajo","Sin uso de celulares ni aparatos electrónicos en la faena","Pausas activas de los operadores"]),
  sec("Medio ambiente y orden","Medio ambiente",["Caminos humectados y tránsito a baja velocidad","Equipos inflamables alejados de fuentes de ignición, con extintor","Sin derrames de combustible","Residuos dispuestos en contenedores según su naturaleza","Área limpia y ordenada al término de la jornada"])]}
];
PROCS.forEach(p=>p.label=`${p.code} ${p.short}`);
let S=[],P=null;
const OPT={sn:["Sí","No","N/A"],eq:["Bueno","Regular","Malo","N/A"]};
const KEY="ulog-check-cai-001-v1";  // older single-form save, moved into STORE on first load
const STORE="ulog-check-procs-v3";    // {code: saved form}; v3 because the question sets changed
const PHK=code=>"ulog-check-fotos-v3:"+code;
const readStore=()=>{try{return JSON.parse(localStorage.getItem(STORE)||"{}")||{}}catch(e){return{}}};
let photos=[];
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function renderSecs(){
$("secs").innerHTML=S.map((s,i)=>`<section class="card sec" aria-labelledby="h${i}">
<h2 id="h${i}"><span class="n">${i+1}</span>${esc(s.t)}<span class="cnt" id="c${i}"></span></h2>
${s.items.map((it,j)=>`<div class="it" id="it-${i}-${j}"><p id="l-${i}-${j}">${esc(it)}</p><div class="seg" role="radiogroup" aria-labelledby="l-${i}-${j}">${OPT[s.k].map(o=>`<label><input type="radio" name="q-${i}-${j}" value="${o}"><span>${o}</span></label>`).join("")}</div></div>`).join("")}
${(s.qty||[]).map((q,j)=>`<label class="qty" for="n-${i}-${j}"><span>${esc(q)}</span><input type="number" inputmode="numeric" min="0" step="1" id="n-${i}-${j}"></label>`).join("")}
<label class="f obs">Observaciones<textarea id="o-${i}" placeholder="Hallazgos, acciones tomadas, responsables…"></textarea></label>
</section>`).join("");
}

const val=n=>{const r=document.querySelector(`input[name="${n}"]:checked`);return r?r.value:""};
const txtIds=["proc","cliente","inspector","supervisor"];
const p2=n=>String(n).padStart(2,"0");
const stamp=d=>`${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
let ts="";
function showTs(){const o=$("ts");o.textContent=ts?ts+" h":"Se registra al marcar el primer ítem";o.classList.toggle("empty",!ts)}

function collect(){
 const st={ts,f:{},r:{},n:{},o:{}};
 txtIds.forEach(id=>st.f[id]=$(id).value);
 st.f.turno=val("turno");st.f.sector=val("sector");
 S.forEach((s,i)=>{s.items.forEach((_,j)=>st.r[`${i}-${j}`]=val(`q-${i}-${j}`));(s.qty||[]).forEach((_,j)=>st.n[`${i}-${j}`]=$(`n-${i}-${j}`).value);st.o[i]=$(`o-${i}`).value});
 return st;
}
function apply(st){
 ts=st.ts||"";
 txtIds.forEach(id=>{if(st.f&&st.f[id]!=null)$(id).value=st.f[id]});
 ["turno","sector"].forEach(n=>{const v=st.f&&st.f[n];if(v){const r=document.querySelector(`input[name="${n}"][value="${CSS.escape(v)}"]`);if(r)r.checked=true}});
 Object.entries(st.r||{}).forEach(([k,v])=>{if(!v)return;const r=document.querySelector(`input[name="q-${k}"][value="${CSS.escape(v)}"]`);if(r)r.checked=true});
 Object.entries(st.n||{}).forEach(([k,v])=>{const e=$(`n-${k}`);if(e)e.value=v});
 Object.entries(st.o||{}).forEach(([k,v])=>{const e=$(`o-${k}`);if(e)e.value=v});
}
function stats(st){
 let si=0,no=0,na=0,malo=0,done=0,total=0;
 S.forEach((s,i)=>s.items.forEach((_,j)=>{const v=st.r[`${i}-${j}`];total++;if(v)done++;
  if(s.k==="sn"){if(v==="Sí")si++;else if(v==="No")no++;else if(v==="N/A")na++}
  else{if(v==="Malo")malo++;if(v==="N/A")na++}}));
 const pct=si+no?Math.round(si/(si+no)*100):null;
 const res=done<total?"INCOMPLETO":(no===0&&malo===0?"CONFORME":"NO CONFORME");
 return{si,no,na,malo,done,total,pct,res};
}
function digest(st){
 const hall=[],reg=[],pend=[],blk=[],qty=[],obs=[];
 S.forEach((s,i)=>{let a=0,b=0,c=0,m=0;
  s.items.forEach((it,j)=>{const v=st.r[`${i}-${j}`];
   if(!v)pend.push({it,sec:S[i].s});
   if(v==="No"||v==="Malo")hall.push({it,v,sec:S[i].s});
   if(v==="Regular")reg.push({it,sec:S[i].s});
   if(v==="Sí"||v==="Bueno")a++;else if(v==="No"||v==="Malo")b++;else if(v==="N/A")c++;else if(v==="Regular")m++;});
  blk.push({n:S[i].s,k:s.k,a,b,c,m,t:s.items.length});
  (s.qty||[]).forEach((q,j)=>qty.push({q,v:st.n[`${i}-${j}`]||"-"}));
  if(st.o[i])obs.push({sec:S[i].s,t:st.o[i].trim()});
 });
 return{hall,reg,pend,blk,qty,obs};
}
const blkLine=b=>b.k==="eq"?`Bueno ${b.a} · Regular ${b.m} · Malo ${b.b} · N/A ${b.c}`:`Sí ${b.a} · No ${b.b} · N/A ${b.c}`;
const resIcon=r=>r==="CONFORME"?"✅":r==="NO CONFORME"?"⚠️":"⏳";
const resLine=k=>k.res==="NO CONFORME"?"NO CONFORME – detener y corregir":k.res==="INCOMPLETO"?"INCOMPLETO – faltan ítems por responder":"CONFORME";
function reportWA(st,k){
 const D=digest(st),L=[],pct=k.pct==null?"–":k.pct+"%";
 L.push("*CHECKLIST DE PROCEDIMIENTO INTERSEA*");
 L.push(`_${P?P.code+" "+P.name:"-"} · Centro de Acopio Integral_`);
 L.push("");
 L.push(`${resIcon(k.res)} *${resLine(k)}*`);
 L.push(`Cumplimiento: *${pct}*  (Sí ${k.si} · No ${k.no} · N/A ${k.na})`);
 L.push(`Equipos en estado Malo: *${k.malo}*`);
 L.push("");
 L.push("*Datos*");
 L.push(`• Fecha y hora: ${st.ts||"-"}`);
 L.push(`• Sector: ${st.f.sector||"-"} · Turno: ${st.f.turno||"-"}`);
 L.push(`• Procedimiento: ${st.f.proc||"-"}`);
 if(st.f.cliente)L.push(`• Cliente: ${st.f.cliente}`);
 L.push(`• Inspector: ${st.f.inspector||"-"}`);
 L.push(`• Supervisor: ${st.f.supervisor||"-"}`);
 L.push("");
 L.push("*Hallazgos que requieren acción*");
 if(D.hall.length)D.hall.forEach((h,n)=>L.push(`${n+1}. ${h.it} – *${h.v}* _(${h.sec})_`));else L.push("Sin hallazgos.");
 if(D.reg.length){L.push("");L.push("*Equipos en estado Regular*");D.reg.forEach(r=>L.push(`• ${r.it}`))}
 if(D.obs.length){L.push("");L.push("*Observaciones*");D.obs.forEach(o=>L.push(`• _${o.sec}:_ ${o.t}`))}
 L.push("");
 L.push("*Resultado por bloque*");
 D.blk.forEach(b=>L.push(`• ${b.n}: ${blkLine(b)}`));
 L.push("");
 L.push("*Cantidades*");
 D.qty.forEach(q=>L.push(`• ${q.q}: ${q.v}`));
 if(photos.length){L.push("");L.push(`*Registro fotográfico:* ${photos.length} foto${photos.length>1?"s":""} (en el PDF)`)}
 if(D.pend.length){L.push("");L.push(`_Quedan ${D.pend.length} ítems sin responder._`)}
 L.push("");
 L.push(`_Enviado: ${stamp(new Date())}_`);
 return L.join("\n");
}
function reportMail(st,k){
 const D=digest(st),L=[],pct=k.pct==null?"–":k.pct+"%",HR="────────────────────────────";
 L.push("Estimados:");
 L.push("");
 L.push(`Les comparto el resultado del checklist de procedimiento INTERSEA realizado el ${st.ts||"-"} en ${st.f.sector||"el Centro de Acopio Integral"}.`);
 L.push("");
 L.push(`RESULTADO: ${resLine(k)}`);
 L.push(`Cumplimiento: ${pct} (Sí ${k.si} · No ${k.no} · N/A ${k.na})`);
 L.push(`Equipos en estado Malo: ${k.malo}`);
 if(D.pend.length)L.push(`Ítems sin responder: ${D.pend.length}`);
 L.push("");
 L.push("DATOS DE LA INSPECCIÓN");L.push(HR);
 L.push(`Fecha y hora: ${st.ts||"-"}`);
 L.push(`Sector / turno: ${st.f.sector||"-"} / ${st.f.turno||"-"}`);
 L.push(`Procedimiento: ${st.f.proc||"-"}`);
 L.push(`Cliente: ${st.f.cliente||"-"}`);
 L.push(`Inspector: ${st.f.inspector||"-"}`);
 L.push(`Supervisor responsable: ${st.f.supervisor||"-"}`);
 L.push("");
 L.push("HALLAZGOS QUE REQUIEREN ACCIÓN");L.push(HR);
 if(D.hall.length)D.hall.forEach((h,n)=>L.push(`${n+1}. ${h.it}: ${h.v} (${h.sec})`));else L.push("Sin hallazgos.");
 if(D.reg.length){L.push("");L.push("EQUIPOS EN ESTADO REGULAR");L.push(HR);D.reg.forEach(r=>L.push(`- ${r.it}`))}
 if(D.obs.length){L.push("");L.push("OBSERVACIONES");L.push(HR);D.obs.forEach(o=>L.push(`- ${o.sec}: ${o.t}`))}
 L.push("");
 L.push("RESULTADO POR BLOQUE");L.push(HR);
 D.blk.forEach((b,i)=>L.push(`${i+1}. ${b.n}: ${blkLine(b)}`));
 L.push("");
 L.push("CANTIDADES");L.push(HR);
 D.qty.forEach(q=>L.push(`- ${q.q}: ${q.v}`));
 L.push("");
 if(photos.length){L.push("REGISTRO FOTOGRÁFICO");L.push(HR);L.push(`${photos.length} foto${photos.length>1?"s":""}, incluidas en el PDF.`);L.push("")}
 L.push("DETALLE DE CONTROLES");L.push(HR);
 S.forEach((s,i)=>{L.push(`${i+1}. ${s.t}`);s.items.forEach((it,j)=>L.push(`   [${st.r[`${i}-${j}`]||"Sin responder"}] ${it}`))});
 L.push("");
 L.push("Saludos,");
 L.push(st.f.inspector||"");
 L.push(`${P?P.code:""} · Enviado el ${stamp(new Date())}`);
 return L.join("\n");
}
const report=reportMail;
function update(save=true){
 const st=collect(),k=stats(st);
 $("barI").style.width=(k.total?k.done/k.total*100:0)+"%";
 $("progT").textContent=`${k.done} de ${k.total} ítems`;
 $("pctT").textContent=k.pct==null?"–":k.pct+"%";
 $("nSi").textContent=k.si;$("nNo").textContent=k.no;$("nNa").textContent=k.na;$("nMalo").textContent=k.malo;
 $("resC").className="card res "+(k.res==="CONFORME"?"r-ok":k.res==="NO CONFORME"?"r-bad":"r-pend");
 const b=$("badge");
 b.className="badge "+(k.res==="CONFORME"?"ok":k.res==="NO CONFORME"?"bad":"pend");
 b.textContent=k.res==="INCOMPLETO"?`Faltan ${k.total-k.done} ítems por responder`:k.res==="CONFORME"?`Conforme · ${k.pct==null?"–":k.pct+"%"}`:`No conforme · detener y corregir`;
 S.forEach((s,i)=>{let d=0;s.items.forEach((_,j)=>{const v=st.r[`${i}-${j}`];if(v)d++;$(`it-${i}-${j}`).classList.toggle("miss",!v&&shown)});$(`c${i}`).textContent=`${d}/${s.items.length}`;$(`c${i}`).classList.toggle("full",d===s.items.length)});
 $("pendNote").innerHTML=k.done<k.total?`<span class="warn">Quedan ${k.total-k.done} ítems sin responder.</span> Puedes enviarlo igual; aparecerán como “sin responder”.`:"";
 const subj=`${k.res} – Checklist de procedimiento INTERSEA ${st.f.sector||"CAI"} – ${st.ts||stamp(new Date())}`.replace(/\s+/g," ").trim();
 $("mail").href=`mailto:?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(reportMail(st,k))}`;
 $("wa").href=`https://wa.me/?text=${encodeURIComponent(reportWA(st,k))}`;
 if(save&&P){try{const all=readStore();all[P.code]=st;localStorage.setItem(STORE,JSON.stringify(all))}catch(e){}}
}
let shown=false;
function renderPicker(){
 const all=readStore();
 $("procs").innerHTML=PROCS.map((p,i)=>{const sv=all[p.code];const n=sv?Object.values(sv.r||{}).filter(Boolean).length:0;
  return `<button type="button" data-p="${i}"><span>${esc(p.code)}</span><b>${esc(p.short)}</b><small>${esc(p.desc)}</small>${n?`<em class="go">En curso · ${n}</em>`:""}</button>`}).join("");
}
function setProc(p){
 P=p;S=p?p.sections:[];renderSecs();
 $("proc").value=p?p.label:"";$("procName").textContent=p?`${p.code} · ${p.name}`:"";
 $("hCode").hidden=!p;$("hCode").textContent=p?p.code:"";
 $("hSub").textContent=p?`${p.name} · Centro de Acopio Integral`:"Centro de Acopio Integral · Inter Sea SpA";
 document.body.classList.toggle("picking",!p);
}
function clearForm(){
 document.querySelectorAll("main input[type=radio]").forEach(r=>r.checked=false);
 document.querySelectorAll("main input[type=text],main input[type=number],main textarea").forEach(e=>e.value="");
 ts="";
}
// Open a procedure: its own saved answers and photos come back.
function openProc(p){
 clearForm();setProc(p);
 const sv=readStore()[p.code];if(sv)apply(sv);
 try{photos=JSON.parse(localStorage.getItem(PHK(p.code))||"[]")}catch(e){photos=[]}
 renderPhotos();$("fMsg").textContent="";showTs();shown=false;update();
 try{history.pushState({proc:p.code},"")}catch(e){}
 window.scrollTo({top:0,behavior:"smooth"});
}
function toPicker(){setProc(null);photos=[];renderPicker();window.scrollTo({top:0,behavior:"smooth"})}
$("procs").addEventListener("click",e=>{const b=e.target.closest("[data-p]");if(b)openProc(PROCS[+b.dataset.p])});
// "Cambiar" and the phone's back button both return to the list; answers stay saved per procedure.
$("chg").addEventListener("click",()=>{if(history.state&&history.state.proc)history.back();else toPicker()});
addEventListener("popstate",()=>{if(P)toPicker()});
// Saves from earlier question sets no longer match the questions, so they are dropped.
try{[KEY,"ulog-check-procs-v2"].forEach(k=>localStorage.removeItem(k));Object.keys(localStorage).filter(k=>k.startsWith("ulog-check-fotos-v2:")).forEach(k=>localStorage.removeItem(k))}catch(e){}
setProc(null);renderPicker();
showTs();
const touch=e=>{if(e.target.closest&&e.target.closest("#fotosC"))return;if(!ts&&e.target.closest&&e.target.closest("main")){ts=stamp(new Date());showTs()}update()};
document.addEventListener("input",touch);
document.addEventListener("change",touch);
$("mail").addEventListener("click",()=>{shown=true;update(false)});
$("wa").addEventListener("click",()=>{shown=true;update(false)});
$("copy").addEventListener("click",async()=>{
 msg("");
 shown=true;const st=collect();update(false);
 try{await navigator.clipboard.writeText(report(st,stats(st)));$("copyT").textContent="Informe copiado"}
 catch(e){$("copyT").textContent="No se pudo copiar"}
 setTimeout(()=>$("copyT").textContent="Copiar informe",2500);
});

const fileName=st=>`Checklist_INTERSEA_${P?P.code+"_":""}${(st.f.sector||"CAI").replace(/\s/g,"")}_${(st.ts||stamp(new Date())).replace(" ","_").replace(":","")}.pdf`;
const msg=t=>{$("msg").textContent=t};
function buildPdf(st,k){
 const {jsPDF}=window.jspdf;const d=new jsPDF({unit:"mm",format:"a4"});
 const W=210,M=14,BLUE=[0,138,216],DEEP=[0,107,168],INK=[46,52,56],MUT=[91,103,112],OR=[243,146,0],ORT=[255,241,221],ORX=[166,85,0],BT=[227,242,252],GT=[233,237,240],LN=[221,228,234];
 d.setFillColor(...BLUE);d.rect(0,0,W,30,"F");

 d.setTextColor(255,255,255);d.setFont("helvetica","bold");d.setFontSize(15);d.text("Checklist de procedimiento INTERSEA",M,14);
 d.setFont("helvetica","normal");d.setFontSize(9);d.text(`${P?P.code+" "+P.name:""} · Centro de Acopio Integral · Inter Sea SpA`,M,20.5);
 const base={margin:{left:M,right:M,top:16,bottom:16},theme:"grid",styles:{fontSize:8.5,cellPadding:1.6,textColor:INK,lineColor:LN,lineWidth:.2}};
 d.autoTable({...base,startY:38,columnStyles:{0:{fontStyle:"bold",fillColor:BT,textColor:DEEP,cellWidth:36},2:{fontStyle:"bold",fillColor:BT,textColor:DEEP,cellWidth:30}},
  body:[["Fecha y hora","Inspección: "+(st.ts||"-"),"Generado",stamp(new Date())],["Turno",st.f.turno||"-","Sector",st.f.sector||"-"],["Procedimiento",st.f.proc||"-","Cliente",st.f.cliente||"-"],["Inspector",st.f.inspector||"-","Supervisor",st.f.supervisor||"-"]]});
 let y=d.lastAutoTable.finalY+6;
 const col=k.res==="CONFORME"?BLUE:k.res==="NO CONFORME"?OR:MUT;
 d.setFillColor(...col);d.roundedRect(M,y,W-2*M,22,3,3,"F");
 if(k.res==="NO CONFORME")d.setTextColor(...INK);else d.setTextColor(255,255,255);
 d.setFont("helvetica","bold");d.setFontSize(14);d.text(`Resultado: ${k.res}${k.res==="NO CONFORME"?" – detener y corregir":""}`,M+5,y+9);
 d.setFont("helvetica","normal");d.setFontSize(10);
 d.text(`Cumplimiento ${k.pct==null?"–":k.pct+"%"}  ·  Sí ${k.si}  ·  No ${k.no}  ·  N/A ${k.na}  ·  Equipos en estado Malo ${k.malo}${k.done<k.total?`  ·  Sin responder ${k.total-k.done}`:""}`,M+5,y+17);
 y+=28;
 S.forEach((s,i)=>{
  if(y>250){d.addPage();y=16}
  const body=s.items.map((it,j)=>[it,st.r[`${i}-${j}`]||"Sin responder"]);
  (s.qty||[]).forEach((q,j)=>body.push([q,st.n[`${i}-${j}`]||"-"]));
  d.autoTable({...base,startY:y,head:[[`${i+1}. ${s.t}`,s.k==="eq"?"Estado":"Respuesta"]],body,
   headStyles:{fillColor:BLUE,textColor:255,fontStyle:"bold",fontSize:10},columnStyles:{1:{cellWidth:34,halign:"center",fontStyle:"bold"}},
   didParseCell:c=>{if(c.section!=="body"||c.column.index!==1)return;const v=c.cell.raw,st2=c.cell.styles;
    if(v==="No"||v==="Malo"){st2.fillColor=ORT;st2.textColor=ORX}
    else if(v==="Sí"||v==="Bueno"){st2.fillColor=BT;st2.textColor=DEEP}
    else if(v==="Regular"){st2.fillColor=[253,239,204]}
    else if(v==="N/A"||v==="Sin responder"){st2.fillColor=GT;st2.textColor=MUT}}});
  y=d.lastAutoTable.finalY;
  if(st.o[i]){const lines=d.splitTextToSize("Observaciones: "+st.o[i],W-2*M-4);const h=lines.length*4.2+4;
   if(y+h>280){d.addPage();y=16}
   d.setFillColor(...GT);d.rect(M,y,W-2*M,h,"F");d.setTextColor(...INK);d.setFont("helvetica","italic");d.setFontSize(9);d.text(lines,M+2,y+5.5);y+=h}
  y+=5;
 });
 if(y>262){d.addPage();y=34}else y+=14;
 d.setDrawColor(...MUT);d.setLineWidth(.3);d.line(M,y,M+75,y);d.line(W-M-75,y,W-M,y);
 d.setTextColor(...MUT);d.setFont("helvetica","normal");d.setFontSize(9);
 d.text("Realizó la inspección: "+(st.f.inspector||""),M,y+5);d.text("Supervisor responsable: "+(st.f.supervisor||""),W-M-75,y+5);
 // Photo record: two photos per page, each with its time and description.
 photos.forEach((f,i)=>{
  const top=i%2===0;
  if(top){d.addPage();d.setTextColor(...DEEP);d.setFont("helvetica","bold");d.setFontSize(13);d.text("Registro fotográfico",M,16)}
  const y0=top?22:154,boxH=118,maxW=W-2*M;
  const s=Math.min(maxW/f.w,(boxH-10)/f.h),w=f.w*s,h=f.h*s;
  d.addImage(f.d,"JPEG",M+(maxW-w)/2,y0,w,h,undefined,"FAST");
  d.setTextColor(...INK);d.setFont("helvetica","bold");d.setFontSize(9);
  const cap=`Foto ${i+1} · ${f.t}${f.c?" · "+f.c:""}`;
  d.text(d.splitTextToSize(cap,maxW).slice(0,2),M,y0+h+5);
 });
 const n=d.getNumberOfPages();
 for(let p=1;p<=n;p++){d.setPage(p);d.setFontSize(8);d.setTextColor(...MUT);d.text(`${P?P.code:""} · Página ${p} de ${n}`,W-M,291,{align:"right"})}
 return d;
}
function makePdf(){
 shown=true;update(false);
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 const st=collect(),k=stats(st);
 try{return{st,k,blob:buildPdf(st,k).output("blob"),name:fileName(st)}}catch(e){msg("No se pudo generar el PDF.");return null}
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
let busy=false; // a second tap while the share menu is opening makes it fail ("share already in progress")
$("share").addEventListener("click",async()=>{
 if(busy)return;
 const r=makePdf();if(!r)return;
 busy=true;try{await shareIt(r)}finally{busy=false}
});
async function shareIt(r){
 const file=new File([r.blob],r.name,{type:"application/pdf"});
 const D=digest(r.st);
 const text=[`Checklist de procedimiento INTERSEA – ${r.st.f.sector||"CAI"}`,`Fecha y hora: ${r.st.ts||"-"}`,`Resultado: ${resLine(r.k)}`,`Cumplimiento: ${r.k.pct==null?"–":r.k.pct+"%"} · Hallazgos: ${D.hall.length}`,...(photos.length?[`Registro fotográfico: ${photos.length} foto${photos.length>1?"s":""}`]:[]),"Detalle completo en el PDF adjunto."].join("\n");
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  try{let c=false;try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).catch(()=>{});c=true}}catch(e){}await navigator.share({files:[file],title:r.name});msg(c?"Listo. El resumen quedó copiado: pégalo en el mensaje para enviarlo junto al PDF.":"")}
  catch(e){if(e&&e.name==="AbortError")return;if(e&&e.name==="NotAllowedError"){msg("El teléfono no dejó abrir el menú para compartir. Toca el botón otra vez.");return}download(r.blob,r.name);msg("No se pudo abrir el menú Compartir; se descargó el PDF para que lo adjuntes.")}
 }else{download(r.blob,r.name);msg("Este dispositivo no permite compartir archivos desde el navegador; se descargó el PDF para que lo adjuntes.")}
}
$("pdf").addEventListener("click",()=>{const r=makePdf();if(r){download(r.blob,r.name);msg("PDF descargado: "+r.name)}});
$("reset").addEventListener("click",()=>{try{$("dlg").showModal()}catch(e){}});
// the header button offers the same clean start from any step
document.getElementById("clrTop").addEventListener("click",()=>document.getElementById("reset").click());
$("dNo").addEventListener("click",()=>$("dlg").close());
$("dYes").addEventListener("click",()=>{
 if(P){try{const all=readStore();delete all[P.code];localStorage.setItem(STORE,JSON.stringify(all));localStorage.removeItem(PHK(P.code))}catch(e){}}
 clearForm();showTs();shown=false;$("dlg").close();
 if(history.state&&history.state.proc)history.back();else toPicker();
});
function shrink(file){
 return new Promise((res,rej)=>{const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{const M=1280,s=Math.min(1,M/Math.max(img.naturalWidth,img.naturalHeight));const w=Math.round(img.naturalWidth*s),h=Math.round(img.naturalHeight*s);
   const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
   URL.revokeObjectURL(url);res({d:c.toDataURL("image/jpeg",.7),w,h})};
  img.onerror=()=>{URL.revokeObjectURL(url);rej(new Error("img"))};img.src=url});
}
const MAXF=12;
function savePhotos(){if(!P)return true;try{localStorage.setItem(PHK(P.code),JSON.stringify(photos));return true}catch(e){return false}}
function renderPhotos(){
 $("fotos").innerHTML=photos.map((f,i)=>`<figure><img src="${f.d}" alt="Foto ${i+1}" data-fv="${i}"><button class="del" type="button" data-fd="${i}" aria-label="Quitar foto ${i+1}">×</button><small>Foto ${i+1} · ${esc(f.t)}</small><input type="text" data-fc="${i}" value="${esc(f.c||"")}" placeholder="Descripción (opcional)" aria-label="Descripción de la foto ${i+1}"></figure>`).join("");
}
async function addPhotos(files){
 const fm=$("fMsg");fm.textContent="";
 for(const file of files){
  if(photos.length>=MAXF){fm.textContent=`Máximo ${MAXF} fotos.`;break}
  try{const r=await shrink(file);photos.push({...r,t:stamp(new Date()),c:""})}catch(e){fm.textContent="No se pudo leer una de las fotos."}
 }
 if(!ts){ts=stamp(new Date());showTs();update()}
 renderPhotos();
 if(!savePhotos())fm.textContent="Las fotos quedaron en pantalla, pero el teléfono no tiene espacio para guardarlas si se cierra la página. Genera el PDF antes de salir.";
}
["fCam","fGal"].forEach(id=>$(id).addEventListener("change",e=>{const fs=[...e.target.files];e.target.value="";if(fs.length)addPhotos(fs)}));
$("fotos").addEventListener("click",e=>{
 const d=e.target.closest("[data-fd]");if(d){photos.splice(+d.dataset.fd,1);renderPhotos();savePhotos();$("fMsg").textContent="";return}
 const v=e.target.closest("[data-fv]");if(v){$("fViewImg").src=photos[+v.dataset.fv].d;try{$("fView").showModal()}catch(err){}}
});
$("fotos").addEventListener("input",e=>{const c=e.target.closest("[data-fc]");if(c){photos[+c.dataset.fc].c=c.value;savePhotos()}});
$("fClose").addEventListener("click",()=>$("fView").close());
update(false);
}
;
{
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const $=id=>document.getElementById(id);
// Cards rise in as they scroll into view
if(!calm&&"IntersectionObserver" in window){
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.08});
 document.querySelectorAll("main .card").forEach((c,i)=>{const r=c.getBoundingClientRect();if(r.top<innerHeight)return;c.classList.add("rv");io.observe(c)});
}
// Ripple on the answer buttons
document.addEventListener("pointerdown",e=>{
 if(calm)return;const s=e.target.closest&&e.target.closest(".seg span");if(!s)return;
 const r=s.getBoundingClientRect(),d=document.createElement("i");d.className="rip";
 d.style.left=(e.clientX-r.left)+"px";d.style.top=(e.clientY-r.top)+"px";s.appendChild(d);setTimeout(()=>d.remove(),600);
});
// Numbers bump when they change
const bump=el=>{el.classList.remove("bump");void el.offsetWidth;el.classList.add("bump")};
["nSi","nNo","nNa","nMalo","pctT"].forEach(id=>{const el=$(id);if(!el)return;let last=el.textContent;
 new MutationObserver(()=>{if(el.textContent!==last){last=el.textContent;if(!calm)bump(el)}}).observe(el,{childList:true,characterData:true,subtree:true})});
// Full bar + confetti when the inspection is complete and conforming
function confetti(){
 if(calm)return;const box=document.createElement("div");box.className="confetti";box.setAttribute("aria-hidden","true");
 const C=["#008AD8","#2EC5F2","#00B37A","#F6C86B","#FFFFFF","#5CB8EE"];
 for(let i=0;i<90;i++){const p=document.createElement("i");
  p.style.left=Math.random()*100+"vw";p.style.background=C[i%C.length];
  p.style.setProperty("--dx",(Math.random()*160-80)+"px");p.style.setProperty("--r",(Math.random()*900-450)+"deg");
  p.style.setProperty("--t",(1.8+Math.random()*1.6)+"s");p.style.animationDelay=Math.random()*.4+"s";box.appendChild(p)}
 document.body.appendChild(box);setTimeout(()=>box.remove(),4200);
}
const res=$("resC"),bar=$("barI").parentElement;let was=res.className;let ready=false;
const sync=()=>{bar.classList.toggle("done",$("barI").style.width==="100%")};
new MutationObserver(sync).observe($("barI"),{attributes:true,attributeFilter:["style"]});sync();
new MutationObserver(()=>{const now=res.className;if(now===was)return;
 if(ready&&now.includes("r-ok")&&!was.includes("r-ok"))confetti();
 was=now}).observe(res,{attributes:true,attributeFilter:["class"]});
setTimeout(()=>ready=true,300);
}
