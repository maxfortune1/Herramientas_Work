/* Inicio: current shift, clock and date in the status tiles, and the search box that filters the tools. */
"use strict";
(function(){
 const $=id=>document.getElementById(id);
 // Shifts: A 08:00–15:30, B 15:30–23:00, C 23:00–06:30 (06:30–08:00 counts as A).
 function turno(d){const m=d.getHours()*60+d.getMinutes();
  if(m>=930&&m<1380)return["B","15:30 a 23:00"];
  if(m>=1380||m<390)return["C","23:00 a 06:30"];
  return["A","08:00 a 15:30"]}
 const DIAS=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
 const MES=["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
 function tick(){const d=new Date(),[t,h]=turno(d),p=n=>String(n).padStart(2,"0");
  $("sTurno").textContent="Turno "+t;$("sTurnoH").textContent=h;
  $("sHora").textContent=`${p(d.getHours())}:${p(d.getMinutes())}`;$("sHoraH").textContent="Hora de este equipo";
  if($("mTurno")){$("mTurno").textContent="Turno "+t;$("mTurnoH").textContent=h}
  $("sFecha").textContent=`${p(d.getDate())} ${MES[d.getMonth()]} ${d.getFullYear()}`;$("sDia").textContent=DIAS[d.getDay()][0].toUpperCase()+DIAS[d.getDay()].slice(1)}
 tick();setInterval(tick,20000);

 // Search: matches the title, description and tag (accents ignored).
 const norm=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const q=$("q"),tiles=[...document.querySelectorAll(".tile")];
 tiles.forEach(t=>t.dataset.n=norm(t.dataset.q||t.textContent));
 q.addEventListener("input",()=>{const w=norm(q.value.trim()).split(/\s+/).filter(Boolean);let shown=0;
  tiles.forEach(t=>{const ok=w.every(x=>t.dataset.n.includes(x));t.hidden=!ok;if(ok)shown++});
  document.querySelectorAll(".panel").forEach(p=>p.hidden=!p.querySelector(".tile:not([hidden])"));
  const e=$("empty");e.hidden=shown>0;if(!shown)e.textContent=`No hay herramientas con "${q.value.trim()}". Prueba con otra palabra, por ejemplo "PDF", "fotos" o "Excel".`});
 q.addEventListener("keydown",e=>{if(e.key==="Enter"){const f=tiles.find(t=>!t.hidden);if(f){e.preventDefault();f.click()}}});
 document.addEventListener("keydown",e=>{if(e.key==="/"&&document.activeElement!==q&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();q.focus()}});

 /* ---------- side menu ---------- */
 const side=$("side"),app=document.querySelector(".app"),nav=$("snav"),hl=$("hl"),tip=$("stip");
 if(side){
  const isOpen=()=>{try{return side.matches(":popover-open")}catch(e){return false}};
  const KEY="inicio-menu-v1",wide=matchMedia("(min-width:1000px)");
  let pref={};try{pref=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){}
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(pref))}catch(e){}};
  // links arrive one after another on load
  nav.querySelectorAll("a").forEach((a,i)=>a.style.setProperty("--i",i));
  // sections remember whether they were folded
  nav.querySelectorAll("details.grp").forEach(d=>{const g=d.dataset.g;d.open=!!(pref.open&&pref.open.includes(g));
   d.addEventListener("toggle",()=>{const c=new Set(pref.open||[]);d.open?c.add(g):c.delete(g);pref.open=[...c];delete pref.closed;keep();hideHl()})});
  // icon rail on wide screens
  const setMini=on=>{app.classList.toggle("mini",on);const b=$("sCollapse");b.setAttribute("aria-pressed",String(on));b.setAttribute("aria-label",on?"Expandir el menú":"Contraer el menú");b.dataset.tip=on?"Expandir el menú":"Contraer el menú"};
  setMini(!!pref.mini);
  $("sCollapse").addEventListener("click",()=>{pref.mini=!app.classList.contains("mini");setMini(pref.mini);keep();hideTip()});
  // the glow slides to the link under the pointer or the keyboard focus
  const moveHl=a=>{hl.style.transform=`translateY(${a.offsetTop}px)`;hl.style.height=a.offsetHeight+"px";hl.classList.add("on")};
  const hideHl=()=>hl.classList.remove("on");
  nav.addEventListener("pointerover",e=>{const a=e.target.closest("a");if(a&&!a.classList.contains("on"))moveHl(a)});
  nav.addEventListener("pointerleave",hideHl);
  nav.addEventListener("focusin",e=>{const a=e.target.closest("a");if(a&&!a.classList.contains("on"))moveHl(a)});
  nav.addEventListener("focusout",hideHl);
  // names beside the icons when the menu is a rail
  const showTip=el=>{if(!app.classList.contains("mini")||!wide.matches||!el.dataset.tip)return;const r=el.getBoundingClientRect();
   tip.textContent=el.dataset.tip;tip.style.left=(r.right+12)+"px";tip.style.top=(r.top+r.height/2-tip.offsetHeight/2)+"px";tip.classList.add("on")};
  const hideTip=()=>tip.classList.remove("on");
  side.addEventListener("pointerover",e=>{const el=e.target.closest("[data-tip]");el?showTip(el):hideTip()});
  side.addEventListener("pointerleave",hideTip);
  side.addEventListener("focusin",e=>{const el=e.target.closest("[data-tip]");if(el)showTip(el)});
  side.addEventListener("focusout",hideTip);
  nav.addEventListener("scroll",hideTip,{passive:true});
  // search shortcut: closes the drawer and puts the cursor in the search box
  $("sFind").addEventListener("click",()=>{if(isOpen())side.hidePopover();q.focus();q.scrollIntoView({block:"center",behavior:"smooth"})});
  // the drawer belongs to the phone layout only
  wide.addEventListener("change",()=>{if(wide.matches&&isOpen())side.hidePopover();hideTip()});
  // browsers without popovers keep the phone header without the menu button
  if(!("popover" in HTMLElement.prototype))$("mOpen").hidden=true;
 }
})();
