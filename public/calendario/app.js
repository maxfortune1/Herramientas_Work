"use strict";
/* Calendario: the whole month at once, as rows of weeks (like the printed ULOG calendars): operations per day,
   operational visits and month-end closing meetings. Stored in localStorage under calendario-v1, one entry per week
   (keyed by its Monday), so a week that spans two months is the same data in both months. */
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
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function rangeShort(mon){const a=parse(mon),b=parse(addD(mon,6));return `${pad(a.getDate())} ${MES3[a.getMonth()]} al ${pad(b.getDate())} ${MES3[b.getMonth()]}`}
function rangeLong(mon){const a=parse(mon),b=parse(addD(mon,6));
 return a.getMonth()===b.getMonth()?`${a.getDate()} al ${b.getDate()} de ${MES[b.getMonth()]}`:`${a.getDate()} de ${MES[a.getMonth()]} al ${b.getDate()} de ${MES[b.getMonth()]}`}
const thisMonth=()=>todayIso().slice(0,7);
const monthName=m=>{const[y,mm]=m.split("-").map(Number);return `${cap(MES[mm-1])} ${y}`};
const addM=(m,n)=>{const[y,mm]=m.split("-").map(Number);const d=new Date(y,mm-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`};
// every week that has at least one day of the month, so the whole month is visible
function monthWeeks(m){const[y,mm]=m.split("-").map(Number),first=new Date(y,mm-1,1),last=new Date(y,mm,0);
 const out=[];for(let w=mondayOf(first);w<=iso(last);w=addD(w,7))out.push(w);return out}
const inMonth=s=>s.slice(0,7)===st.mon;
const shortDate=s=>{const d=parse(s);return `${DIAS[(d.getDay()+6)%7]} ${d.getDate()} ${MES[d.getMonth()].slice(0,3)}`};

/* ---------- state ---------- */
const blankWeek=()=>({ops:[[],[],[],[],[],[],[]],vis:[],cie:[[],[],[],[],[],[],[]],mark:["","","","","","",""]});
function load(){let s=null;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s||typeof s!=="object")s={};
 if(!s.weeks||typeof s.weeks!=="object")s.weeks={};
 if(!s.inc)s.inc={ops:true,vis:true,cie:true};
 if(typeof s.titulo!=="string")s.titulo="Antofagasta";
 if(!["ops","vis","cie"].includes(s.tab))s.tab="ops";
 delete s.cur;s.mon=thisMonth(); // always open on this month
 return s}
let st=load();
const nOps=w=>w?w.ops.reduce((a,d)=>a+d.length,0):0;
const nCie=w=>w?w.cie.reduce((a,d)=>a+d.length,0):0;
const hasData=w=>!!w&&(nOps(w)+w.vis.length+nCie(w)>0||w.mark.some(Boolean));
const wk=m=>st.weeks[m]||null;
const wkW=m=>st.weeks[m]||(st.weeks[m]=blankWeek());
// counts only the days of the shown month
const cntMonth=key=>monthWeeks(st.mon).reduce((a,m)=>{const w=wk(m);if(!w)return a;
 if(key==="vis")return a+w.vis.filter(v=>inMonth(addD(m,v.d))).length;
 return a+w[key].reduce((b,d,i)=>b+(inMonth(addD(m,i))?d.length:0),0)},0);
function save(){
 for(const k of Object.keys(st.weeks))if(!hasData(st.weeks[k]))delete st.weeks[k];
 const s={...st};delete s.mon;
 try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){$("mMsg").textContent="No se pudo guardar en este equipo (memoria llena)."}
}

/* ---------- suggestions from what was already typed ---------- */
function fillLists(){
 const cli=new Set(),op=new Set(),ges=new Set(GESTORES),cie=new Set();
 for(const w of Object.values(st.weeks)){w.ops.forEach(d=>d.forEach(r=>r.c&&cli.add(r.c)));w.vis.forEach(v=>{v.o&&op.add(v.o);v.g&&ges.add(v.g);v.s&&ges.add(v.s)});w.cie.forEach(d=>d.forEach(r=>r.n&&cie.add(r.n)))}
 const put=(id,set)=>{$(id).innerHTML=[...set].sort((a,b)=>a.localeCompare(b,"es")).map(v=>`<option value="${esc(v)}">`).join("")};
 put("dlCli",cli);put("dlOp",op);put("dlGes",ges);put("dlCie",cie);
}

/* ---------- render ---------- */
const curMon=()=>mondayOf(new Date());
function dayCard(mon,i,inner,add){
 const date=addD(mon,i),w=wk(mon),m=w?w.mark[i]:"",t=date===todayIso(),out=!inMonth(date);
 const k=(t?`<span class="k today">Hoy</span>`:"")+(m?`<span class="k ${m}">${MARKS[m]}</span>`:"");
 return `<div class="day${t?" today":""}${m?" m-"+m:""}${out?" out":""}"><button class="dh" type="button" data-day="${mon}.${i}" aria-label="${DIAS[i]} ${dnum(date)}: marcar el día"><b>${DIAS[i].toUpperCase()} ${pad(dnum(date))}</b>${k}</button>${inner}<button class="add" type="button" ${add}="${mon}.${i}">+ Agregar</button></div>`;
}
function weekBlock(mon,days){
 const cur=mon===curMon(),p=isoWeek(addD(mon,-7));
 return `<section class="wrow${cur?" cur":""}" aria-label="Semana ${isoWeek(mon)}"><div class="wl"><div class="wn"><small>N° semana</small><b>${isoWeek(mon)}</b><span>${rangeShort(mon)}</span></div>
 <div class="wa"><button type="button" data-copy="${mon}">Traer semana ${p}</button><button type="button" data-clear="${mon}">Vaciar</button></div></div><div class="days">${days}</div></section>`;
}
function renderOps(){
 $("opsWeeks").innerHTML=monthWeeks(st.mon).map(mon=>{const w=wk(mon);let d="";
  for(let i=0;i<7;i++){const rows=w?w.ops[i]:[];
   d+=dayCard(mon,i,rows.length?`<ul class="items">${rows.map((r,j)=>`<li><button class="it${r.e?" e-"+r.e:""}" type="button" data-op="${mon}.${i}.${j}" title="${esc(r.c)}${r.s?" · "+esc(r.s):""}"><i class="dot"></i><span class="cn">${esc(r.c)}</span><span class="cs">${esc(r.s)}</span></button></li>`).join("")}</ul>`:`<p class="empty">Sin operaciones.</p>`,"data-addop")}
  return weekBlock(mon,d)}).join("");
}
const visSorted=w=>w?w.vis.map((v,i)=>({v,i})).sort((a,b)=>a.v.d-b.v.d||String(a.v.j).localeCompare(b.v.j)):[];
function renderVis(){
 let h="";
 for(const mon of monthWeeks(st.mon)){
  const rows=visSorted(wk(mon));
  h+=`<div class="tw${mon===curMon()?" cur":""}"><table class="vis"><caption>Visitas operativas – Semana ${isoWeek(mon)} | ${rangeLong(mon)}</caption>
  <thead><tr><th scope="col">Día</th><th scope="col">Jornada</th><th scope="col">Operaciones</th><th scope="col">Gestor</th><th scope="col">Visita supervisor</th></tr></thead><tbody>`+
  (rows.length?rows.map(({v,i})=>`<tr data-vis="${mon}.${i}" tabindex="0"><td>${DIAS[v.d]} ${dnum(addD(mon,v.d))}</td><td>${esc(v.j)}</td><td>${esc(v.o)}</td><td>${esc(v.g)}</td><td>${esc(v.s)}</td></tr>`).join("")
   :`<tr><td class="e" colspan="5">Sin visitas esta semana.</td></tr>`)+
  `</tbody></table><button class="add" type="button" data-addvis="${mon}">+ Agregar visita a la semana ${isoWeek(mon)}</button></div>`;
 }
 $("visWeeks").innerHTML=h;
}
const byHour=rows=>rows.map((r,j)=>({r,j})).sort((a,b)=>(a.r.h||"99").localeCompare(b.r.h||"99"));
function cieIcons(r){return (r.pl?`<i class="ic pl" title="Pendiente en planilla ingreso/costo">✎</i>`:"")+(r.sl?`<i class="ic" title="Pendiente SLIM">U</i>`:"")+(r.ok?`<i class="ic ok" title="Check">✓</i>`:"")}
function renderCie(){
 $("cieT").textContent=`Calendario de cierre ${monthName(st.mon)}`;
 $("cieWeeks").innerHTML=monthWeeks(st.mon).map(mon=>{const w=wk(mon);let d="";
  for(let i=0;i<7;i++){const rows=w?byHour(w.cie[i]):[];let last=null,li="";
   for(const {r,j} of rows){
    if((r.h||"")!==last){last=r.h||"";if(last)li+=`<li class="hr">${esc(last)}</li>`}
    li+=`<li><button class="it ${r.t==="pre"?"pre":""}${r.x?" x":""}" type="button" data-ci="${mon}.${i}.${j}" title="${esc(r.n)}"><i class="dot"></i><span class="cn">${esc(r.n)}</span><span class="ics">${cieIcons(r)}</span></button></li>`;
   }
   d+=dayCard(mon,i,rows.length?`<ul class="items">${li}</ul>`:`<p class="empty">Sin reuniones.</p>`,"data-addci")}
  return weekBlock(mon,d)}).join("");
}
function renderBar(){
 const now=st.mon===thisMonth(),ws=monthWeeks(st.mon);
 $("mName").textContent=monthName(st.mon);
 $("mName").classList.toggle("now",now);
 $("mWeeks").textContent=`Semanas ${isoWeek(ws[0])} a ${isoWeek(ws[ws.length-1])}`;
 $("mTag").hidden=!now;$("today").hidden=now;
 $("nOps").textContent=cntMonth("ops");$("nVis").textContent=cntMonth("vis");$("nCie").textContent=cntMonth("cie");
}
function showTab(){
 $("pOps").hidden=st.tab!=="ops";$("pVis").hidden=st.tab!=="vis";$("pCie").hidden=st.tab!=="cie";
 document.querySelector(`input[name=tab][value=${st.tab}]`).checked=true;
}
function render(){renderBar();renderOps();renderVis();renderCie();showTab();fillLists()}

/* ---------- dialogs ---------- */
const open=d=>{try{d.showModal()}catch(e){d.setAttribute("open","")}};
const close=d=>{try{d.close()}catch(e){d.removeAttribute("open")}};
const radio=(name,v)=>{const el=document.querySelector(`input[name=${name}][value="${v}"]`);if(el)el.checked=true};
const radioV=name=>{const el=document.querySelector(`input[name=${name}]:checked`);return el?el.value:""};
const dayLabel=(mon,i)=>`${DIAS[i]} ${dnum(addD(mon,i))} de ${MES[parse(addD(mon,i)).getMonth()]} · Semana ${isoWeek(mon)}`;
let cf=null;
function confirmBox(title,text,yes,fn){$("cfT").textContent=title;$("cfP").textContent=text;$("cfYes").textContent=yes;cf=fn;open($("dCf"))}
$("cfNo").addEventListener("click",()=>close($("dCf")));
$("cfYes").addEventListener("click",()=>{close($("dCf"));if(cf)cf();cf=null});
// header: empty every week shown for this month in one go
$("clrTop").addEventListener("click",()=>{const ws=monthWeeks(st.mon).filter(w=>st.weeks[w]);const mn=monthName(st.mon);
 if(!ws.length){$("mMsg").textContent=`${mn} ya está vacío.`;return}
 confirmBox(`¿Vaciar ${mn}?`,`Se borran las operaciones, visitas, reuniones de cierre y marcas de los días de las ${monthWeeks(st.mon).length} semanas de ${mn} (también los días de otros meses que caen en esas semanas). No se puede deshacer.`,"Vaciar mes",()=>{ws.forEach(w=>delete st.weeks[w]);save();render();$("mMsg").textContent=`${mn} vaciado.`})});
const split=s=>{const p=s.split(".");return [p[0],...p.slice(1).map(Number)]};

// operations
let opEd=null; // {mon,d,j|null}
$("oChips").innerHTML=CODES.map(c=>`<button type="button" data-code="${esc(c)}">${esc(c)}</button>`).join("");
$("oChips").addEventListener("click",e=>{const b=e.target.closest("[data-code]");if(!b)return;e.preventDefault();$("oS").value=b.dataset.code;$("oS").focus()});
function editOp(mon,d,j){
 opEd={mon,d,j};const r=j==null?{c:"",s:"",e:""}:wk(mon).ops[d][j];
 $("dOpsT").textContent=j==null?"Agregar operación":"Cambiar operación";$("dOpsP").textContent=dayLabel(mon,d);
 $("oC").value=r.c;$("oS").value=r.s;radio("oE",r.e||"");$("oErr").textContent="";
 $("oDel").hidden=j==null;$("oRepL").hidden=j!=null;$("oRep").checked=false;$("oDays").hidden=true;setDays(lastDays);
 open($("dOps"));if(j==null)setTimeout(()=>$("oC").focus(),60);
}
$("oNo").addEventListener("click",()=>close($("dOps")));
// which days of the week a new operation repeats on (all by default; the last choice is kept while the page is open)
let lastDays=[0,1,2,3,4,5,6];
const WD_SHORT=["lunes","martes","miércoles","jueves","viernes","sábados","domingos"];
const pickedDays=()=>[...document.querySelectorAll("#oDays [data-wd]")].filter(b=>b.getAttribute("aria-pressed")==="true").map(b=>+b.dataset.wd);
function daysText(){const p=pickedDays();let t;
 if(!p.length)t="Elige al menos un día.";
 else if(p.length===7)t="Se repite todos los días hasta fin de mes.";
 else if(p.join()==="0,1,2,3,4")t="Se repite de lunes a viernes hasta fin de mes.";
 else if(p.join()==="0,1,2,3,4,5")t="Se repite de lunes a sábado hasta fin de mes.";
 else{const n=p.map(i=>WD_SHORT[i]);t=`Se repite los ${n.length>1?n.slice(0,-1).join(", ")+" y "+n[n.length-1]:n[0]} hasta fin de mes.`}
 $("oDaysTxt").textContent=t}
function setDays(list){document.querySelectorAll("#oDays [data-wd]").forEach(b=>b.setAttribute("aria-pressed",String(list.includes(+b.dataset.wd))));daysText()}
$("oRep").addEventListener("change",()=>{$("oDays").hidden=!$("oRep").checked;$("oErr").textContent=""});
$("oDays").addEventListener("click",e=>{
 const b=e.target.closest("[data-wd]"),p=e.target.closest("[data-wdp]");
 if(b){b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));daysText();$("oErr").textContent=""}
 else if(p){setDays(p.dataset.wdp==="lv"?[0,1,2,3,4]:p.dataset.wdp==="ls"?[0,1,2,3,4,5]:[0,1,2,3,4,5,6]);$("oErr").textContent=""}
});
$("oOk").addEventListener("click",()=>{
 const c=$("oC").value.trim(),s=$("oS").value.trim().toUpperCase(),e=radioV("oE");
 if(!c){$("oErr").textContent="Falta el cliente u operación.";$("oC").focus();return}
 if(opEd.j==null&&$("oRep").checked&&!pickedDays().length){$("oErr").textContent="Elige al menos un día de la semana para repetir.";return}
 const{mon,d,j}=opEd,r={c,s,e};
 if(j==null){wkW(mon).ops[d].push(r);
  // repeat on the chosen days of the week, from the next day up to the end of the month
  if($("oRep").checked){const[y,mm]=st.mon.split("-").map(Number),end=iso(new Date(y,mm,0)),days=pickedDays();lastDays=days;
   for(let t=addD(addD(mon,d),1);t<=end;t=addD(t,1)){const tm=mondayOf(parse(t)),ti=(parse(t).getDay()+6)%7;if(!days.includes(ti))continue;const list=wkW(tm).ops[ti];
    if(!list.some(x=>x.c.toLowerCase()===c.toLowerCase()))list.push({...r,e:r.e==="ini"?"":r.e})}}}
 else wkW(mon).ops[d][j]=r;
 save();close($("dOps"));render();
});
$("oDel").addEventListener("click",()=>{const{mon,d,j}=opEd;wkW(mon).ops[d].splice(j,1);save();close($("dOps"));render()});

// visits
let visEd=null; // {mon,i|null}
function dateOptions(sel){
 let h="";for(const mon of monthWeeks(st.mon))for(let i=0;i<7;i++){const t=addD(mon,i);if(!inMonth(t)&&`${mon}.${i}`!==sel)continue;
  h+=`<option value="${mon}.${i}">${shortDate(t)} · semana ${isoWeek(mon)}</option>`}
 $("vF").innerHTML=h;$("vF").value=sel;
}
function editVis(mon,i){
 visEd={mon,i};const v=i==null?{d:0,j:"AM/PM",o:"",g:"",s:""}:wk(mon).vis[i];
 let d=v.d;if(i==null){d=0;while(d<6&&!inMonth(addD(mon,d)))d++}
 $("dVisT").textContent=i==null?"Agregar visita":"Cambiar visita";$("dVisP").textContent=`${monthName(st.mon)}`;
 dateOptions(`${mon}.${d}`);$("vJ").value=v.j||"AM/PM";$("vO").value=v.o;$("vG").value=v.g;$("vS").value=v.s||"";$("vErr").textContent="";
 $("vDel").hidden=i==null;open($("dVis"));
}
$("vNo").addEventListener("click",()=>close($("dVis")));
$("vOk").addEventListener("click",()=>{
 const[nm,nd]=split($("vF").value),v={d:nd,j:$("vJ").value,o:$("vO").value.trim(),g:$("vG").value.trim(),s:$("vS").value.trim()};
 const miss=[!v.o&&"la operación",!v.g&&"el gestor"].filter(Boolean);
 if(miss.length){$("vErr").textContent="Falta "+miss.join(" y ")+".";return}
 const{mon,i}=visEd;
 if(i!=null)wkW(mon).vis.splice(i,1); // the date may move it to another week
 wkW(nm).vis.push(v);
 save();close($("dVis"));render();
});
$("vDel").addEventListener("click",()=>{const{mon,i}=visEd;wkW(mon).vis.splice(i,1);save();close($("dVis"));render()});
$("visWeeks").addEventListener("click",e=>{
 const t=e.target.closest("[data-vis],[data-addvis]");if(!t)return;
 if(t.dataset.addvis)editVis(t.dataset.addvis,null);else{const[m,i]=split(t.dataset.vis);editVis(m,i)}
});
$("visWeeks").addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const tr=e.target.closest("[data-vis]");if(tr){e.preventDefault();const[m,i]=split(tr.dataset.vis);editVis(m,i)}});

// closing meetings
let ciEd=null;
function editCie(mon,d,j){
 ciEd={mon,d,j};const r=j==null?{h:"",n:"",t:"pre",pl:false,sl:false,ok:false,x:false}:wk(mon).cie[d][j];
 $("dCieT").textContent=j==null?"Agregar reunión de cierre":"Cambiar reunión de cierre";$("dCieP").textContent=dayLabel(mon,d);
 $("cH").value=r.h||"";radio("cT",r.t||"pre");$("cN").value=r.n;$("cPl").checked=!!r.pl;$("cSl").checked=!!r.sl;$("cOk").checked=!!r.ok;$("cX").checked=!!r.x;$("cErr").textContent="";
 $("cDel").hidden=j==null;open($("dCie"));
}
$("cNo").addEventListener("click",()=>close($("dCie")));
$("cOkB").addEventListener("click",()=>{
 const r={h:$("cH").value,n:$("cN").value.trim(),t:radioV("cT")||"pre",pl:$("cPl").checked,sl:$("cSl").checked,ok:$("cOk").checked,x:$("cX").checked};
 if(!r.n){$("cErr").textContent="Falta la operación.";$("cN").focus();return}
 const{mon,d,j}=ciEd;if(j==null)wkW(mon).cie[d].push(r);else wkW(mon).cie[d][j]=r;
 save();close($("dCie"));render();
});
$("cDel").addEventListener("click",()=>{const{mon,d,j}=ciEd;wkW(mon).cie[d].splice(j,1);save();close($("dCie"));render()});

// day marks
let dayEd=null;
function editDay(mon,i){dayEd={mon,i};$("dDayT").textContent=`${DIAS[i]} ${dnum(addD(mon,i))} de ${MES[parse(addD(mon,i)).getMonth()]}`;radio("dM",(wk(mon)||blankWeek()).mark[i]||"");open($("dDay"))}
$("dmNo").addEventListener("click",()=>close($("dDay")));
$("dmOk").addEventListener("click",()=>{wkW(dayEd.mon).mark[dayEd.i]=radioV("dM");save();close($("dDay"));render()});

// operations and visits usually carry on from one week to the next; closing meetings and day marks do not
function copyPrev(mon){
 const pm=addD(mon,-7),p=wk(pm),n=isoWeek(pm),me=isoWeek(mon);
 if(!p||nOps(p)+p.vis.length===0){$("mMsg").textContent=`La semana ${n} no tiene operaciones ni visitas para traer a la semana ${me}.`;return}
 const doIt=()=>{const w=wkW(mon);w.ops=p.ops.map(d=>d.map(r=>({...r,e:r.e==="ini"?"":r.e})));w.vis=p.vis.map(v=>({...v}));save();render();
  $("mMsg").textContent=`Semana ${me}: se copiaron ${nOps(p)} operaciones y ${p.vis.length} visitas de la semana ${n}. Cambia lo que no siga igual.`};
 const w=wk(mon);
 if(w&&nOps(w)+w.vis.length>0)confirmBox(`¿Reemplazar la semana ${me} con la ${n}?`,`Las operaciones y visitas de la semana ${me} se cambian por las de la semana ${n}. El cierre y las marcas de los días no se tocan.`,"Reemplazar",doIt);
 else doIt();
}
function clearWeek(mon){
 const me=isoWeek(mon);
 if(!hasData(wk(mon))){$("mMsg").textContent=`La semana ${me} ya está vacía.`;return}
 confirmBox(`¿Vaciar la semana ${me}?`,`Se borran sus operaciones, visitas, reuniones de cierre y marcas de los días (${rangeLong(mon)}). No se puede deshacer.`,"Vaciar",()=>{delete st.weeks[mon];save();render();$("mMsg").textContent=`Semana ${me} vaciada.`});
}
function onWeeks(e,kind){
 const t=e.target.closest("[data-op],[data-addop],[data-ci],[data-addci],[data-day],[data-copy],[data-clear]");if(!t)return;
 const ds=t.dataset;
 if(ds.copy)return copyPrev(ds.copy);
 if(ds.clear)return clearWeek(ds.clear);
 if(ds.day){const[m,i]=split(ds.day);return editDay(m,i)}
 if(ds.op){const[m,i,j]=split(ds.op);return editOp(m,i,j)}
 if(ds.addop){const[m,i]=split(ds.addop);return editOp(m,i,null)}
 if(ds.ci){const[m,i,j]=split(ds.ci);return editCie(m,i,j)}
 if(ds.addci){const[m,i]=split(ds.addci);return editCie(m,i,null)}
}
$("opsWeeks").addEventListener("click",onWeeks);
$("cieWeeks").addEventListener("click",onWeeks);

/* ---------- month bar ---------- */
const go=n=>{st.mon=addM(st.mon,n);$("mMsg").textContent="";$("msg").textContent="";render()};
$("prev").addEventListener("click",()=>go(-1));
$("next").addEventListener("click",()=>go(1));
$("today").addEventListener("click",()=>{st.mon=thisMonth();$("mMsg").textContent="";render();
 const c=document.querySelector(`#${st.tab}Weeks .wrow.cur, #visWeeks .tw.cur`);if(c)c.scrollIntoView({behavior:"smooth",block:"start"})});
document.querySelectorAll("input[name=tab]").forEach(r=>r.addEventListener("change",()=>{st.tab=r.value;save();showTab()}));

/* ---------- send options ---------- */
$("titulo").value=st.titulo;
$("titulo").addEventListener("input",()=>{st.titulo=$("titulo").value;save()});
for(const k of ["ops","vis","cie"]){const el=$("inc"+cap(k));el.checked=st.inc[k]!==false;el.addEventListener("change",()=>{st.inc[k]=el.checked;save()})}

/* ---------- PDF (A4 landscape) ---------- */
const C={navy:[11,63,102],blue:[0,138,216],ink:[31,42,51],mut:[110,122,132],faint:[175,184,192],line:[176,186,196],cur:[220,239,251],old:[244,246,248],
 green:[0,150,70],ini:[0,150,70],reu:[0,140,170],sb:[230,135,0],ter:[215,40,40],red:[215,40,40],okg:[0,179,122],head:[20,151,212],cap:[23,96,127],alt:[214,238,250]};
const tc=(doc,c)=>doc.setTextColor(c[0],c[1],c[2]);
const fc=(doc,c)=>doc.setFillColor(c[0],c[1],c[2]);
const dc=(doc,c)=>doc.setDrawColor(c[0],c[1],c[2]);
const sucursal=()=>(st.titulo||"").trim();
let pdfDoc=null;

function header(doc,title,legend){
 const PW=297;fc(doc,C.navy);doc.roundedRect(8,6,PW-16,22,4,4,"F");
 doc.setFont("helvetica","bold");doc.setFontSize(9);tc(doc,[255,255,255]);doc.text("ULOG",14,19.2);
 fc(doc,[255,255,255]);doc.roundedRect(32,9,PW-46,16,3,3,"F");
 let ts=13.5;doc.setFontSize(ts);while(ts>8.5&&doc.getTextWidth(title)>PW-16-90-44){ts-=.5;doc.setFontSize(ts)}
 tc(doc,C.navy);doc.text(title,40,18.6);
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
const LW=30,CW=(297-16-LW)/7;
const hasMark=m=>m==="fest"||m==="medio";
const topPad=(w,i)=>w&&hasMark(w.mark[i])?11.6:10.2;
function weekRow(doc,mon,y,h,lines,fs){
 const x0=8,PW=297,isCur=mon===curMon(),w=wk(mon);
 fc(doc,isCur?C.cur:C.old);dc(doc,isCur?C.blue:C.line);doc.setLineWidth(isCur?.5:.3);doc.roundedRect(x0,y,PW-16,h,3,3,"FD");
 const cx=x0+LW/2,mid=y+h/2,big=Math.max(14,Math.min(30,h*.5));
 doc.setFont("helvetica","bold");doc.setFontSize(7);tc(doc,isCur?C.green:C.mut);doc.text("N° SEMANA",cx,mid-big*.3528*.55-1.2,{align:"center"});
 doc.setFontSize(big);tc(doc,isCur?C.green:C.ink);doc.text(String(isoWeek(mon)),cx,mid+big*.3528*.36,{align:"center"});
 doc.setFontSize(6.4);tc(doc,isCur?C.green:C.ink);doc.text(rangeShort(mon),cx,mid+big*.3528*.36+3.6,{align:"center"});
 dc(doc,[150,160,170]);doc.setLineWidth(.3);doc.setLineDashPattern([1.2,1],0);
 for(let i=0;i<=6;i++){const x=x0+LW+i*CW;doc.line(x,y+2,x,y+h-2)}
 doc.setLineDashPattern([],0);
 const lh=fs*.3528*1.3;
 for(let i=0;i<7;i++){
  const date=addD(mon,i),x=x0+LW+i*CW,m=w?w.mark[i]:"",today=date===todayIso(),out=!inMonth(date);
  doc.setFont("helvetica","bold");doc.setFontSize(8.2);tc(doc,out?C.faint:m==="dest"||m==="fest"?C.red:today?C.green:C.mut);
  doc.text(`${DIAS[i].toUpperCase()} ${pad(dnum(date))}`,x+CW/2,y+5.4,{align:"center"});
  if(hasMark(m)){doc.setFontSize(6);tc(doc,C.red);doc.text(m==="fest"?"FESTIVO":"MEDIO DÍA",x+CW/2,y+8.2,{align:"center"})}
  let ly=y+topPad(w,i);
  for(const l of lines(i,fs,CW-4,w)){ly+=lh*(l.gap||1)-lh;if(ly>y+h-1)break;l.draw(doc,x+2,ly,CW-4,fs);ly+=lh}
 }
}
function opsLines(i,fs,cw,w){
 const out=[];if(!w)return out;
 const doc=pdfDoc;doc.setFontSize(fs);doc.setFont("helvetica","bold");
 for(const r of w.ops[i]){
  const sw=r.s?doc.getTextWidth(r.s)+1.2:0,parts=doc.splitTextToSize(r.c,cw-2.2-sw),col=r.e?C[r.e]:C.ink;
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
// the whole month on one page; only if it cannot fit even with the smallest letters it goes on two pages
// The whole month on one page. Each week gets the height its fullest day needs, so busy weeks have room
// and quiet ones stay short, and the letters are as large as the page allows (names on one line while they are large).
// Only if the month cannot fit even with the smallest letters does it go on two pages.
const MINH=22;
function weekNeed(mon,fs,lines){const w=wk(mon),lh=fs*.3528*1.3;
 return Math.max(MINH,...[0,1,2,3,4,5,6].map(i=>lines(i,fs,CW-4,w).reduce((a,l)=>a+(l.gap||1),0)*lh+topPad(w,i)+2))}
function layoutWeeks(ws,lines,avail,gap){
 const base=ws.map(m=>{const w=wk(m);return [0,1,2,3,4,5,6].map(i=>lines(i,4.2,CW-4,w).length)});
 let fs=8.5,hs;
 for(;;fs-=.25){
  hs=ws.map(m=>weekNeed(m,fs,lines));
  const total=hs.reduce((a,h)=>a+h,0)+gap*(ws.length-1);
  const broken=fs>6.5&&ws.some((m,k)=>{const w=wk(m);return [0,1,2,3,4,5,6].some(i=>lines(i,fs,CW-4,w).length>base[k][i])});
  if((total<=avail&&!broken)||fs<=4.2)break;
 }
 const total=hs.reduce((a,h)=>a+h,0)+gap*(ws.length-1),extra=Math.max(0,avail-total);
 // leftover space is shared out evenly, but a row never grows past 62 mm
 hs=hs.map(h=>Math.min(Math.max(h,62),h+extra/ws.length));
 return{ws,hs,fs,fits:total<=avail+.01};
}
function calendarPages(doc,kind,first){
 const weeks=monthWeeks(st.mon),lines=kind==="ops"?opsLines:cieLines,top=32,bottom=201,gap=2.5,avail=bottom-top;
 let groups=[layoutWeeks(weeks,lines,avail,gap)];
 if(!groups[0].fits&&weeks.length>3){const k=Math.ceil(weeks.length/2);groups=[layoutWeeks(weeks.slice(0,k),lines,avail,gap),layoutWeeks(weeks.slice(k),lines,avail,gap)]}
 const suc=sucursal().toUpperCase(),mn=monthName(st.mon).toUpperCase();
 groups.forEach((g,gi)=>{
  if(!first||gi)doc.addPage();
  const part=groups.length>1?` (${gi+1}/${groups.length})`:"";
  if(kind==="ops")header(doc,`CALENDARIO OPERACIONES ${mn}${suc?" – "+suc:""}${part}`,legendOps);
  else header(doc,`CALENDARIO DE CIERRE ${mn}${suc?" – "+suc:""}${part}`,legendCie);
  let y=top;g.ws.forEach((m,k)=>{weekRow(doc,m,y,g.hs[k],lines,g.fs);y+=g.hs[k]+gap});
 });
}
function visPages(doc,first){
 const suc=sucursal(),weeks=monthWeeks(st.mon).filter(m=>{const w=wk(m);return w&&w.vis.length});
 if(!first)doc.addPage();
 header(doc,`VISITAS OPERATIVAS ${monthName(st.mon).toUpperCase()}${suc?" | "+suc.toUpperCase():""}`,()=>{});
 let y=34;
 for(const mon of weeks){
  const rows=visSorted(wk(mon)).map(({v})=>[`${DIAS[v.d]} ${dnum(addD(mon,v.d))}`,v.j,v.o,v.g,v.s||""]);
  if(y+10+8*Math.min(rows.length+1,4)>200){doc.addPage();y=12}
  fc(doc,mon===curMon()?C.green:C.cap);doc.rect(20,y,257,9,"F");doc.setFont("helvetica","bold");doc.setFontSize(11.5);tc(doc,[255,255,255]);
  doc.text(`Visitas Operativas - Semana ${isoWeek(mon)} | ${rangeLong(mon)}`,148.5,y+6.2,{align:"center"});
  doc.autoTable({startY:y+9,margin:{left:20,right:20,top:12,bottom:12},head:[["Día","Jornada","Operaciones","Gestor","Visita Supervisor"]],body:rows,theme:"plain",
   styles:{font:"helvetica",fontSize:9.5,halign:"center",valign:"middle",cellPadding:2.1,textColor:C.ink},
   headStyles:{fillColor:C.head,textColor:[255,255,255],fontStyle:"bold"},
   alternateRowStyles:{fillColor:C.alt},bodyStyles:{fillColor:[255,255,255]},
   columnStyles:{0:{cellWidth:38},1:{cellWidth:36},2:{cellWidth:62},3:{cellWidth:62},4:{cellWidth:59}}});
  y=doc.lastAutoTable.finalY+7;
 }
}
const fileName=()=>`Calendario_${monthName(st.mon).replace(" ","_")}.pdf`;
function buildPdf(){
 const {jsPDF}=window.jspdf;const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});pdfDoc=doc;
 const parts=[];
 if(st.inc.ops!==false&&cntMonth("ops"))parts.push(f=>calendarPages(doc,"ops",f));
 if(st.inc.vis!==false&&cntMonth("vis"))parts.push(f=>visPages(doc,f));
 if(st.inc.cie!==false&&cntMonth("cie"))parts.push(f=>calendarPages(doc,"cie",f));
 if(!parts.length)return null;
 parts.forEach((p,i)=>p(i===0));
 const n=doc.getNumberOfPages(),now=new Date(),stamp=`${pad(now.getDate())}-${pad(now.getMonth()+1)}-${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
 for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont("helvetica","normal");doc.setFontSize(7.5);tc(doc,C.mut);
  doc.text(`${monthName(st.mon)} · Generado ${stamp}`,8,206.5);doc.text(`Página ${i} de ${n}`,289,206.5,{align:"right"})}
 return doc;
}
const msg=t=>{$("msg").textContent=t};
function makePdf(){
 if(!window.jspdf||!window.jspdf.jsPDF){msg("El generador de PDF aún está cargando; intenta de nuevo en unos segundos.");return null}
 let doc;try{doc=buildPdf()}catch(e){msg("No se pudo generar el PDF.");return null}
 if(!doc){msg(`No hay nada para el PDF de ${monthName(st.mon)}: agrega operaciones, visitas o reuniones de cierre, o marca otra sección en «Incluir en el PDF».`);return null}
 return{blob:doc.output("blob"),name:fileName()};
}
function download(blob,name){const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}

/* ---------- text summary (copied for WhatsApp, body of the email) ---------- */
const EST_TXT={ini:"inicio",reu:"reunión planificación",sb:"stand by",ter:"término"};
function summary(){
 const out=[`Calendario ${monthName(st.mon)}${sucursal()?" – "+sucursal():""}`];
 for(const mon of monthWeeks(st.mon)){
  const w=wk(mon);if(!w)continue;const sec=[];
  if(st.inc.ops!==false)for(let i=0;i<7;i++)if(inMonth(addD(mon,i))&&w.ops[i].length)sec.push(`${DIAS[i]} ${dnum(addD(mon,i))}${w.mark[i]?" ("+MARKS[w.mark[i]].toLowerCase()+")":""}: `+w.ops[i].map(r=>`${r.c}${r.s?" "+r.s:""}${r.e?" ["+EST_TXT[r.e]+"]":""}`).join(", "));
  if(st.inc.vis!==false)for(const {v} of visSorted(w))if(inMonth(addD(mon,v.d)))sec.push(`Visita ${DIAS[v.d]} ${dnum(addD(mon,v.d))} ${v.j}: ${v.o} – ${v.g}${v.s?" (supervisor: "+v.s+")":""}`);
  if(st.inc.cie!==false)for(let i=0;i<7;i++)if(inMonth(addD(mon,i))&&w.cie[i].length)sec.push(`Cierre ${DIAS[i]} ${dnum(addD(mon,i))}: `+byHour(w.cie[i]).map(({r})=>{const p=[r.pl&&"planilla",r.sl&&"SLIM"].filter(Boolean);
   return `${r.h?r.h+" ":""}${r.n}${r.t==="pre"?" (pre cierre)":""}${r.x?" [anulada]":r.ok?" ✓":p.length?" [pendiente "+p.join(" y ")+"]":""}`}).join(", "));
  if(sec.length)out.push("",`SEMANA ${isoWeek(mon)} (${rangeLong(mon)})`,...sec);
 }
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
 const file=new File([r.blob],r.name,{type:"application/pdf"}),wa=app!=="mail",text=summary(),subject=`Calendario ${monthName(st.mon)}${sucursal()?" – "+sucursal():""}`;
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
// the day changes at midnight: keep "Hoy" right if the page stays open
let lastDay=todayIso();
setInterval(()=>{if(todayIso()!==lastDay){lastDay=todayIso();render()}},60000);
})();
