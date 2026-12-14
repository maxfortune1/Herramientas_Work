/* Calculadora de carga: wmt ↔ dmt by moisture, average per batea/rotainer and shift projection.
   Everything recalculates on each keystroke and is kept in localStorage; there is no PDF. */
"use strict";
const $=id=>document.getElementById(id);
const STORE="calculadora-v1";
const TURNOS={A:["08:00","15:30"],B:["15:30","23:00"],C:["23:00","06:30"]};

// Shift by clock: A 08:00–15:30, B 15:30–23:00, C 23:00–06:30 (06:30–08:00 counts as A).
function turnoAt(d){const m=d.getHours()*60+d.getMinutes();return m>=930&&m<1380?"B":(m>=1380||m<390)?"C":"A"}
const p2=n=>String(n).padStart(2,"0");
const hhmm=d=>`${p2(d.getHours())}:${p2(d.getMinutes())}`;
const toMin=s=>{const m=/^(\d{1,2}):(\d{2})/.exec(s||"");return m?(+m[1])*60+(+m[2]):null};

// Accepts Chilean format (10.461,44) and plain decimals (10461.44).
function num(s){
 s=String(s||"").trim().replace(/\s/g,"");if(!s)return null;
 if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");
 else if((s.match(/\./g)||[]).length>1)s=s.replace(/\./g,"");
 const n=Number(s);return Number.isFinite(n)?n:NaN;
}
const fmt=(n,d=2)=>n.toLocaleString("es-CL",{minimumFractionDigits:d,maximumFractionDigits:d});
const fmtI=n=>Math.round(n).toLocaleString("es-CL");
const dur=m=>{m=Math.max(0,Math.round(m));return `${Math.floor(m/60)} h ${p2(m%60)} min`};

const IDS=["peso","hum","cant","tot","ini","fin","corte","meta"];
let st={dir:"w2d",tipo:"bateas",turno:turnoAt(new Date())};
try{Object.assign(st,JSON.parse(localStorage.getItem(STORE)||"{}"))}catch(e){}
// After 8 hours the saved shift is stale: take the shift and times from the clock again.
if(!st.at||Date.now()-st.at>8*3600e3){st.turno=turnoAt(new Date());st.ini=st.fin="";}
st.corte="";
const save=()=>{st.at=Date.now();try{localStorage.setItem(STORE,JSON.stringify(st))}catch(e){}};

function setRadio(name,v){const r=document.querySelector(`input[name="${name}"][value="${v}"]`);if(r)r.checked=true}
function fill(){
 IDS.forEach(id=>{if(st[id])$(id).value=st[id]});
 setRadio("dir",st.dir);setRadio("tipo",st.tipo);setRadio("turno",st.turno);
 if(!st.ini||!st.fin){$("ini").value=TURNOS[st.turno][0];$("fin").value=TURNOS[st.turno][1]}
 if(!st.corte)$("corte").value=hhmm(new Date());
}
function out(box,vals){
 const on=vals.some(v=>v!=null);$(box).classList.toggle("off",!on);
}
const unitS=()=>st.tipo==="bateas"?"batea":"rotainer";
const unitP=()=>st.tipo;

