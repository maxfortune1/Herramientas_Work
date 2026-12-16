/* Planificación de embarque: each stage spreads its quantity over shifts by capacity from its start date,
   the last shift taking the remainder (same logic as the "Operativa Glencore" Excel). Cells can be changed
   by hand; the rest of the stage rebalances. Costs below, with quantities that can come from the plan.
   Exports a real .xlsx built here (no libraries: the CSP only allows our own scripts). */
"use strict";
const $=id=>document.getElementById(id);
// v3: everyone starts again from the Glencore example (VERSION 2 of the Excel); older saves are cleared.
const STORE="planificacion-v3";
try{localStorage.removeItem("planificacion-v1");localStorage.removeItem("planificacion-v2")}catch(e){}
// Generic stage names (no sites or ports): the dropdown offers these, plus "Otra" to type a name.
const GEN=["Retiro de rotainers vacíos","Carga de rotainers","Entrega de rotainers llenos","Entrega de llenos contra nave",
 "Retiro de rotainers sucios","Limpieza de rotainers","Entrega de rotainers a puerto","Porteo","Certificación","Despacho","Recepción"];
const TL={2:["A","B"],3:["1ro","2do","3ro"]};
// Equipment activation rows: by Día/Noche or by shift A, B and C.
const ACT={dn:["Día","Noche"],abc:["A","B","C"]};
const actKeys=()=>ACT[st.act.sys]||ACT.dn;
const actRow=k=>{st.act.r=st.act.r||{};return st.act.r[k]||(st.act.r[k]={in:"",inD:"1",out:"",outD:"1"})};
const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];

/* ---------- helpers ---------- */
function num(s){
 s=String(s??"").trim().replace(/\s/g,"").replace(/\$/g,"");if(!s)return null;
 if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");
 else if((s.match(/\./g)||[]).length>1||/^\d{1,3}\.\d{3}$/.test(s))s=s.replace(/\./g,"");
 const n=Number(s);return Number.isFinite(n)?n:NaN;
}
const ok=n=>n!=null&&!isNaN(n);
const fmt=(n,d=0)=>(+n).toLocaleString("es-CL",{minimumFractionDigits:d,maximumFractionDigits:d});
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const D=iso=>{const [y,m,d]=String(iso).split("-").map(Number);return new Date(y,m-1,d)};
const ISO=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const addD=(iso,n)=>{const d=D(iso);d.setDate(d.getDate()+n);return ISO(d)};
const diff=(a,b)=>Math.round((D(b)-D(a))/864e5);
const lbl=iso=>{const d=D(iso);return `${String(d.getDate()).padStart(2,"0")}-${MES[d.getMonth()]}`};
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"");
let uid=Date.now();const nid=()=>"x"+(uid++).toString(36);

/* ---------- default plan: VERSION 2 of the Excel ---------- */
function sample(){
 const e=(nombre,prov,n,cap,cant,inicio,ov={})=>({id:nid(),nombre,prov,n,cap,cant,inicio,ov});
 return{
  step:0,nombre:"Embarque 13k Glencore – Lady Litel",inicio:"2026-11-18",ton:"13.000",tpu:"26,8",uni:"485",
  act:{n:"Activación de equipos",sys:"dn",r:{"Día":{in:"2026-11-18",inD:"2",out:"2026-11-23",outD:"4"},"Noche":{in:"2026-11-19",inD:"1",out:"2026-11-22",outD:"1"}}},
  et:[
   e("Retiro de rotainers vacíos","",3,["90","90","90"],"450","2026-11-18",{"0|2":0}),
   e("Entrega de llenos contra nave","",3,["0","35","0"],"35","2026-11-27"),
   e("Carga de rotainers","ACG",2,["50","50",""],"485","2026-11-23"),
   e("Entrega de rotainers llenos","JPC, Chalvire, Brinrock, Pramax",3,["45","40","30"],"485","2026-11-23",{"0|0":20,"0|1":25,"0|2":30,"4|0":25,"4|1":25,"4|2":15}),
   e("Retiro de rotainers sucios","",3,["60","60","0"],"450","2026-11-28"),
   e("Limpieza de rotainers","Axinntus, Diaz Soza, ALS",2,["80","0",""],"450","2026-11-29"),
   e("Entrega de rotainers a puerto","",2,["80","0",""],"450","2026-12-02")
  ],
  usd:"990",base:"",venta:"",tv:"",tvM:"CLP",
  cl:[]
 };
}
function sampleCosts(s){
 const lim=s.et.find(x=>/limpieza/i.test(x.nombre));
 const c=(con,q,tar,mon="CLP",src="")=>({id:nid(),con,q,tar,mon,src});
 s.cl=[c("Porteo","45","300.000"),c("Recepción","3","1.280.000"),c("Despacho","3","1.280.000"),
  c("Certificación","8","190.000"),c("GD","4","180.000"),
  c("Limpieza","","29.500","CLP",lim?"uni:"+lim.id:""),c("ALS cert. retiro","6","280","USD")];
 return s;
}
let st;
try{st=JSON.parse(localStorage.getItem(STORE)||"null")}catch(e){st=null}
if(!st||!Array.isArray(st.et))st=sampleCosts(sample());
// Older saves had fixed rows A and B: they become Día and Noche.
if(st.act&&!st.act.r){st.act.r={"Día":st.act.A||{},"Noche":st.act.B||{}};st.act.sys="dn";delete st.act.A;delete st.act.B}
const save=()=>{try{localStorage.setItem(STORE,JSON.stringify(st))}catch(e){}};

