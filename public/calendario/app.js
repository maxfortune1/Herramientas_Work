"use strict";
/* Calendario semanal: operations per day, operational visits and month-end closing meetings, one week at a time.
   Everything is kept in localStorage under calendario-v1, one entry per week (keyed by its Monday). */
(()=>{
const $=id=>document.getElementById(id);
const KEY="calendario-v1";
const DIAS=["Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
const MES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const MES3=["ENE","FEB","MAR","ABR","MAY","JUN","JUL","AGO","SEP","OCT","NOV","DIC"];
const CODES=["T/SC","SC/A","D/A","SC/T","T","SC","A","D","(*)"];
const GESTORES=["Emmanuel Gonzalez","Jorge Bustos","Mauricio Pacheco","Manuel Vidal","Manuel Salazar","Vanesa Pareja"];
const MARKS={dest:"Destacado",fest:"Festivo",medio:"Medio día"};
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---------- dates (local, as YYYY-MM-DD) ---------- */
const pad=n=>String(n).padStart(2,"0");
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parse=s=>{const[a,b,c]=s.split("-").map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const mondayOf=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return iso(x)};
const todayIso=()=>iso(new Date());
function isoWeek(mon){const d=parse(addD(mon,3)),j=new Date(d.getFullYear(),0,4);return 1+Math.round(((d-j)/864e5-3+((j.getDay()+6)%7))/7)}
const dnum=s=>parse(s).getDate();
function rangeShort(mon){const a=parse(mon),b=parse(addD(mon,6));return `${pad(a.getDate())} ${MES3[a.getMonth()]} al ${pad(b.getDate())} ${MES3[b.getMonth()]}`}
function rangeLong(mon){const a=parse(mon),b=parse(addD(mon,6));
 return a.getMonth()===b.getMonth()?`${a.getDate()} al ${b.getDate()} de ${MES[b.getMonth()]} de ${b.getFullYear()}`
  :`${a.getDate()} de ${MES[a.getMonth()]}${a.getFullYear()!==b.getFullYear()?" de "+a.getFullYear():""} al ${b.getDate()} de ${MES[b.getMonth()]} de ${b.getFullYear()}`}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// the closing calendar belongs to the month of the week's Thursday (the same rule as the week number)
const monthOf=mon=>{const t=parse(addD(mon,3));return `${cap(MES[t.getMonth()])} ${t.getFullYear()}`};

/* ---------- state ---------- */
const blankWeek=()=>({ops:[[],[],[],[],[],[],[]],vis:[],cie:[[],[],[],[],[],[],[]],mark:["","","","","","",""]});
function load(){let s=null;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s||typeof s!=="object")s={};
 if(!s.weeks||typeof s.weeks!=="object")s.weeks={};
 if(!s.inc)s.inc={ops:true,vis:true,cie:true};
 if(typeof s.titulo!=="string")s.titulo="Antofagasta";
 if(!["ops","vis","cie"].includes(s.tab))s.tab="ops";
 s.cur=mondayOf(new Date()); // always open on this week
 return s}
let st=load();
const nOps=w=>w?w.ops.reduce((a,d)=>a+d.length,0):0;
const nCie=w=>w?w.cie.reduce((a,d)=>a+d.length,0):0;
const hasData=w=>!!w&&(nOps(w)+w.vis.length+nCie(w)>0||w.mark.some(Boolean));
const wk=(m=st.cur)=>st.weeks[m]||null;
const wkW=(m=st.cur)=>st.weeks[m]||(st.weeks[m]=blankWeek());
function save(){
 for(const k of Object.keys(st.weeks))if(!hasData(st.weeks[k]))delete st.weeks[k];
 try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){$("wkMsg").textContent="No se pudo guardar en este teléfono (memoria llena)."}
}

/* ---------- suggestions from what was already typed ---------- */
function fillLists(){
 const cli=new Set(),op=new Set(),ges=new Set(GESTORES),cie=new Set();
 for(const w of Object.values(st.weeks)){w.ops.forEach(d=>d.forEach(r=>r.c&&cli.add(r.c)));w.vis.forEach(v=>{v.o&&op.add(v.o);v.g&&ges.add(v.g);v.s&&ges.add(v.s)});w.cie.forEach(d=>d.forEach(r=>r.n&&cie.add(r.n)))}
 const put=(id,set)=>{$(id).innerHTML=[...set].sort((a,b)=>a.localeCompare(b,"es")).map(v=>`<option value="${esc(v)}">`).join("")};
 put("dlCli",cli);put("dlOp",op);put("dlGes",ges);put("dlCie",cie);
}

/* ---------- render ---------- */
function dayHead(i,mon,w){
 const date=addD(mon,i),m=w?w.mark[i]:"",t=date===todayIso();
 const k=t?`<span class="k today">Hoy</span>`:m?`<span class="k ${m}">${MARKS[m]}</span>`:"";
 return `<button class="dh" type="button" data-day="${i}" aria-label="${DIAS[i]} ${dnum(date)}: marcar el día"><b>${DIAS[i].toUpperCase()} ${pad(dnum(date))}</b>${k}${t&&m?`<span class="k ${m}">${MARKS[m]}</span>`:""}</button>`;
}
function dayClass(i,mon,w){const date=addD(mon,i);return "day"+(date===todayIso()?" today":"")+(w&&w.mark[i]?" m-"+w.mark[i]:"")}
function renderOps(){
 const w=wk(),mon=st.cur;let h="";
 for(let i=0;i<7;i++){
  const rows=w?w.ops[i]:[];
  h+=`<div class="${dayClass(i,mon,w)}">${dayHead(i,mon,w)}`;
  h+=rows.length?`<ul class="items">${rows.map((r,j)=>`<li><button class="it${r.e?" e-"+r.e:""}" type="button" data-op="${i}.${j}"><i class="dot"></i><span class="cn">${esc(r.c)}</span><span class="cs">${esc(r.s)}</span></button></li>`).join("")}</ul>`:`<p class="empty">Sin operaciones.</p>`;
  h+=`<button class="add" type="button" data-addop="${i}">+ Agregar</button></div>`;
 }
 $("opsDays").innerHTML=h;
}
const visSorted=w=>w?w.vis.map((v,i)=>({v,i})).sort((a,b)=>a.v.d-b.v.d||String(a.v.j).localeCompare(b.v.j)):[];
function renderVis(){
 const w=wk(),rows=visSorted(w);
 $("visCap").textContent=`Visitas operativas – Semana ${isoWeek(st.cur)} | ${rangeLong(st.cur).replace(/ de \d{4}$/,"")}`;
 $("visBody").innerHTML=rows.length?rows.map(({v,i})=>`<tr data-vis="${i}" tabindex="0"><td>${DIAS[v.d]}</td><td>${esc(v.j)}</td><td>${esc(v.o)}</td><td>${esc(v.g)}</td><td>${esc(v.s)}</td></tr>`).join("")
  :`<tr><td class="e" colspan="5">Todavía no hay visitas esta semana.</td></tr>`;
}
const byHour=rows=>rows.map((r,j)=>({r,j})).sort((a,b)=>(a.r.h||"99").localeCompare(b.r.h||"99"));
function cieIcons(r){return (r.pl?`<i class="ic pl" title="Pendiente en planilla ingreso/costo">✎</i>`:"")+(r.sl?`<i class="ic" title="Pendiente SLIM">U</i>`:"")+(r.ok?`<i class="ic ok" title="Check">✓</i>`:"")}
function renderCie(){
 const w=wk(),mon=st.cur;let h="";
 $("cieT").textContent=`Calendario de cierre ${monthOf(mon)}`;
 for(let i=0;i<7;i++){
  const rows=w?byHour(w.cie[i]):[];let last=null,li="";
  for(const {r,j} of rows){
   if((r.h||"")!==last){last=r.h||"";if(last)li+=`<li class="hr">${esc(last)}</li>`}
   li+=`<li><button class="it ${r.t==="pre"?"pre":""}${r.x?" x":""}" type="button" data-ci="${i}.${j}"><i class="dot"></i><span class="cn">${esc(r.n)}</span><span class="ics">${cieIcons(r)}</span></button></li>`;
  }
  h+=`<div class="${dayClass(i,mon,w)}">${dayHead(i,mon,w)}${rows.length?`<ul class="items">${li}</ul>`:`<p class="empty">Sin reuniones.</p>`}<button class="add" type="button" data-addci="${i}">+ Agregar</button></div>`;
 }
 $("cieDays").innerHTML=h;
}
function renderWeek(){
 const w=wk(),mon=st.cur,now=mon===mondayOf(new Date());
 $("wkNum").innerHTML=`<small>N° semana</small><b>${isoWeek(mon)}</b>`;
 $("wkNum").classList.toggle("now",now);
 $("wkRng").textContent=rangeLong(mon);
 $("wkTag").hidden=!now;$("today").hidden=now;
 $("nOps").textContent=nOps(w);$("nVis").textContent=w?w.vis.length:0;$("nCie").textContent=nCie(w);
 $("copyPrev").textContent=`Traer la semana ${isoWeek(addD(mon,-7))}`;
}
function showTab(){
 $("pOps").hidden=st.tab!=="ops";$("pVis").hidden=st.tab!=="vis";$("pCie").hidden=st.tab!=="cie";
 document.querySelector(`input[name=tab][value=${st.tab}]`).checked=true;
}
function render(){renderWeek();renderOps();renderVis();renderCie();showTab();fillLists()}

/* ---------- dialogs ---------- */
const open=d=>{try{d.showModal()}catch(e){d.setAttribute("open","")}};
const close=d=>{try{d.close()}catch(e){d.removeAttribute("open")}};
const radio=(name,v)=>{const el=document.querySelector(`input[name=${name}][value="${v}"]`);if(el)el.checked=true};
const radioV=name=>{const el=document.querySelector(`input[name=${name}]:checked`);return el?el.value:""};
const dayLabel=i=>`${DIAS[i]} ${dnum(addD(st.cur,i))} · Semana ${isoWeek(st.cur)}`;
function confirmBox(title,text,yes,fn){$("cfT").textContent=title;$("cfP").textContent=text;$("cfYes").textContent=yes;cf=fn;open($("dCf"))}
let cf=null;
$("cfNo").addEventListener("click",()=>close($("dCf")));
$("cfYes").addEventListener("click",()=>{close($("dCf"));if(cf)cf();cf=null});

// operations
let opEd=null; // {d, j|null}
$("oChips").innerHTML=CODES.map(c=>`<button type="button" data-code="${esc(c)}">${esc(c)}</button>`).join("");
$("oChips").addEventListener("click",e=>{const b=e.target.closest("[data-code]");if(!b)return;e.preventDefault();$("oS").value=b.dataset.code;$("oS").focus()});
function editOp(d,j){
 opEd={d,j};const r=j==null?{c:"",s:"",e:""}:wk().ops[d][j];
 $("dOpsT").textContent=j==null?"Agregar operación":"Cambiar operación";$("dOpsP").textContent=dayLabel(d);
 $("oC").value=r.c;$("oS").value=r.s;radio("oE",r.e||"");$("oErr").textContent="";
 $("oDel").hidden=j==null;$("oRepL").hidden=j!=null||d===6;$("oRep").checked=false;
 open($("dOps"));if(j==null)setTimeout(()=>$("oC").focus(),60);
}
$("oNo").addEventListener("click",()=>close($("dOps")));
$("oOk").addEventListener("click",()=>{
 const c=$("oC").value.trim(),s=$("oS").value.trim().toUpperCase(),e=radioV("oE");
 if(!c){$("oErr").textContent="Falta el cliente u operación.";$("oC").focus();return}
 const w=wkW(),r={c,s,e},{d,j}=opEd;
 if(j==null){w.ops[d].push(r);
  if($("oRep").checked)for(let i=d+1;i<7;i++){if(!w.ops[i].some(x=>x.c.toLowerCase()===c.toLowerCase()))w.ops[i].push({...r})}}
 else w.ops[d][j]=r;
 save();close($("dOps"));render();
});
$("oDel").addEventListener("click",()=>{const{d,j}=opEd;wkW().ops[d].splice(j,1);save();close($("dOps"));render()});

// visits
let visEd=null;
$("vD").innerHTML=DIAS.map((d,i)=>`<option value="${i}">${d}</option>`).join("");
function editVis(i,day){
 visEd=i;const v=i==null?{d:day||0,j:"AM/PM",o:"",g:"",s:""}:wk().vis[i];
 $("dVisT").textContent=i==null?"Agregar visita":"Cambiar visita";$("dVisP").textContent=`Semana ${isoWeek(st.cur)} · ${rangeLong(st.cur)}`;
 $("vD").value=String(v.d);$("vJ").value=v.j||"AM/PM";$("vO").value=v.o;$("vG").value=v.g;$("vS").value=v.s||"";$("vErr").textContent="";
 $("vDel").hidden=i==null;open($("dVis"));
}
$("vNo").addEventListener("click",()=>close($("dVis")));
$("vOk").addEventListener("click",()=>{
 const v={d:+$("vD").value,j:$("vJ").value,o:$("vO").value.trim(),g:$("vG").value.trim(),s:$("vS").value.trim()};
 const miss=[!v.o&&"la operación",!v.g&&"el gestor"].filter(Boolean);
 if(miss.length){$("vErr").textContent="Falta "+miss.join(" y ")+".";return}
 const w=wkW();if(visEd==null)w.vis.push(v);else w.vis[visEd]=v;
 save();close($("dVis"));render();
});
$("vDel").addEventListener("click",()=>{wkW().vis.splice(visEd,1);save();close($("dVis"));render()});
$("visAdd").addEventListener("click",()=>editVis(null,0));
$("visBody").addEventListener("click",e=>{const tr=e.target.closest("[data-vis]");if(tr)editVis(+tr.dataset.vis)});
$("visBody").addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const tr=e.target.closest("[data-vis]");if(tr){e.preventDefault();editVis(+tr.dataset.vis)}});

