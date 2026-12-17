/* Light / dark switch for the whole site. Every page already has both palettes (light-dark()); this only picks one.
   Loaded in <head> before the styles, so the chosen theme is in place before the first paint. Until the user taps
   the button the page follows the phone's own setting. */
"use strict";
(function(){
 const KEY="tema",root=document.documentElement,sys=matchMedia("(prefers-color-scheme: dark)");
 const saved=()=>{try{const v=localStorage.getItem(KEY);return v==="dark"||v==="light"?v:null}catch(e){return null}};
 const current=()=>saved()||(sys.matches?"dark":"light");
 function apply(){const t=current();root.style.colorScheme=t;root.dataset.theme=t;
  const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=t==="dark"?"#0C1720":"#EEF4FB";
  document.querySelectorAll(".thm").forEach(paint)}
 const MOON='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
 const SUN='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
 function paint(b){const dark=current()==="dark",lab=dark?"Cambiar a modo claro":"Cambiar a modo oscuro";
  b.innerHTML=(dark?SUN:MOON)+'<span class="thl">'+(dark?"Modo claro":"Modo oscuro")+"</span>";
  b.setAttribute("aria-label",lab);b.title=lab;b.setAttribute("aria-pressed",String(dark))}
 function toggle(){const next=current()==="dark"?"light":"dark";try{localStorage.setItem(KEY,next)}catch(e){}
  // a short cross-fade where the browser supports it
  if(document.startViewTransition&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.startViewTransition(apply);else apply()}
 apply();
 sys.addEventListener("change",()=>{if(!saved())apply()});
 addEventListener("storage",e=>{if(e.key===KEY)apply()});
 document.addEventListener("DOMContentLoaded",()=>{
  // tools: the button goes in the header, beside «Borrar formulario»; the home page brings its own
  const head=document.querySelector(".top .wrap");
  if(head&&!document.querySelector(".thm")){const b=document.createElement("button");b.type="button";b.className="thm";
   const clr=head.querySelector(".clrf");(clr?clr.parentNode:head).insertBefore(b,clr?clr.nextSibling:head.firstChild)}
  document.querySelectorAll(".thm").forEach(b=>{paint(b);b.addEventListener("click",toggle)});
 });
})();