/* ---------- plan math ---------- */
function units(){
 const u=num(st.uni);if(ok(u)&&u>0)return{v:Math.round(u),auto:false};
 const t=num(st.ton),p=num(st.tpu);
 if(ok(t)&&ok(p)&&t>0&&p>0)return{v:Math.ceil(t/p),auto:true};
 return{v:0,auto:true};
}
// Spread a stage over its shifts. Hand-set cells (ov, keyed "dayOffset|shift") count as they are.
function schedule(e){
 const n=e.n,cap=[0,1,2].map(i=>i<n?Math.max(0,num(e.cap[i])||0):0);
 const q=ok(num(e.cant))&&num(e.cant)>0?Math.round(num(e.cant)):units().v;
 const ovKeys=Object.keys(e.ov||{});const lastOv=ovKeys.reduce((m,k)=>Math.max(m,+k.split("|")[0]),-1);
 const days=[];let rem=q,d=0;
 if(!validDate(e.inicio))return{q,days,done:0,short:q,turnos:0,dias:0,first:null,last:null};
 const capDay=cap.reduce((a,b)=>a+b,0);
 while(d<=400&&(rem>0&&(capDay>0||d<=lastOv)||d<=lastOv)){
  const row=[];
  for(let t=0;t<n;t++){
   const k=`${d}|${t}`;let v;
   if(e.ov&&k in e.ov)v=Math.max(0,+e.ov[k]||0);
   else v=rem>0?Math.min(cap[t],rem):0;
   rem-=v;row.push(v);
  }
  days.push(row);d++;
 }
 while(days.length&&days[days.length-1].every(v=>!v))days.pop();
 const done=days.flat().reduce((a,b)=>a+b,0);
 const used=days.map((r,i)=>r.some(v=>v)?i:-1).filter(i=>i>=0);
 return{q,days,done,short:q-done,turnos:days.flat().filter(v=>v>0).length,dias:used.length,
  first:used.length?addD(e.inicio,used[0]):null,last:used.length?addD(e.inicio,used[used.length-1]):null};
}
function actDates(r){
 const out={};const put=(d0,nd,tag)=>{if(!validDate(d0))return;const n=Math.max(1,Math.round(num(nd)||1));for(let i=0;i<n;i++)out[addD(d0,i)]=tag};
 put(r.in,r.inD,"IN");put(r.out,r.outD,"OUT");return out;
}
function range(S){
 let a=null,b=null;const see=x=>{if(!x)return;if(!a||x<a)a=x;if(!b||x>b)b=x};
 st.et.forEach((e,i)=>{if(S[i].days.length){see(e.inicio);see(addD(e.inicio,S[i].days.length-1))}});
 actKeys().forEach(k=>Object.keys(actDates(actRow(k))).forEach(see));
 if(!a)return[];const n=Math.min(diff(a,b),400);return Array.from({length:n+1},(_,i)=>addD(a,i));
}

/* ---------- live refresh: one page, everything recalculates as you type ---------- */
let rq=0;
function refresh(names){
 // Grid and costs follow every keystroke; cost dropdowns are rebuilt only when stage names change.
 cancelAnimationFrame(rq);rq=requestAnimationFrame(()=>{renderGrid();if(names)renderCosts();else calcCosts()});
}
/* ---------- embarque ---------- */
const EMB=["nombre","inicio","ton","tpu","uni"];
function fillEmb(){
 EMB.forEach(k=>$(k).value=st[k]??"");$("actN").value=st.act.n||"";
 const sys=st.act.sys in ACT?st.act.sys:"dn";document.querySelectorAll('input[name="actSys"]').forEach(r=>r.checked=r.value===sys);
 $("actRows").innerHTML=actKeys().map(k=>{const r=actRow(k);return `<b>${k}</b>
  <label class="f" style="margin:0">IN desde<input type="date" data-a="${k}.in" value="${esc(r.in)}"></label>
  <label class="f" style="margin:0">Días IN<input type="text" inputmode="numeric" data-a="${k}.inD" value="${esc(r.inD)}"></label>
  <label class="f sp" style="margin:0">OUT desde<input type="date" data-a="${k}.out" value="${esc(r.out)}"></label>
  <label class="f" style="margin:0">Días OUT<input type="text" inputmode="numeric" data-a="${k}.outD" value="${esc(r.outD)}"></label>`}).join("");
 uniHint();
}
function uniHint(){const u=units(),t=num(st.ton),p=num(st.tpu);
 $("uniH").textContent=num(st.uni)>0?(ok(t)&&ok(p)&&p>0?`Con ${fmt(t)} t ÷ ${fmt(p,1)} t serían ${fmt(Math.ceil(t/p))}. Bórralo para usar ese cálculo.`:""):(u.v?`Calculado: ${fmt(u.v)} viajes.`:"")}