// closing meetings
let ciEd=null;
function editCie(d,j){
 ciEd={d,j};const r=j==null?{h:"",n:"",t:"pre",pl:false,sl:false,ok:false,x:false}:wk().cie[d][j];
 $("dCieT").textContent=j==null?"Agregar reunión de cierre":"Cambiar reunión de cierre";$("dCieP").textContent=dayLabel(d);
 $("cH").value=r.h||"";radio("cT",r.t||"pre");$("cN").value=r.n;$("cPl").checked=!!r.pl;$("cSl").checked=!!r.sl;$("cOk").checked=!!r.ok;$("cX").checked=!!r.x;$("cErr").textContent="";
 $("cDel").hidden=j==null;open($("dCie"));
}
$("cNo").addEventListener("click",()=>close($("dCie")));
$("cOkB").addEventListener("click",()=>{
 const r={h:$("cH").value,n:$("cN").value.trim(),t:radioV("cT")||"pre",pl:$("cPl").checked,sl:$("cSl").checked,ok:$("cOk").checked,x:$("cX").checked};
 if(!r.n){$("cErr").textContent="Falta la operación.";$("cN").focus();return}
 const w=wkW(),{d,j}=ciEd;if(j==null)w.cie[d].push(r);else w.cie[d][j]=r;
 save();close($("dCie"));render();
});
$("cDel").addEventListener("click",()=>{const{d,j}=ciEd;wkW().cie[d].splice(j,1);save();close($("dCie"));render()});