let R={};// last results, for the summary
function calc(){
 IDS.forEach(id=>st[id]=$(id).value);save();
 R={};
 // 1. Húmedo a seco
 const peso=num(st.peso),hum=num(st.hum),w2d=st.dir==="w2d";
 $("pesoL").textContent=w2d?"Peso húmedo":"Peso seco";$("pesoU").textContent=w2d?"wmt":"dmt";
 $("r1aL").textContent=w2d?"Peso seco":"Peso húmedo";
 let n1="";const humOk=hum!=null&&!isNaN(hum)&&hum>=0&&hum<100;
 if(hum!=null&&!humOk)n1="La humedad debe estar entre 0 y 99,9 %.";
 else if(peso!=null&&isNaN(peso))n1="Revisa el peso: escribe solo números, con coma para los decimales.";
 if(peso!=null&&!isNaN(peso)&&peso>=0&&humOk){
  const f=1-hum/100,wmt=w2d?peso:peso/f,dmt=w2d?peso*f:peso;
  R.c1={wmt,dmt,hum};
  $("r1a").textContent=`${fmt(w2d?dmt:wmt)} ${w2d?"dmt":"wmt"}`;
  $("r1b").textContent=`${fmt(wmt-dmt)} t`;
  $("r1c").textContent=fmt(f,4);
  out("r1",[1]);
 }else{["r1a","r1b","r1c"].forEach(i=>$(i).textContent="–");out("r1",[]);if(!n1&&peso==null&&hum==null)n1="";}
 $("n1").textContent=n1;

 // 2. Promedio
 $("cantL").textContent=st.tipo==="bateas"?"Bateas":"Rotainers";
 $("r2aL").textContent=`Promedio por ${unitS()}`;
 $("metaU").textContent=unitP();
 const cant=num(st.cant),tot=num(st.tot);
 const okC=cant!=null&&!isNaN(cant)&&cant>0,okT=tot!=null&&!isNaN(tot)&&tot>0;
 if(okC&&okT){
  const avg=tot/cant;R.c2={cant,tot,avg};
  $("r2a").textContent=`${fmt(avg)} wmt`;
  if(humOk){const f=1-hum/100;$("r2b").textContent=`${fmt(avg*f)} dmt`;$("r2c").textContent=`${fmt(tot*f)} dmt`;$("r2bE").textContent=`con ${fmt(hum,1)} % de humedad`;R.c2.f=f}
  else{$("r2b").textContent="–";$("r2c").textContent="–";$("r2bE").textContent="ingresa la humedad arriba"}
  out("r2",[1]);
 }else{["r2a","r2b","r2c"].forEach(i=>$(i).textContent="–");$("r2bE").textContent="con la humedad de arriba";out("r2",[])}

 // 3. Proyección
 let n3="",cls="";
 const a=toMin(st.ini),b0=toMin(st.fin),c0=toMin(st.corte);
 ["r3a","r3b","r3c"].forEach(i=>$(i).textContent="–");["r3aE","r3bE","r3cE"].forEach(i=>$(i).textContent="");
 out("r3",[]);
 if(a==null||b0==null||c0==null){n3="Completa la hora de inicio, fin y corte.";cls="mut"}
 else{
  // Shift C crosses midnight: move the end (and a cut after midnight) to the next day.
  const b=b0<=a?b0+1440:b0;let c=c0;if(b>1440&&c0<=b0)c+=1440;
  const len=b-a,done=Math.min(c,b)-a,left=Math.max(0,b-c);
  if(c<a||done<=0){n3="La hora de corte es antes del inicio del turno.";cls="bad"}
  else if(!okC){n3=`Ingresa arriba cuántas ${unitP()} van para proyectar.`;cls="mut"}
  else{
   const h=done/60,rate=cant/h,proj=cant+rate*left/60;
   $("r3a").textContent=`${fmtI(proj)} ${unitP()}`;
   $("r3b").textContent=`${fmt(rate,1)} / h`;$("r3bE").textContent=unitP();
   $("r3c").textContent=dur(left);$("r3cE").textContent=`quedan de ${dur(len)}`;
   R.c3={rate,proj,left,len,done};
   if(okT){const avg=tot/cant,pw=proj*avg;R.c3.pw=pw;
    $("r3aE").textContent=`≈ ${fmt(pw)} wmt`+(humOk?` · ${fmt(pw*(1-hum/100))} dmt`:"");
    $("r3bE").textContent=`${unitP()} · ${fmt(rate*avg)} wmt/h`;}
   out("r3",[1]);
   const meta=num(st.meta);
   if(meta!=null&&!isNaN(meta)&&meta>0){
    const falta=meta-cant;R.c3.meta=meta;
    if(falta<=0){n3=`Meta cumplida: van ${fmtI(cant)} de ${fmtI(meta)} ${unitP()}.`;cls="ok"}
    else if(left<=0){n3=`El turno terminó: faltaron ${fmtI(falta)} ${unitP()} para la meta.`;cls="bad"}
    else{const need=falta/(left/60);R.c3.need=need;
     if(proj>=meta){n3=`Vas bien: al ritmo actual llegas a la meta. Faltan ${fmtI(falta)} ${unitP()} (${fmt(need,1)} por hora).`;cls="ok"}
     else{n3=`No alcanzas la meta al ritmo actual: faltan ${fmtI(falta)} ${unitP()} y necesitas ${fmt(need,1)} por hora (hoy vas a ${fmt(rate,1)}).`;cls="bad"}}
   }else if(left<=0){n3="El turno ya terminó a la hora de corte: la proyección es lo realizado.";cls="mut"}
   if(done<60&&left>0){n3=(n3?n3+" ":"")+"Ojo: con menos de 1 hora de turno la proyección todavía es poco confiable.";if(!cls||cls==="ok")cls="mut"}
  }
 }
 const n=$("n3");n.textContent=n3;n.className="note "+cls;
}