document.querySelector('[data-k="emb"]').addEventListener("change",e=>{
 const t=e.target;if(t.name!=="actSys")return;
 st.act.sys=t.value;save();fillEmb();refresh();
});
document.querySelector('[data-k="emb"]').addEventListener("input",e=>{
 const t=e.target;
 if(t.dataset.a){const [k,f]=t.dataset.a.split(".");actRow(k)[f]=t.value;save();refresh();return}
 if(t.id==="actN"){st.act.n=t.value;save();refresh();return}
 if(t.id==="inicio"){
  // Moving the start moves every stage and the IN/OUT dates by the same number of days.
  if(validDate(st.inicio)&&validDate(t.value)){const dd=diff(st.inicio,t.value);
   if(dd){st.et.forEach(x=>{if(validDate(x.inicio))x.inicio=addD(x.inicio,dd)});
    Object.values(st.act.r||{}).forEach(r=>["in","out"].forEach(f=>{if(validDate(r[f]))r[f]=addD(r[f],dd)}));
    $("actRows").querySelectorAll("[data-a]").forEach(i=>{const [k,f]=i.dataset.a.split(".");i.value=actRow(k)[f]??""});
    document.querySelectorAll(".et").forEach(b=>{const e=etById(b.dataset.id),i=b.querySelector('[data-f="inicio"]');if(e&&i)i.value=e.inicio})}}
 }
 if(EMB.includes(t.id)){st[t.id]=t.value;uniHint();save();st.et.forEach(sumEt);if(t.id==="uni"||t.id==="ton"||t.id==="tpu")st.et.forEach(e=>{const i=document.querySelector(`.et[data-id="${e.id}"] [data-f="cant"]`);if(i)i.placeholder=`${fmt(units().v)} (embarque)`});refresh()}
});

/* ---------- step 2: etapas ---------- */
const X='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const custom=e=>!!e.custom||(!!e.nombre&&!GEN.includes(e.nombre));
function etOpts(e){
 const c=custom(e);
 return `<option value="" ${!e.nombre&&!c?"selected":""} disabled>Elige la etapa…</option>`+
  GEN.map(g=>`<option ${!c&&e.nombre===g?"selected":""}>${esc(g)}</option>`).join("")+
  `<option value="__otra" ${c?"selected":""}>Otra…</option>`;
}
function renderEt(){
 $("etList").innerHTML=st.et.map((e,k)=>`<div class="et" data-id="${e.id}">
  <div class="et-h"><span class="n">${k+1}</span><select data-sel aria-label="Etapa ${k+1}">${etOpts(e)}</select>
   <button class="ib" type="button" data-del="${e.id}" aria-label="Quitar etapa ${k+1}">${X}</button></div>
  ${custom(e)?`<label class="f">Nombre de la etapa<input type="text" data-f="nombre" value="${esc(e.nombre)}" placeholder="Escribe el nombre, sin sitio ni puerto"></label>`:""}
  <div class="g2"><label class="f">Inicio<input type="date" data-f="inicio" value="${esc(e.inicio)}"></label>
   <label class="f">Cantidad<input type="text" inputmode="numeric" data-f="cant" value="${esc(e.cant)}" placeholder="${fmt(units().v)} (embarque)"></label></div>
  <div class="f">Turnos por día<div class="seg" role="radiogroup" aria-label="Turnos por día">
   <label><input type="radio" name="n-${e.id}" value="2" ${e.n===2?"checked":""}><span>2: A y B</span></label>
   <label><input type="radio" name="n-${e.id}" value="3" ${e.n===3?"checked":""}><span>3: 1ro, 2do, 3ro</span></label></div></div>
  <div class="f">Capacidad por turno<div class="caps n${e.n}">${TL[e.n].map((t,i)=>`<label class="f" style="margin:0"><span class="hint">${t}</span><input type="text" inputmode="numeric" data-cap="${i}" value="${esc(e.cap[i])}" placeholder="0"></label>`).join("")}</div></div>
  <label class="f">Proveedor <span class="hint">(opcional)</span><input type="text" data-f="prov" value="${esc(e.prov)}" placeholder="Ej.: JPC, Chalvire"></label>
  <p class="sum" data-sum></p></div>`).join("");
 st.et.forEach(sumEt);
 $("e1").textContent=st.et.length?"":"Agrega al menos una etapa.";
 refresh(true);
}
function sumEt(e){
 const box=document.querySelector(`.et[data-id="${e.id}"] [data-sum]`);if(!box)return;
 const s=schedule(e);
 if(!validDate(e.inicio)){box.textContent="Indica la fecha de inicio.";box.className="sum";return}
 if(!s.q){box.textContent="Indica la cantidad de la etapa o los viajes del embarque.";box.className="sum";return}
 if(!s.done&&!s.short){box.textContent="Indica la capacidad por turno.";box.className="sum";return}
 box.className="sum"+(s.short>0?" bad":"");
 box.innerHTML=s.short>0?`<b>Faltan ${fmt(s.short)} de ${fmt(s.q)}</b>: sube la capacidad.`:
  `<b>${fmt(s.done)}</b> en <b>${s.turnos}</b> turno${s.turnos===1?"":"s"} · ${s.first?lbl(s.first):""} al ${s.last?lbl(s.last):""} (${s.dias} día${s.dias===1?"":"s"})${Object.keys(e.ov||{}).length?" · con cambios a mano":""}`;
}
const etById=id=>st.et.find(x=>x.id===id);
$("etList").addEventListener("input",ev=>{
 const box=ev.target.closest(".et");if(!box)return;const e=etById(box.dataset.id);const t=ev.target;
 if(t.dataset.f)e[t.dataset.f]=t.value;
 if(t.dataset.cap!=null)e.cap[+t.dataset.cap]=t.value;
 save();sumEt(e);refresh(t.dataset.f==="nombre");
});
$("etList").addEventListener("change",ev=>{
 const t=ev.target;
 if(t.matches("[data-sel]")){const e=etById(t.closest(".et").dataset.id);
  if(t.value==="__otra"){e.custom=true;e.nombre=""}else{e.custom=false;e.nombre=t.value}
  save();renderEt();if(e.custom){const i=document.querySelector(`.et[data-id="${e.id}"] [data-f="nombre"]`);i&&i.focus()}return}
 if(t.type!=="radio")return;const e=etById(t.closest(".et").dataset.id);
 e.n=+t.value;e.ov={};save();renderEt();
});
$("etList").addEventListener("click",ev=>{
 const b=ev.target.closest("[data-del]");if(!b)return;
 st.et=st.et.filter(x=>x.id!==b.dataset.del);
 st.cl.forEach(c=>{if(c.src&&c.src.endsWith(":"+b.dataset.del))c.src=""});
 save();renderEt();
});
$("addEt").addEventListener("click",()=>{
 const last=st.et[st.et.length-1];
 st.et.push({id:nid(),nombre:"",prov:"",n:2,cap:["","",""],cant:"",inicio:last&&validDate(last.inicio)?last.inicio:st.inicio,ov:{}});
 save();renderEt();const inp=$("etList").lastElementChild.querySelector("select");inp&&inp.focus();
});

