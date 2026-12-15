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
})();