function summary(){
 const L=[`*Calculadora de carga* – ${new Date().toLocaleDateString("es-CL")} – Turno ${st.turno}`];
 if(R.c1)L.push("",`Húmedo a seco (${fmt(R.c1.hum,1)} % humedad): ${fmt(R.c1.wmt)} wmt = ${fmt(R.c1.dmt)} dmt`);
 if(R.c2){L.push("",`${st.tipo==="bateas"?"Bateas":"Rotainers"} hasta las ${st.corte}: ${fmtI(R.c2.cant)} · ${fmt(R.c2.tot)} wmt`,`Promedio por ${unitS()}: ${fmt(R.c2.avg)} wmt`+(R.c2.f?` (${fmt(R.c2.avg*R.c2.f)} dmt)`:""))}
 if(R.c3){L.push(`Ritmo: ${fmt(R.c3.rate,1)} ${unitP()}/h`,`Proyección al fin del turno (${st.fin}): ${fmtI(R.c3.proj)} ${unitP()}`+(R.c3.pw?` ≈ ${fmt(R.c3.pw)} wmt`:""));
  if(R.c3.meta)L.push(`Meta: ${fmtI(R.c3.meta)} ${unitP()}`+(R.c3.need?` · se necesitan ${fmt(R.c3.need,1)} por hora`:""))}
 return L.length>1?L.join("\n"):"";
}
function msg(t){$("msg").textContent=t;clearTimeout(msg.t);if(t)msg.t=setTimeout(()=>$("msg").textContent="",6000)}

document.addEventListener("input",e=>{if(IDS.includes(e.target.id))calc()});
document.addEventListener("change",e=>{
 const t=e.target;if(t.type!=="radio")return;
 st[t.name]=t.value;
 if(t.name==="turno"){$("ini").value=TURNOS[t.value][0];$("fin").value=TURNOS[t.value][1]}
 calc();
});
$("ahora").addEventListener("click",()=>{const d=new Date();$("corte").value=hhmm(d);calc()});
$("clear").addEventListener("click",()=>{
 ["peso","hum","cant","tot","meta"].forEach(id=>$(id).value="");
 const d=new Date();st.turno=turnoAt(d);setRadio("turno",st.turno);
 $("ini").value=TURNOS[st.turno][0];$("fin").value=TURNOS[st.turno][1];$("corte").value=hhmm(d);
 calc();msg("Listo, todo en blanco.");
});
$("copy").addEventListener("click",async()=>{
 const t=summary();if(!t){msg("No hay cálculos para copiar todavía.");return}
 try{await navigator.clipboard.writeText(t);msg("Resumen copiado: pégalo en WhatsApp o en el correo.")}
 catch(e){msg("No se pudo copiar en este teléfono.")}
});

fill();calc();
