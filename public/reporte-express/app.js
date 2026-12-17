const $=id=>document.getElementById(id);
const KEY="reporte-express-v1";
const pad=n=>String(n).padStart(2,"0");
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const nf=new Intl.NumberFormat("es-CL",{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtW=w=>nf.format(w);
const ddmm=s=>{const[,m,d]=s.split("-");return`${d}.${m}`};
const ddmmyyyy=s=>{const[y,m,d]=s.split("-");return`${d}.${m}.${y}`};
function parseNum(s){s=String(s).trim().replace(/\s/g,"");if(!s)return NaN;if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");return Number(s)}

/* Shift from the clock: A 08:00–15:30, B 15:30–23:00, C 23:00–06:30 (06:30–08:00 counts as A). Shift C after midnight belongs to the previous day's report. */
function turnoAt(d){const m=d.getHours()*60+d.getMinutes();return m>=930&&m<1380?"B":(m>=1380||m<390)?"C":"A"}
function nowDefaults(){const d=new Date(),t=turnoAt(d),day=new Date(d);if(t==="C"&&d.getHours()<12)day.setDate(day.getDate()-1);const h=d.getHours();return{fecha:iso(day),turno:t,jornada:h>=8&&h<20?"día":"noche"}}

let st;
try{st=JSON.parse(localStorage.getItem(KEY))}catch(e){}
st=Object.assign({cliente:"BHP",lote:"",rec:[],desp:[],extra:"",noInc:true,inc:"",autoOn:true,recEq:"Bateas Off Grade",despEq:"Rotainers FULL CAÍ-Tpm"},st||{});
// Date, shift and day/night always start from the current clock; the lot data is what persists.
Object.assign(st,nowDefaults());
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const sortRows=a=>a.sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:x.t<y.t?-1:x.t>y.t?1:0);
const tag=()=>"T"+st.turno;

/* ---------- Lists (recepción and despacho share the same logic) ---------- */
const L={rec:{list:"recList",n:"recN",w:"recW",d:"recD",t:"recT",more:"recMore",save:"recSave",err:"recErr",title:"recTitle",tn:"recTN",tw:"recTW",unit:"bateas",head:"Registro de este turno"},
         desp:{list:"despList",n:"despN",w:"despW",d:"despD",t:"despT",more:"despMore",save:"despSave",err:"despErr",title:"despTitle",tn:"despTN",tw:"despTW",unit:"rotainers",head:"Despacho de este turno"}};
const editing={rec:-1,desp:-1};
// Equipment type of each section (free text, e.g. "Bateas Off Grade"); the first word is the unit counted.
const DEF_EQ={rec:"Bateas",desp:"Rotainers"};
const eqName=k=>(st[k+"Eq"]||"").trim()||DEF_EQ[k];
const eqUnit=k=>eqName(k).split(/\s+/)[0];
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const fem=k=>/as$/i.test(eqUnit(k));
const verb=k=>(k==="rec"?"recibid":"despachad")+(fem(k)?"as":"os");
function eqLabels(){for(const k of ["rec","desp"]){const u=eqUnit(k);L[k].unit=u.toLowerCase();$(k+"NL").textContent=cap(u);$(k+"TNL").textContent=`Total ${u.toLowerCase()} ${verb(k)}`}}
const totals=a=>a.reduce((s,r)=>({n:s.n+r.n,w:s.w+r.w}),{n:0,w:0});
const isToday=r=>r.d===st.fecha&&r.t===tag();

function renderList(k,flash){
 const c=L[k],rows=st[k],ul=$(c.list);
 ul.innerHTML="";
 rows.forEach((r,i)=>{
  const li=document.createElement("li");
  if(isToday(r))li.className="today";
  if(flash===i)li.classList.add("new");
  li.innerHTML=`<span class="d">${ddmm(r.d)} ${r.t}</span><span class="v"><b>${pad(r.n)}</b> ${c.unit} · <b>${fmtW(r.w)}</b> wmt</span>
   <button class="ib" type="button" data-e="${i}" aria-label="Editar ${ddmm(r.d)} ${r.t}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>
   <button class="ib" type="button" data-x="${i}" aria-label="Borrar ${ddmm(r.d)} ${r.t}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  ul.appendChild(li);
 });
 $(k+"Empty").hidden=rows.length>0;
 const t=totals(rows);$(c.tn).textContent=t.n;$(c.tw).textContent=fmtW(t.w);
 if(flash!=null)ul.children[flash]?.scrollIntoView({block:"nearest",behavior:"smooth"});
}
function resetForm(k){
 const c=L[k];editing[k]=-1;
 $(c.n).value="";$(c.w).value="";$(c.d).value=st.fecha;$(c.t).value=tag();$(c.more).open=false;
 $(c.title).textContent=c.head;$(c.save).textContent="Agregar al registro";$(c.err).textContent="";
}
function submitList(k,e){
 e.preventDefault();
 const c=L[k],n=parseInt($(c.n).value,10),w=parseNum($(c.w).value),d=$(c.d).value||st.fecha;
 let t=($(c.t).value||tag()).toUpperCase().trim();if(/^[ABC]$/.test(t))t="T"+t;
 if(!(n>=0)||!(w>=0)){$(c.err).textContent=`Ingresa ${c.unit} y tonelaje.`;return}
 if(!/^T[ABC]$/.test(t)){$(c.err).textContent="El turno debe ser TA, TB o TC.";return}
 // every click adds its own row, even for the same date and shift; editing replaces only the row being edited
 const row={d,t,n,w},rows=st[k];
 if(editing[k]>=0)rows.splice(editing[k],1,row);else rows.push(row);
 sortRows(rows);save();
 renderList(k,rows.indexOf(row));resetForm(k);render();
}
function listClick(k,e){
 const b=e.target.closest("button");if(!b)return;
 const c=L[k],rows=st[k];
 if(b.dataset.x!=null){rows.splice(+b.dataset.x,1);save();resetForm(k);renderList(k);render();return}
 if(b.dataset.e!=null){
  const i=+b.dataset.e,r=rows[i];editing[k]=i;
  $(c.n).value=r.n;$(c.w).value=fmtW(r.w);$(c.d).value=r.d;$(c.t).value=r.t;$(c.more).open=true;
  $(c.title).textContent=`Editando ${ddmm(r.d)} ${r.t}`;$(c.save).textContent="Guardar cambios";
  $(c.n).focus();$(c.n).scrollIntoView({block:"center",behavior:"smooth"});
 }
}
for(const k of ["rec","desp"]){
 $(k+"Form").addEventListener("submit",e=>submitList(k,e));
 $(L[k].list).addEventListener("click",e=>listClick(k,e));
}

/* ---------- Report text ---------- */
function buildText(){
 const out=[];
 const lote=st.lote.trim();
 out.push(`Reporte Express – ${st.cliente.trim()||"BHP"} - ${ddmmyyyy(st.fecha)} – Turno ${st.turno}${lote?" "+lote:""}`,"");
 out.push(`1.- Recepción ${eqName("rec")}:`,"");
 st.rec.forEach(r=>out.push(`- ${ddmm(r.d)} ${r.t}: ${pad(r.n)} - ${fmtW(r.w)} wmt`));
 if(!st.rec.length)out.push("- Sin recepción registrada.");
 const tr=totals(st.rec);
 out.push("",`Total ${cap(eqUnit("rec"))} ${cap(verb("rec"))}: ${tr.n}`,"",`Total Tonelaje Recibido: ${fmtW(tr.w)} wmt`,"","---------------------------------","");
 if(!st.desp.length){out.push(`2.- Despacho ${eqName("desp")} (inactivo)`)}
 else{
  out.push(`2.- Despacho ${eqName("desp")}:`,"");
  st.desp.forEach(r=>out.push(`- ${ddmm(r.d)} ${r.t}: ${pad(r.n)} - ${fmtW(r.w)} wmt`));
  const td=totals(st.desp);
  out.push("",`Total ${cap(eqUnit("desp"))} ${cap(verb("desp"))}: ${td.n}`,"",`Total Tonelaje Despachado: ${fmtW(td.w)} wmt`);
 }
 out.push("","---------------------------------","","3.- Actividades Relevantes","");
 const acts=[];
 const al=autoLine();if(al&&st.autoOn)acts.push(al);
 st.extra.split("\n").map(s=>s.trim().replace(/^[-*•]\s*/,"")).filter(Boolean).forEach(s=>acts.push(s));
 acts.forEach(a=>out.push(`- ${a}`));
 if(acts.length)out.push("");
 if(st.noInc)out.push("* No se reportan incidentes durante el turno.");
 else st.inc.split("\n").map(s=>s.trim().replace(/^[-*•]\s*/,"")).filter(Boolean).forEach(s=>out.push(`* ${s}`));
 return out.join("\n");
}
function autoLine(){
 const sum=a=>{const x=a.filter(isToday);return x.length?{n:x.reduce((s,r)=>s+r.n,0)}:null};
 const r=sum(st.rec);if(!r)return"";
 const d=sum(st.desp);
 let s=`Recepción de ${pad(r.n)} ${eqUnit("rec").toLowerCase()} en turno ${st.jornada}`;
 if(d)s+=` y despacho de ${pad(d.n)} ${eqUnit("desp").toLowerCase()}`;
 return s+".";
}

function render(){
 const al=autoLine(),box=$("autoLine");
 box.innerHTML=al?`<input type="checkbox" id="autoOn" ${st.autoOn?"checked":""} style="width:22px;height:22px;accent-color:var(--blue)"> <span>${al}</span>`:"";
 if(!al&&st.rec.length)box.innerHTML=`<span class="hint">Cuando registres la recepción de este turno (${ddmm(st.fecha)} ${tag()}) aparecerá aquí la línea automática.</span>`;
 $("incBox").hidden=st.noInc;
 const txt=buildText();$("out").textContent=txt;
 $("wa").href="https://wa.me/?text="+encodeURIComponent(txt);
 $("mail").href="mailto:?subject="+encodeURIComponent(txt.split("\n")[0])+"&body="+encodeURIComponent(txt);
}

/* ---------- Header and section 3 inputs ---------- */
$("cliente").value=st.cliente;$("lote").value=st.lote;$("fecha").value=st.fecha;
$("recEq").value=st.recEq;$("despEq").value=st.despEq;
for(const k of ["rec","desp"])$(k+"Eq").addEventListener("input",()=>{st[k+"Eq"]=$(k+"Eq").value;save();eqLabels();renderList(k);render()});
$("extra").value=st.extra;$("inc").value=st.inc;$("noInc").checked=st.noInc;
const setRadio=(n,v)=>{const r=document.querySelector(`input[name=${n}][value="${v}"]`);if(r)r.checked=true};
setRadio("turno",st.turno);setRadio("jornada",st.jornada);
for(const id of ["cliente","lote","extra","inc"])$(id).addEventListener("input",()=>{st[id]=$(id).value;save();render()});
$("fecha").addEventListener("change",()=>{if($("fecha").value)st.fecha=$("fecha").value;resetForm("rec");resetForm("desp");renderList("rec");renderList("desp");render()});
$("noInc").addEventListener("change",()=>{st.noInc=$("noInc").checked;save();render()});
document.addEventListener("change",e=>{
 const t=e.target;
 if(t.name==="turno"){st.turno=t.value;resetForm("rec");resetForm("desp");renderList("rec");renderList("desp");render()}
 else if(t.name==="jornada"){st.jornada=t.value;render()}
 else if(t.id==="autoOn"){st.autoOn=t.checked;save();render()}
});

/* ---------- Share ---------- */
$("copy").addEventListener("click",async()=>{
 const txt=buildText();
 try{await navigator.clipboard.writeText(txt);$("msg").textContent="Texto copiado. Pégalo en WhatsApp o en el correo."}
 catch(e){const r=document.createRange();r.selectNodeContents($("out"));const s=getSelection();s.removeAllRanges();s.addRange(r);$("msg").textContent="Texto seleccionado: cópialo con el menú del teléfono."}
});

/* ---------- Import a previous report ---------- */
document.querySelectorAll("[data-imp]").forEach(b=>b.addEventListener("click",()=>{$("impErr").textContent="";$("impTxt").value="";$("impDlg").showModal()}));
$("impGo").addEventListener("click",()=>{
 const txt=$("impTxt").value;
 const ref=new Date(st.fecha+"T12:00:00"),refY=ref.getFullYear(),refM=ref.getMonth()+1;
 const lines=txt.split(/\r?\n/).map(s=>s.replace(/[⁠​﻿]/g,""));
 // Lines between "1.-" and "2.-" are recepción; after "2.-" until "3.-" are despacho.
 let sec=0;const rec=[],desp=[],eq={};
 for(const ln of lines){
  const em=ln.match(/^\s*([12])\s*\.-\s*(?:Recepci[oó]n|Despacho)\s+(.+?)\s*(?:\(inactivo\))?\s*:?\s*$/i);
  if(em&&em[2])eq[em[1]==="1"?"recEq":"despEq"]=em[2];
  if(/^\s*1\s*\.-/.test(ln))sec=1;else if(/^\s*2\s*\.-/.test(ln))sec=2;else if(/^\s*3\s*\.-/.test(ln))sec=3;
  const m=ln.match(/(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?\s*(T[ABC])\s*:\s*(\d+)\s*-\s*([\d.,]+)\s*wmt/i);
  if(!m||(sec!==1&&sec!==2))continue;
  const dd=+m[1],mm=+m[2];let y=m[3]?+(m[3].length===2?"20"+m[3]:m[3]):(mm>refM?refY-1:refY);
  const row={d:`${y}-${pad(mm)}-${pad(dd)}`,t:m[4].toUpperCase(),n:+m[5],w:parseNum(m[6])};
  (sec===1?rec:desp).push(row);
 }
 if(!rec.length&&!desp.length){$("impErr").textContent="No encontré líneas como “08.11 TA: 20 - 534,81 wmt”.";return}
 const h=lines.find(l=>/Reporte Express/i.test(l));
 if(h){const p=h.split(/\s[–-]\s/).map(s=>s.trim());if(p[1])st.cliente=p[1];const lm=h.match(/Turno\s+[ABC]\s+(.+)$/i);if(lm)st.lote=lm[1].trim()}
 st.rec=sortRows(rec);st.desp=sortRows(desp);
 Object.assign(st,eq);$("recEq").value=st.recEq;$("despEq").value=st.despEq;eqLabels();
 save();$("cliente").value=st.cliente;$("lote").value=st.lote;
 renderList("rec");renderList("desp");render();$("impDlg").close();
 $("msg").textContent="";
});

let newK="rec";
document.querySelectorAll("[data-new]").forEach(b=>b.addEventListener("click",()=>{newK=b.dataset.new;$("newT").textContent="¿Empezar un lote nuevo?";$("newP").textContent=`Se borran todos los registros de ${newK==="rec"?"recepción":"despacho"} de este equipo. Antes puedes copiar el reporte actual.`;$("newDlg").showModal()}));
$("newDlg").addEventListener("close",()=>{
 if($("newDlg").returnValue!=="ok")return;
 if(newK==="all"){
  // the whole report: both lists, lote, activities and incidents; client and equipment names stay
  st.rec=[];st.desp=[];st.lote="";st.extra="";st.inc="";st.noInc=true;st.autoOn=true;save();
  $("lote").value="";$("extra").value="";$("inc").value="";$("noInc").checked=true;
  for(const k of["rec","desp"]){resetForm(k);renderList(k)}render();return;
 }
 st[newK]=[];st.autoOn=true;save();
 resetForm(newK);renderList(newK);render();
});
$("clrTop").addEventListener("click",()=>{newK="all";$("newT").textContent="¿Borrar el formulario?";$("newP").textContent="Se borran los registros de recepción y despacho, el lote, las actividades y los incidentes de este equipo. Antes puedes copiar el reporte actual.";$("newDlg").showModal()});

eqLabels();resetForm("rec");resetForm("desp");renderList("rec");renderList("desp");render();