/* ---------- step 3: grid ---------- */
let CUR=null;
function renderGrid(){
 const S=st.et.map(schedule),days=range(S);
 const u=units().v,tot=S.reduce((a,s)=>a+s.done,0);
 const first=days[0],last=days[days.length-1];
 $("kpis").innerHTML=`<div><small>Viajes del embarque</small><b>${fmt(u)}</b></div>
  <div><small>Toneladas</small><b>${ok(num(st.ton))?fmt(num(st.ton)):"–"}</b></div>
  <div><small>Desde</small><b>${first?lbl(first):"–"}</b></div><div><small>Hasta</small><b>${last?lbl(last):"–"}</b></div>
  <div><small>Duración</small><b>${days.length} días</b></div>`;
 if(!days.length){$("grid").innerHTML="";$("e2").textContent="Todavía no hay nada que mostrar: revisa las fechas y capacidades de las etapas.";return}
 const short=st.et.map((e,i)=>S[i].short>0?`${e.nombre}: faltan ${fmt(S[i].short)}`:"").filter(Boolean);
 $("e2").textContent=short.length?"Atención – "+short.join(" · "):"";
 const W=new Set(days.filter(d=>{const w=D(d).getDay();return w===0||w===6}));
 const head=`<tr class="hd"><th class="lbl">Turno/Fecha</th>${days.map(d=>`<th class="${W.has(d)?"we":""}">${lbl(d)}</th>`).join("")}<th class="tot">Total</th></tr>`;
 const span=days.length+2;let h="";
 const AK=actKeys(),A=AK.map(k=>actDates(actRow(k)));
 if(A.some(a=>Object.keys(a).length)){
  h+=`<tr class="ttl"><td colspan="${span}"><div class="tt">${esc(st.act.n||"Activación de equipos")}</div></td></tr>`+head;
  AK.forEach((k,i)=>{h+=`<tr><td class="lbl">${k}</td>${days.map(d=>{const v=A[i][d];return v?`<td class="c ${v==="IN"?"in":"out"}">${v}</td>`:`<td class="c" style="cursor:default"></td>`}).join("")}<td class="tot"></td></tr>`});
 }
 const R=tvRate(),M=v=>"$"+fmt(Math.round(v));
 st.et.forEach((e,i)=>{
  const s=S[i];const off=validDate(e.inicio)?diff(days[0],e.inicio):0;
  h+=`<tr class="ttl"><td colspan="${span}"><div class="tt">${esc(e.nombre||"Etapa "+(i+1))}${e.prov?`<span>${esc(e.prov)}</span>`:""}</div></td></tr>`+head;
  TL[e.n].forEach((t,ti)=>{
   let rowTot=0;
   const cells=days.map((d,di)=>{const k=di-off;const v=k>=0&&k<s.days.length?s.days[k][ti]:0;rowTot+=v;
    const ov=e.ov&&(`${k}|${ti}` in e.ov);
    return `<td class="c${v?" v":""}${ov?" ov":""}" data-e="${e.id}" data-k="${k}" data-t="${ti}" data-d="${d}">${v||""}</td>`}).join("");
   h+=`<tr><td class="lbl">${t}</td>${cells}<td class="tot">${rowTot?fmt(rowTot):""}</td></tr>`;
  });
  // cost of each day: that day's trips in this stage x the per-trip rate
  if(R!=null){let tt=0;
   h+=`<tr class="cost"><td class="lbl" title="Viajes del día × tarifa $${fmt(R)}">Costo</td>${days.map((d,di)=>{const k=di-off;const v=k>=0&&k<s.days.length?s.days[k].reduce((a,b)=>a+b,0):0;tt+=v;
    return v?`<td class="c m" title="${lbl(d)}: ${fmt(v)} viajes × $${fmt(R)} = $${fmt(v*R)}">${M(v*R)}</td>`:`<td class="c m z"></td>`}).join("")}<td class="tot m" title="${fmt(tt)} viajes × $${fmt(R)} = $${fmt(tt*R)}">${tt?M(tt*R):""}</td></tr>`}
 });
 $("grid").innerHTML=h;$("grid").classList.toggle("money",R!=null);
}
$("grid").addEventListener("click",ev=>{
 const c=ev.target.closest("td.c[data-e]");if(!c)return;
 const e=etById(c.dataset.e);const k=+c.dataset.k,t=+c.dataset.t;
 if(k<0){$("m2").textContent="Ese día es antes del inicio de la etapa: cambia la fecha de inicio en Etapas.";return}
 CUR={e,k,t};
 $("cdT").textContent=e.nombre||"Etapa";
 $("cdP").textContent=`${lbl(c.dataset.d)} · turno ${TL[e.n][t]}. El resto de la etapa se reacomoda para completar ${fmt(schedule(e).q)}.`;
 $("cdV").value=c.textContent.trim();
 $("cdAuto").hidden=!(`${k}|${t}` in (e.ov||{}));
 $("cellDlg").showModal();setTimeout(()=>{$("cdV").focus();$("cdV").select()},50);
});
$("cdOk").addEventListener("click",()=>{
 const v=num($("cdV").value);if(v!=null&&(isNaN(v)||v<0))return;
 CUR.e.ov=CUR.e.ov||{};CUR.e.ov[`${CUR.k}|${CUR.t}`]=v==null?0:Math.round(v);
 save();$("cellDlg").close();renderGrid();sumEt(CUR.e);calcCosts();
});
$("cdV").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("cdOk").click()}});
$("cdAuto").addEventListener("click",()=>{delete CUR.e.ov[`${CUR.k}|${CUR.t}`];save();$("cellDlg").close();renderGrid();sumEt(CUR.e);calcCosts()});
$("cdNo").addEventListener("click",()=>$("cellDlg").close());
$("resetOv").addEventListener("click",()=>{st.et.forEach(e=>e.ov={});save();renderGrid();st.et.forEach(sumEt);calcCosts();$("m2").textContent="Se quitaron los cambios a mano: todo vuelve a calcularse por capacidad."});