// day marks
let dayEd=0;
function editDay(i){dayEd=i;$("dDayT").textContent=`${DIAS[i]} ${dnum(addD(st.cur,i))}`;radio("dM",(wk()||blankWeek()).mark[i]||"");open($("dDay"))}
$("dmNo").addEventListener("click",()=>close($("dDay")));
$("dmOk").addEventListener("click",()=>{wkW().mark[dayEd]=radioV("dM");save();close($("dDay"));render()});

$("opsDays").addEventListener("click",e=>{
 const t=e.target.closest("[data-op],[data-addop],[data-day]");if(!t)return;
 if(t.dataset.op){const[d,j]=t.dataset.op.split(".").map(Number);editOp(d,j)}
 else if(t.dataset.addop)editOp(+t.dataset.addop,null);else editDay(+t.dataset.day);
});
$("cieDays").addEventListener("click",e=>{
 const t=e.target.closest("[data-ci],[data-addci],[data-day]");if(!t)return;
 if(t.dataset.ci){const[d,j]=t.dataset.ci.split(".").map(Number);editCie(d,j)}
 else if(t.dataset.addci)editCie(+t.dataset.addci,null);else editDay(+t.dataset.day);
});

/* ---------- week bar ---------- */
const go=n=>{st.cur=addD(st.cur,7*n);$("wkMsg").textContent="";$("msg").textContent="";render()};
$("prev").addEventListener("click",()=>go(-1));
$("next").addEventListener("click",()=>go(1));
$("today").addEventListener("click",()=>{st.cur=mondayOf(new Date());$("wkMsg").textContent="";render()});
document.querySelectorAll("input[name=tab]").forEach(r=>r.addEventListener("change",()=>{st.tab=r.value;save();showTab()}));
// operations and visits usually carry on from one week to the next; closing meetings and day marks do not
$("copyPrev").addEventListener("click",()=>{
 const pm=addD(st.cur,-7),p=wk(pm),n=isoWeek(pm);
 if(!p||nOps(p)+p.vis.length===0){$("wkMsg").textContent=`La semana ${n} no tiene operaciones ni visitas para traer.`;return}
 const doIt=()=>{const w=wkW();w.ops=p.ops.map(d=>d.map(r=>({...r,e:r.e==="ini"?"":r.e})));w.vis=p.vis.map(v=>({...v}));save();render();
  $("wkMsg").textContent=`Listo: se copiaron ${nOps(p)} operaciones y ${p.vis.length} visitas de la semana ${n}. Cambia lo que no siga igual.`};
 const w=wk();
 if(w&&nOps(w)+w.vis.length>0)confirmBox(`¿Reemplazar con la semana ${n}?`,`Las operaciones y visitas de la semana ${isoWeek(st.cur)} se cambian por las de la semana ${n}. El cierre y las marcas de los días no se tocan.`,"Reemplazar",doIt);
 else doIt();
});
$("clearWk").addEventListener("click",()=>{
 if(!hasData(wk())){$("wkMsg").textContent="Esta semana ya está vacía.";return}
 confirmBox(`¿Vaciar la semana ${isoWeek(st.cur)}?`,"Se borran sus operaciones, visitas, reuniones de cierre y marcas de los días. No se puede deshacer.","Vaciar",()=>{delete st.weeks[st.cur];save();render();$("wkMsg").textContent="Semana vaciada."});
});