/* ---------- step 4: costos ---------- */
function srcOpts(sel){
 const o=[`<option value="">Cantidad fija</option>`];
 st.et.forEach(e=>{const n=esc(e.nombre||"Etapa");
  [["uni","Viajes"],["tur","Turnos"],["dia","Días"]].forEach(([k,t])=>o.push(`<option value="${k}:${e.id}" ${sel===k+":"+e.id?"selected":""}>${t} de ${n}</option>`))});
 return o.join("");
}
function qOf(c){
 if(!c.src)return num(c.q);
 const [k,id]=c.src.split(":");const e=etById(id);if(!e)return null;const s=schedule(e);
 return k==="uni"?s.done:k==="tur"?s.turnos:s.dias;
}
function lineCost(c){const q=qOf(c),t=num(c.tar);if(!ok(q)||!ok(t))return null;const usd=num(st.usd);return q*t*(c.mon==="USD"?(ok(usd)?usd:0):1)}
function renderCosts(){
 $("usd").value=st.usd??"";$("base").value=st.base??"";$("venta").value=st.venta??"";$("tv").value=st.tv??"";$("tvM").value=st.tvM==="USD"?"USD":"CLP";
 $("clList").innerHTML=st.cl.map(c=>`<div class="cl" data-id="${c.id}">
  <div class="cl-h"><input type="text" data-f="con" value="${esc(c.con)}" placeholder="Concepto" aria-label="Concepto" style="font-weight:700"><button class="ib" type="button" data-del="${c.id}" aria-label="Quitar costo">${X}</button></div>
  <div class="cl-g">
   <label class="f">Cantidad de<select data-f="src">${srcOpts(c.src)}</select></label>
   <label class="f">Q<input type="text" inputmode="decimal" data-f="q" value="${esc(c.src?"":c.q)}" ${c.src?"readonly":""}></label>
   <label class="f">Tarifa<input type="text" inputmode="decimal" data-f="tar" value="${esc(c.tar)}" placeholder="0"></label>
   <label class="f">Moneda<select data-f="mon"><option ${c.mon==="CLP"?"selected":""}>CLP</option><option ${c.mon==="USD"?"selected":""}>USD</option></select></label>
  </div><div class="sub"><span data-qx></span><b data-sub></b></div></div>`).join("");
 calcCosts();
}
 // per-trip rate in CLP (null when not set) and the stage whose daily trips it is charged on