/* ---------- send options ---------- */
$("titulo").value=st.titulo;
$("titulo").addEventListener("input",()=>{st.titulo=$("titulo").value;save()});
for(const k of ["ops","vis","cie"]){const el=$("inc"+cap(k));el.checked=st.inc[k]!==false;el.addEventListener("change",()=>{st.inc[k]=el.checked;save()})}

/* ---------- PDF (A4 landscape) ---------- */
const C={navy:[11,63,102],blue:[0,138,216],ink:[31,42,51],mut:[110,122,132],line:[176,186,196],cur:[220,239,251],old:[244,246,248],
 green:[0,150,70],ini:[0,150,70],reu:[0,140,170],sb:[230,135,0],ter:[215,40,40],red:[215,40,40],okg:[0,179,122],head:[20,151,212],cap:[23,96,127],alt:[214,238,250]};
const tc=(doc,c)=>doc.setTextColor(c[0],c[1],c[2]);
const fc=(doc,c)=>doc.setFillColor(c[0],c[1],c[2]);
const dc=(doc,c)=>doc.setDrawColor(c[0],c[1],c[2]);
const weeksFor=kind=>{const has=kind==="ops"?w=>nOps(w)>0:w=>nCie(w)>0;
 return [addD(st.cur,-7),st.cur,addD(st.cur,7)].filter(m=>m===st.cur||has(wk(m)))};
const sucursal=()=>(st.titulo||"").trim();

function header(doc,title,legend){
 const PW=297;fc(doc,C.navy);doc.roundedRect(8,6,PW-16,22,4,4,"F");
 doc.setFont("helvetica","bold");doc.setFontSize(9);tc(doc,[255,255,255]);doc.text("ULOG",14,19.2);
 fc(doc,[255,255,255]);doc.roundedRect(32,9,PW-46,16,3,3,"F");
 doc.setFontSize(13.5);tc(doc,C.navy);doc.text(title,40,18.6);
 legend(doc,PW-16-90,11);
}
function legendOps(doc,x,y){
 doc.setFontSize(6.6);
 const crit=[["Inicio",C.ini],["Fecha reunión planificación",C.reu],["Stand by",C.sb],["Término",C.ter]];
 crit.forEach(([t,c],i)=>{fc(doc,c);doc.circle(x+1,y+1.6+i*3.1-0.6,0.7,"F");doc.setFont("helvetica","bold");tc(doc,c);doc.text(t,x+2.8,y+1.6+i*3.1)});
 const nom=["Transporte = T","Servicio a la carga = SC","Almacenaje = A","Proyección = (*)","Despacho = D"];
 doc.setFont("helvetica","bold");tc(doc,C.ink);
 nom.forEach((t,i)=>doc.text(t,x+44,y+1.1+i*2.7));
}
function iconPl(doc,x,y,s){dc(doc,C.mut);doc.setLineWidth(.25);doc.rect(x,y,s,s);doc.line(x+s*.25,y+s*.8,x+s*.85,y+s*.15)}
function iconU(doc,x,y,s){dc(doc,C.blue);doc.setLineWidth(.3);doc.rect(x,y,s,s);doc.setFont("helvetica","bold");doc.setFontSize(s*2.2);tc(doc,C.blue);doc.text("U",x+s/2,y+s*.8,{align:"center"})}
function iconOk(doc,x,y,s){fc(doc,C.okg);doc.circle(x+s/2,y+s/2,s/2,"F");doc.setDrawColor(255,255,255);doc.setLineWidth(.35);doc.line(x+s*.25,y+s*.52,x+s*.43,y+s*.72);doc.line(x+s*.43,y+s*.72,x+s*.77,y+s*.3)}
function legendCie(doc,x,y){
 doc.setFontSize(6.6);doc.setFont("helvetica","bold");
 tc(doc,C.sb);doc.text("PRE CIERRE",x,y+2);tc(doc,C.ink);doc.text("CIERRE",x,y+5.2);tc(doc,C.red);doc.text("FESTIVOS",x,y+8.4);
 const s=2.4,lx=x+30;
 iconPl(doc,lx,y,s);iconU(doc,lx,y+3.6,s);iconOk(doc,lx,y+7.2,s);
 doc.setFont("helvetica","bold");doc.setFontSize(6.4);tc(doc,C.ink);
 doc.text("PENDIENTE EN PLANILLA INGRESO/COSTO",lx+3.6,y+1.9);doc.text("PENDIENTE SLIM",lx+3.6,y+5.5);doc.text("CHECK",lx+3.6,y+9.1);
}