function tvRate(){const tv=num(st.tv),u=num(st.usd);if(!(ok(tv)&&tv>0))return null;return tv*(st.tvM==="USD"?(ok(u)?u:0):1)}
function calcCosts(){
 let tot=0;
 st.cl.forEach(c=>{const box=document.querySelector(`.cl[data-id="${c.id}"]`);if(!box)return;
  const q=qOf(c),v=lineCost(c);if(v!=null)tot+=v;
  if(c.src){const i=box.querySelector('[data-f="q"]');i.value=ok(q)?fmt(q):""}
  box.querySelector("[data-qx]").textContent=ok(q)&&ok(num(c.tar))?`${fmt(q,q%1?2:0)} × ${c.mon==="USD"?"US$ ":"$"}${fmt(num(c.tar),num(c.tar)%1?2:0)}${c.mon==="USD"?` × ${fmt(num(st.usd)||0)}`:""}`:"";
  box.querySelector("[data-sub]").textContent=v!=null?"$"+fmt(v):"–"});
 const u=units().v,b=num(st.base),base=ok(b)&&b>0?b:u,ton=num(st.ton),vta=num(st.venta);
 $("baseH").textContent=ok(b)&&b>0?"":`Se usa ${fmt(u)} (viajes del embarque).`;
 // trip rate × every trip of the shipment, added to the other costs
 const tv=num(st.tv),usdR=num(st.usd),usdM=st.tvM==="USD";
 const tvClp=ok(tv)&&tv>0?tv*(usdM?(ok(usdR)?usdR:0):1):null,flete=tvClp!=null?tvClp*base:null;
 $("tvH").textContent=tvClp!=null?`${usdM?"US$ ":"$"}${fmt(tv,tv%1?2:0)}${usdM?` × ${fmt(usdR||0)}`:""} × ${fmt(base)} viajes = $${fmt(flete)}`:"Se multiplica por el total de viajes y se suma a los costos.";
 const cl=tot;tot=cl+(flete||0);
 const per=base?tot/base:null;
 let h=flete!=null?`<div class="main"><small>Costo total de la operación (${fmt(base)} viajes)</small><b>$${fmt(tot)}</b></div>
  <div><small>Tarifa × ${fmt(base)} viajes</small><b>$${fmt(flete)}</b></div>
  <div><small>Otros costos</small><b>$${fmt(cl)}</b></div>
  <div><small>Costo total por viaje</small><b>${per!=null?"$"+fmt(per):"–"}</b></div>`
  :`<div class="main"><small>Costo operativo total</small><b>$${fmt(tot)}</b></div>
  <div><small>Costo por viaje (÷ ${fmt(base)})</small><b>${per!=null?"$"+fmt(per):"–"}</b></div>`;
 h+=`<div><small>Costo por tonelada</small><b>${ok(ton)&&ton>0?"$"+fmt(tot/ton):"–"}</b></div>`;
 if(ok(vta)&&vta>0&&per!=null){const m=vta-per;
  h+=`<div class="${m<0?"neg":""}"><small>Margen por viaje</small><b>$${fmt(m)}</b></div>
   <div class="${m<0?"neg":""}"><small>Margen total</small><b>$${fmt(m*base)}</b></div>
   <div class="${m<0?"neg":""}"><small>Margen %</small><b>${fmt(m/vta*100,1)} %</b></div>`;}
 $("res").innerHTML=h;
 return{tot,cl,flete,tv,base,per,ton,vta};
}
const clById=id=>st.cl.find(x=>x.id===id);
$("clList").addEventListener("input",ev=>{const box=ev.target.closest(".cl");if(!box)return;const c=clById(box.dataset.id),t=ev.target;
 if(t.dataset.f&&t.tagName!=="SELECT"){c[t.dataset.f]=t.value;save();calcCosts()}});
$("clList").addEventListener("change",ev=>{const t=ev.target;if(t.tagName!=="SELECT")return;const c=clById(t.closest(".cl").dataset.id);
 c[t.dataset.f]=t.value;save();if(t.dataset.f==="src")renderCosts();else calcCosts()});
$("clList").addEventListener("click",ev=>{const b=ev.target.closest("[data-del]");if(!b)return;st.cl=st.cl.filter(x=>x.id!==b.dataset.del);save();renderCosts()});
$("addCl").addEventListener("click",()=>{st.cl.push({id:nid(),con:"",q:"",tar:"",mon:"CLP",src:""});save();renderCosts();$("clList").lastElementChild.querySelector("input").focus()});
["usd","base","venta"].forEach(k=>$(k).addEventListener("input",()=>{st[k]=$(k).value;save();k==="usd"?refresh():calcCosts()}));
$("tv").addEventListener("input",()=>{st.tv=$("tv").value;save();refresh()});
$("tvM").addEventListener("change",()=>{st.tvM=$("tvM").value;save();refresh()});
// "Limpiar todo" leaves an empty plan (one blank stage, no costs); "Cargar el ejemplo" brings back the Glencore shipment.
function blank(){
 const today=ISO(new Date());
 return{nombre:"",inicio:today,ton:"",tpu:"",uni:"",
  act:{n:"Activación de equipos",sys:"dn",r:{}},
  et:[{id:nid(),nombre:"",prov:"",n:2,cap:["","",""],cant:"",inicio:today,ov:{}}],
  usd:st&&st.usd?st.usd:"990",base:"",venta:"",tv:"",tvM:"CLP",cl:[]};
}
let rstMode="";
function askReset(mode){
 rstMode=mode;
 $("rdT").textContent=mode==="clear"?"¿Limpiar todo?":"¿Cargar el ejemplo?";
 $("rdP").textContent=mode==="clear"?"Se borran el embarque, las etapas, la activación de equipos y los costos en este equipo. Queda una planificación en blanco para empezar.":"Se reemplaza lo que tienes por el ejemplo del embarque Glencore. Lo que ingresaste en este equipo se pierde.";
 $("rdYes").textContent=mode==="clear"?"Limpiar todo":"Cargar ejemplo";
 $("rstDlg").showModal();
}
document.querySelectorAll("[data-clear]").forEach(b=>b.addEventListener("click",()=>askReset("clear")));
$("reset").addEventListener("click",()=>askReset("sample"));
$("rdNo").addEventListener("click",()=>$("rstDlg").close());
$("rdYes").addEventListener("click",()=>{
 st=rstMode==="clear"?blank():sampleCosts(sample());save();$("rstDlg").close();
 $("m2").textContent="";$("m3").textContent="";fillEmb();renderEt();window.scrollTo({top:0});
});