/* Lays out one week row; `lines(i,fs,w)` returns the drawable lines of day i at font size fs for column width w. */
function weekRow(doc,mon,y,h,lines){
 const x0=8,PW=297,lw=30,cw=(PW-16-lw)/7,isCur=mon===st.cur,w=wk(mon);
 fc(doc,isCur?C.cur:C.old);dc(doc,isCur?C.blue:C.line);doc.setLineWidth(isCur?.5:.3);doc.roundedRect(x0,y,PW-16,h,3.5,3.5,"FD");
 // week label
 const cx=x0+lw/2,mid=y+h/2;
 doc.setFont("helvetica","bold");doc.setFontSize(8);tc(doc,isCur?C.green:C.mut);doc.text("N° SEMANA",cx,mid-9,{align:"center"});
 doc.setFontSize(h>40?30:22);tc(doc,isCur?C.green:C.ink);doc.text(String(isoWeek(mon)),cx,mid+(h>40?4:2.5),{align:"center"});
 doc.setFontSize(7);tc(doc,isCur?C.green:C.ink);doc.text(rangeShort(mon),cx,mid+(h>40?11:8),{align:"center"});
 // columns
 dc(doc,[150,160,170]);doc.setLineWidth(.3);doc.setLineDashPattern([1.2,1],0);
 for(let i=0;i<=6;i++){const x=x0+lw+i*cw;doc.line(x,y+2,x,y+h-2)}
 doc.setLineDashPattern([],0);
 // the font shrinks until the fullest day fits in the row
 let fs=8.5;const avail=h-11;
 // and, while the font is still large, until no name has to break onto a second line
 const base=[0,1,2,3,4,5,6].map(i=>lines(i,4.2,cw-4,w).length);
 for(;fs>4.2;fs-=.25){const lh=fs*.3528*1.3;let ok=true;for(let i=0;i<7;i++){const ls=lines(i,fs,cw-4,w);if(ls.reduce((a,l)=>a+(l.gap||1),0)*lh>avail||(fs>6.5&&ls.length>base[i])){ok=false;break}}if(ok)break}
 const lh=fs*.3528*1.3;
 for(let i=0;i<7;i++){
  const date=addD(mon,i),x=x0+lw+i*cw,m=w?w.mark[i]:"",today=date===todayIso();
  doc.setFont("helvetica","bold");doc.setFontSize(8.6);tc(doc,m==="dest"||m==="fest"?C.red:today?C.green:C.mut);
  doc.text(`${DIAS[i].toUpperCase()} ${pad(dnum(date))}`,x+cw/2,y+5.6,{align:"center"});
  if(m==="fest"||m==="medio"){doc.setFontSize(6);tc(doc,C.red);doc.text(m==="fest"?"FESTIVO":"MEDIO DÍA",x+cw/2,y+8.4,{align:"center"})}
  let ly=y+(m==="fest"||m==="medio"?11.6:10.2);
  for(const l of lines(i,fs,cw-4,w)){ly+=lh*(l.gap||1)-lh;l.draw(doc,x+2,ly,cw-4,fs);ly+=lh}
 }
}
function opsLines(i,fs,cw,w){
 const out=[];if(!w)return out;
 const doc=pdfDoc;doc.setFontSize(fs);
 for(const r of w.ops[i]){
  doc.setFont("helvetica","bold");const sw=r.s?doc.getTextWidth(r.s)+1.2:0;
  doc.setFont("helvetica","bold");const parts=doc.splitTextToSize(r.c,cw-2.2-sw);
  const col=r.e?C[r.e]:C.ink;
  parts.forEach((p,k)=>out.push({draw:(d,x,y,wd,f)=>{d.setFontSize(f);d.setFont("helvetica","bold");tc(d,col);
   if(k===0){fc(d,col);d.circle(x+.5,y-f*.3528*.33,.45,"F");if(r.s)d.text(r.s,x+wd,y,{align:"right"})}
   d.text(p,x+1.8,y)}}));
 }
 return out;
}
function cieLines(i,fs,cw,w){
 const out=[];if(!w)return out;
 const doc=pdfDoc;doc.setFontSize(fs);let last=null;
 for(const {r} of byHour(w.cie[i])){
  if((r.h||"")!==last){last=r.h||"";if(last){const h=last;out.push({gap:out.length?1.35:1,draw:(d,x,y,wd,f)=>{d.setFontSize(f);d.setFont("helvetica","bold");tc(d,C.ink);d.text(h,x,y)}})}}
  const icons=[r.pl&&iconPl,r.sl&&iconU,r.ok&&iconOk].filter(Boolean),s=fs*.42,iw=icons.length*(s+.8);
  doc.setFont("helvetica","bold");const parts=doc.splitTextToSize(r.n.toUpperCase(),cw-2.2-iw);
  const col=r.x?C.mut:r.t==="pre"?C.sb:C.ink;
  parts.forEach((p,k)=>out.push({draw:(d,x,y,wd,f)=>{d.setFontSize(f);d.setFont("helvetica","bold");tc(d,col);
   if(k===0){fc(d,col);d.circle(x+.5,y-f*.3528*.33,.45,"F")}
   d.text(p,x+1.8,y);const tw=d.getTextWidth(p);
   if(r.x){dc(d,col);d.setLineWidth(.25);d.line(x+1.8,y-f*.3528*.32,x+1.8+tw,y-f*.3528*.32)}
   if(k===parts.length-1){let ix=x+1.8+tw+.8;for(const ic of icons){ic(d,ix,y-s*.85,s);ix+=s+.8}}}}));
 }
 return out;
}
function calendarPage(doc,kind){
 const weeks=weeksFor(kind),top=32,bottom=200,gap=3,h=Math.min(62,(bottom-top-gap*(weeks.length-1))/weeks.length);
 const suc=sucursal().toUpperCase();
 if(kind==="ops")header(doc,`CALENDARIO OPERACIONES${suc?" "+suc:""}`,legendOps);
 else header(doc,`CALENDARIO DE CIERRE ${monthOf(st.cur).toUpperCase()}${suc?" – "+suc:""}`,legendCie);
 weeks.forEach((m,k)=>weekRow(doc,m,top+k*(h+gap),h,kind==="ops"?opsLines:cieLines));
}
function visPage(doc){
 const w=wk(),rows=visSorted(w).map(({v})=>[DIAS[v.d],v.j,v.o,v.g,v.s||""]),suc=sucursal();
 header(doc,`DISTRIBUCIÓN SEMANA ${isoWeek(st.cur)}${suc?" | "+suc.toUpperCase():""}`,()=>{});
 fc(doc,C.cap);doc.rect(20,36,257,10,"F");doc.setFont("helvetica","bold");doc.setFontSize(12);tc(doc,[255,255,255]);
 doc.text(`Visitas Operativas - Semana ${isoWeek(st.cur)} | ${rangeLong(st.cur).replace(/ de \d{4}$/,"")}`,148.5,42.8,{align:"center"});
 doc.autoTable({startY:46,margin:{left:20,right:20},head:[["Día","Jornada","Operaciones","Gestor","Visita Supervisor"]],body:rows,theme:"plain",
  styles:{font:"helvetica",fontSize:10,halign:"center",valign:"middle",cellPadding:2.6,textColor:C.ink},
  headStyles:{fillColor:C.head,textColor:[255,255,255],fontStyle:"bold"},
  alternateRowStyles:{fillColor:C.alt},bodyStyles:{fillColor:[255,255,255]},
  columnStyles:{0:{cellWidth:38},1:{cellWidth:36},2:{cellWidth:62},3:{cellWidth:62},4:{cellWidth:59}}});
}
let pdfDoc=null;
function fileName(){return `Calendario_Semana${isoWeek(st.cur)}_${parse(addD(st.cur,3)).getFullYear()}.pdf`}
function buildPdf(){
 const {jsPDF}=window.jspdf;const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});pdfDoc=doc;
 const w=wk(),pages=[];
 if(st.inc.ops!==false&&weeksFor("ops").some(m=>nOps(wk(m))>0))pages.push(()=>calendarPage(doc,"ops"));
 if(st.inc.vis!==false&&w&&w.vis.length)pages.push(()=>visPage(doc));
 if(st.inc.cie!==false&&weeksFor("cie").some(m=>nCie(wk(m))>0))pages.push(()=>calendarPage(doc,"cie"));
 if(!pages.length)return null;
 pages.forEach((p,i)=>{if(i)doc.addPage();p()});
 const n=doc.getNumberOfPages(),now=new Date(),stamp=`${pad(now.getDate())}-${pad(now.getMonth()+1)}-${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
 for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont("helvetica","normal");doc.setFontSize(7.5);tc(doc,C.mut);
  doc.text(`Semana ${isoWeek(st.cur)} · ${rangeLong(st.cur)} · Generado ${stamp}`,8,206);doc.text(`Página ${i} de ${n}`,289,206,{align:"right"})}
 return doc;
}
const msg=t=>{$("msg").textContent=t};
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 let doc;try{doc=buildPdf()}catch(e){msg("No se pudo generar el PDF.");return null}
 if(!doc){msg("No hay nada para el PDF: agrega operaciones, visitas o reuniones de cierre, o marca otra sección en «Incluir en el PDF».");return null}
 return{blob:doc.output("blob"),name:fileName()};
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}

/* ---------- text summary (copied for WhatsApp, body of the email) ---------- */
const EST_TXT={ini:"inicio",reu:"reunión planificación",sb:"stand by",ter:"término"};
function summary(){
 const w=wk(),mon=st.cur,out=[`Calendario semana ${isoWeek(mon)} – ${rangeLong(mon)}${sucursal()?" – "+sucursal():""}`];
 if(st.inc.ops!==false&&nOps(w)){out.push("","OPERACIONES");
  for(let i=0;i<7;i++)if(w.ops[i].length)out.push(`${DIAS[i]} ${dnum(addD(mon,i))}${w.mark[i]?" ("+MARKS[w.mark[i]].toLowerCase()+")":""}: `+w.ops[i].map(r=>`${r.c}${r.s?" "+r.s:""}${r.e?" ["+EST_TXT[r.e]+"]":""}`).join(", "))}
 if(st.inc.vis!==false&&w&&w.vis.length){out.push("","VISITAS OPERATIVAS");
  for(const {v} of visSorted(w))out.push(`${DIAS[v.d]} ${v.j}: ${v.o} – ${v.g}${v.s?" (supervisor: "+v.s+")":""}`)}
 if(st.inc.cie!==false&&nCie(w)){out.push("",`CIERRE ${monthOf(mon).toUpperCase()}`);
  for(let i=0;i<7;i++)if(w.cie[i].length)out.push(`${DIAS[i]} ${dnum(addD(mon,i))}: `+byHour(w.cie[i]).map(({r})=>{const p=[r.pl&&"planilla",r.sl&&"SLIM"].filter(Boolean);
   return `${r.h?r.h+" ":""}${r.n}${r.t==="pre"?" (pre cierre)":""}${r.x?" [anulada]":r.ok?" ✓":p.length?" [pendiente "+p.join(" y ")+"]":""}`}).join(", "))}
 return out.join("\n");
}

/* ---------- share: same behaviour as the other tools ---------- */
function copyText(t){try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).catch(()=>{});return true}}catch(e){}return false}
let busy=false; // a second tap while the share menu is opening makes it fail ("share already in progress")
async function sendVia(app){
 if(busy)return;
 const r=makePdf();if(!r)return;
 busy=true;try{await shareOrSend(app,r)}finally{busy=false}
}
async function shareOrSend(app,r){
 const file=new File([r.blob],r.name,{type:"application/pdf"}),wa=app!=="mail",text=summary(),subject=`Calendario semana ${isoWeek(st.cur)} – ${rangeLong(st.cur)}`;
 // WhatsApp drops the PDF when text goes with it, so it gets the file alone and the summary is copied to paste
 const data=wa?{files:[file]}:{files:[file],title:subject,text};
 if(navigator.canShare&&navigator.canShare({files:[file]})){
  const copied=wa&&copyText(text);
  try{await navigator.share(data);msg(copied?"Listo. El resumen quedó copiado: pégalo en el chat de WhatsApp junto al PDF.":"Listo. Si no lo enviaste, vuelve a tocar el botón.");return}
  catch(e){if(e&&e.name==="AbortError"){msg("");return}
   if(e&&e.name==="NotAllowedError"){msg("El teléfono no dejó abrir el menú para compartir. Toca el botón otra vez.");return}}
 }
 download(r.blob,r.name);
 if(app==="mail"){msg(`Se descargó ${r.name}. Adjúntalo en el correo que se abrió.`);location.href=`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text+`\n\n(Adjuntar el archivo ${r.name})`)}`}
 else{msg(`Se descargó ${r.name}. Adjúntalo en el chat de WhatsApp que se abrió (clip › Documento).`);const u=`https://wa.me/?text=${encodeURIComponent(text)}`;if(!window.open(u,"_blank"))location.href=u}
}
$("wa").addEventListener("click",()=>sendVia("wa"));
$("mail").addEventListener("click",()=>sendVia("mail"));
$("pdf").addEventListener("click",()=>{const r=makePdf();if(r){download(r.blob,r.name);msg("PDF descargado: "+r.name)}});

render();
// the day changes at midnight: keep "Hoy" and the current week right if the page stays open
let lastDay=todayIso();
setInterval(()=>{if(todayIso()!==lastDay){lastDay=todayIso();render()}},60000);
})();