/* ---------- Excel (.xlsx) ---------- */
const xe=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"");
const colL=n=>{let s="";n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
// styles: 1 title, 2 header, 3 row label, 4 empty, 5 value, 6 IN, 7 OUT, 8 number, 9 bold number, 10 bold text, 11 grid total, 12 money, 13 bold money
function sheetXml(rows,widths,merges=[]){
 const r=rows.map((cells,ri)=>`<row r="${ri+1}">${cells.map((c,ci)=>{if(c==null)return"";const ref=colL(ci)+(ri+1);
  const o=typeof c==="object"?c:{v:c};const s=o.s?` s="${o.s}"`:"";
  if(o.v===""||o.v==null)return o.s?`<c r="${ref}"${s}/>`:"";
  return typeof o.v==="number"?`<c r="${ref}"${s}><v>${o.v}</v></c>`:`<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(o.v)}</t></is></c>`}).join("")}</row>`).join("");
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" topLeftCell="B1" activePane="topRight" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${r}</sheetData>${merges.length?`<mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join("")}</mergeCells>`:""}</worksheet>`;
}
const STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFBDD7EE"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF92D050"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF8CBAD"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFFFFFFF"/></left><right style="thin"><color rgb="FFFFFFFF"/></right><top style="thin"><color rgb="FFFFFFFF"/></top><bottom style="thin"><color rgb="FFFFFFFF"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="14"><xf/>
<xf fontId="1" applyFont="1"><alignment horizontal="center"/></xf>
<xf fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf fontId="1" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf fillId="3" borderId="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="3" fontId="0" fillId="4" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1"/>
<xf fillId="5" borderId="1" applyFill="1" applyBorder="1"/>
<xf fillId="6" borderId="1" applyFill="1" applyBorder="1"><alignment horizontal="right"/></xf>
<xf numFmtId="3" applyNumberFormat="1"/>
<xf numFmtId="3" fontId="1" applyNumberFormat="1" applyFont="1"/>
<xf fontId="1" applyFont="1"/>
<xf numFmtId="3" fontId="1" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="164" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="1" applyNumberFormat="1" applyFont="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
function planRows(){
 const S=st.et.map(schedule),days=range(S),rows=[],merges=[],span=days.length+2,R=tvRate();
 const head=[{v:"Turno/Fecha",s:2},...days.map(d=>({v:lbl(d),s:2})),{v:"Total",s:2}];
 const title=t=>{rows.push([{v:t,s:1}]);merges.push(`A${rows.length}:${colL(span-1)}${rows.length}`)};
 rows.push([{v:st.nombre||"Planificación de embarque",s:10}]);rows.push([]);
 const AK=actKeys(),A=AK.map(k=>actDates(actRow(k)));
 if(A.some(a=>Object.keys(a).length)){title(st.act.n||"Activación de equipos");rows.push(head);
  AK.forEach((k,i)=>rows.push([{v:k,s:3},...days.map(d=>A[i][d]?{v:A[i][d],s:A[i][d]==="IN"?6:7}:{v:"",s:4}),{v:"",s:4}]))}
 st.et.forEach((e,i)=>{const s=S[i],off=diff(days[0],e.inicio);
  title((e.nombre||"Etapa "+(i+1))+(e.prov?` (${e.prov})`:""));rows.push(head);
  TL[e.n].forEach((t,ti)=>{let tt=0;const r=[{v:t,s:3},...days.map((d,di)=>{const k=di-off;const v=k>=0&&k<s.days.length?s.days[k][ti]:0;tt+=v;return v?{v,s:5}:{v:"",s:4}})];
   r.push(tt?{v:tt,s:11}:{v:"",s:4});rows.push(r)});
  if(R!=null){let tt=0;rows.push([{v:"Costo $",s:3},...days.map((d,di)=>{const k=di-off;const v=k>=0&&k<s.days.length?s.days[k].reduce((a,b)=>a+b,0):0;tt+=v;return v?{v:Math.round(v*R),s:12}:{v:"",s:4}}),tt?{v:Math.round(tt*R),s:13}:{v:"",s:4}])}
 });
 return{rows,merges,widths:[14,...days.map(()=>R!=null?12:8),R!=null?14:9]};
}
function costRows(){
 const R=calcCosts();const rows=[[{v:"Costos operativos – "+(st.nombre||""),s:10}],[],
  [{v:"Concepto",s:2},{v:"Cantidad de",s:2},{v:"Q",s:2},{v:"Tarifa",s:2},{v:"Moneda",s:2},{v:"Costo CLP",s:2}]];
 st.cl.forEach(c=>{const q=qOf(c),t=num(c.tar),v=lineCost(c);let src="Fija";
  if(c.src){const [k,id]=c.src.split(":");const e=etById(id);src=`${{uni:"Viajes",tur:"Turnos",dia:"Días"}[k]} de ${e?e.nombre:"?"}`}
  rows.push([c.con,src,ok(q)?{v:q,s:8}:"",ok(t)?{v:t,s:8}:"",c.mon,v!=null?{v:Math.round(v),s:12}:""])});
 if(R.flete!=null)rows.push(["Tarifa por viaje","Viajes del embarque",{v:R.base,s:8},{v:R.tv,s:8},st.tvM==="USD"?"USD":"CLP",{v:Math.round(R.flete),s:12}]);
 rows.push([]);
 if(R.flete!=null)rows.push(["Otros costos","","","","",{v:Math.round(R.cl),s:12}],["Tarifa × viajes","","","","",{v:Math.round(R.flete),s:12}]);
 rows.push([{v:R.flete!=null?"Costo total de la operación":"Total",s:10},"","","","",{v:Math.round(R.tot),s:13}]);
 if(st.cl.some(c=>c.mon==="USD")||(R.flete!=null&&st.tvM==="USD"))rows.push(["Dólar (CLP por USD)","","","","",{v:num(st.usd)||0,s:8}]);
 rows.push(["Base para costo por viaje","","","","",{v:R.base,s:8}]);
 if(R.per!=null)rows.push([{v:"Costo por viaje",s:10},"","","","",{v:Math.round(R.per),s:13}]);
 if(ok(R.ton)&&R.ton>0)rows.push(["Costo por tonelada","","","","",{v:Math.round(R.tot/R.ton),s:12}]);
 if(ok(R.vta)&&R.vta>0&&R.per!=null){const m=R.vta-R.per;
  rows.push(["Venta por viaje","","","","",{v:Math.round(R.vta),s:12}],[{v:"Margen por viaje",s:10},"","","","",{v:Math.round(m),s:13}],["Margen total","","","","",{v:Math.round(m*R.base),s:12}])}
 return{rows,widths:[30,30,10,14,9,16]};
}
// Minimal ZIP (stored, no compression) for the .xlsx package.
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}})();
function zip(files){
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
 const P=planRows(),C=costRows();
 const files=[
  ["[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
  ["_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ["xl/workbook.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Planificación" sheetId="1" r:id="rId1"/><sheet name="Costos operativos" sheetId="2" r:id="rId2"/></sheets></workbook>`],
  ["xl/_rels/workbook.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
  ["xl/styles.xml",STYLES],
  ["xl/worksheets/sheet1.xml",sheetXml(P.rows,P.widths,P.merges)],
  ["xl/worksheets/sheet2.xml",sheetXml(C.rows,C.widths)]
 ];
 return zip(files);
}
function downloadXlsx(msgEl){
 try{const b=xlsx();const name=`Planificacion_${(st.nombre||"embarque").replace(/[^\wáéíóúñÁÉÍÓÚÑ-]+/g,"_").replace(/_+/g,"_").slice(0,60)}.xlsx`;
  const u=URL.createObjectURL(b);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
  $(msgEl).textContent=`Se descargó ${name}.`}
 catch(e){$(msgEl).textContent="No se pudo generar el Excel."}
}
$("xls2").addEventListener("click",()=>downloadXlsx("m2"));
$("xls3").addEventListener("click",()=>downloadXlsx("m3"));

fillEmb();renderEt();
