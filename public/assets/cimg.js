/* «Copiar imagen» for any block of a report page (tables, charts, tiles, calendars).
   A button <button class="cimg" type="button" data-cimg="ID" data-title="…"> copies the element #ID as a PNG:
   it is drawn on a canvas from its own layout and computed colours (boxes, borders, text word by word, inline SVG
   charts), whole even if part of it is scrolled out of view, with a title, the page context and the date on top.
   Optional attributes: data-title-from="ID" (title read from that element), data-sub / data-sub-from="ID" (second
   line), data-skip="selector" (parts left out of the picture, e.g. buttons). Where the browser can't copy images
   the PNG is shared or downloaded instead. Buttons can be in the page or added later by the page's script. */
"use strict";
(()=>{
const ICON='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>';
const SKIP_ALWAYS=".cimg,.inf,[data-noimg]";
// transparent = "transparent", rgba(…, 0) or "/ 0)"; rgb(192, 0, 0) is red, not transparent
const solid=c=>!!c&&c!=="transparent"&&!/^rgba\([^,]+,[^,]+,[^,]+,\s*0(\.0+)?\)$/.test(c)&&!/\/\s*0(\.0+)?\)$/.test(c);
const p2=n=>String(n).padStart(2,"0");
const px=v=>parseFloat(v)||0;
const firstColor=s=>{const m=s&&s.match(/(rgba?\([^)]*\)|color\([^)]*\)|#[0-9a-f]{3,8})/i);return m?m[1]:null};

// the buttons: an icon is added to any .cimg[data-cimg] that has only text
function dress(b){if(b.dataset.dressed)return;b.dataset.dressed="1";if(!b.querySelector("svg"))b.innerHTML=ICON+"<span>"+(b.textContent.trim()||"Copiar imagen")+"</span>";
 if(!b.getAttribute("aria-label"))b.setAttribute("aria-label","Copiar "+(b.dataset.title||"esta parte")+" como imagen")}
const dressAll=()=>document.querySelectorAll(".cimg[data-cimg]").forEach(dress);

// SVG charts: a copy with every computed style written in, drawn as an image
const SVG_PROPS=["fill","fill-opacity","stroke","stroke-width","stroke-opacity","stroke-dasharray","stroke-linecap","stroke-linejoin","opacity","font-family","font-size","font-weight","text-anchor","dominant-baseline","display","visibility","paint-order"];
function svgImage(sv,r){
 const cl=sv.cloneNode(true),src=[sv,...sv.querySelectorAll("*")],dst=[cl,...cl.querySelectorAll("*")];
 src.forEach((e,i)=>{const cs=getComputedStyle(e),d=dst[i];let st="";for(const p of SVG_PROPS){const v=cs.getPropertyValue(p);if(v)st+=`${p}:${v};`}
  // the page's animations are left out: the picture shows the end state
  d.setAttribute("style",st+"animation:none;transition:none;transform:"+(cs.transform==="none"?"none":cs.transform)+";transform-origin:"+cs.transformOrigin)});
 cl.setAttribute("xmlns","http://www.w3.org/2000/svg");cl.setAttribute("width",r.width);cl.setAttribute("height",r.height);
 const url="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(cl));
 return new Promise(ok=>{const im=new Image();im.onload=()=>ok(im);im.onerror=()=>ok(null);im.src=url})}

async function render(el,title,sub,skipSel){
 const skip=SKIP_ALWAYS+(skipSel?","+skipSel:"");
 const ops=[];
 // collect what to paint, in page order, with each part's clip box and opacity
 const walk=(node,clip,alpha)=>{
  for(const ch of node.childNodes){
   if(ch.nodeType===3){if(ch.textContent.trim())ops.push({t:"text",n:ch,cs:getComputedStyle(node),clip,alpha});continue}
   if(ch.nodeType!==1||ch.matches(skip))continue;
   const cs=getComputedStyle(ch);if(cs.display==="none"||cs.visibility==="hidden"||+cs.opacity<.02)continue;
   const a=alpha*(+cs.opacity),r=ch.getBoundingClientRect();if(!r.width||!r.height){if(cs.display==="contents")walk(ch,clip,a);continue}
   if(ch instanceof SVGSVGElement){ops.push({t:"svg",e:ch,r,clip,alpha:a});continue}
   ops.push({t:"box",e:ch,cs,r,clip,alpha:a});
   if(/^(INPUT|SELECT|TEXTAREA)$/.test(ch.tagName)){ops.push({t:"field",e:ch,cs,r,clip,alpha:a});continue}
   if(ch.tagName==="IMG"||ch.tagName==="CANVAS"){ops.push({t:"img",e:ch,r,clip,alpha:a});continue}
   let c2=clip;if(cs.overflowX!=="visible"||cs.overflowY!=="visible"){
    // a scroll box inside the picture is shown whole only if it is the picture itself
    const b={l:r.left+px(cs.borderLeftWidth),t:r.top+px(cs.borderTopWidth),r:r.right-px(cs.borderRightWidth),b:r.bottom-px(cs.borderBottomWidth)};
    c2=clip?{l:Math.max(clip.l,b.l),t:Math.max(clip.t,b.t),r:Math.min(clip.r,b.r),b:Math.min(clip.b,b.b)}:b}
   walk(ch,c2,a)}};
 // boxes scrolled sideways (tables with a fixed first column) are measured from the start, then put back
 const scrolled=[];for(let a=el;a&&a!==document.body&&a!==document.documentElement;a=a.parentElement){if(a.scrollLeft||(a!==el&&a.scrollTop&&getComputedStyle(a).overflowY!=="visible")){scrolled.push([a,a.scrollLeft,a.scrollTop]);a.scrollLeft=0;if(a!==el)a.scrollTop=0}}
 const R=el.getBoundingClientRect(),ecs=getComputedStyle(el);
 ops.push({t:"box",e:el,cs:ecs,r:R,clip:null,alpha:1});walk(el,null,1);
 // words: one rect per word, so wrapped lines land where the page put them
 const rg=document.createRange();
 for(const o of ops){if(o.t!=="text")continue;const s=o.n.textContent,w=[];let m;const re=/\S+/g;
  while((m=re.exec(s))){rg.setStart(o.n,m.index);rg.setEnd(o.n,m.index+m[0].length);const rs=rg.getClientRects();
   if(rs.length===1)w.push([m[0],rs[0]]);
   else if(rs.length>1){let k=m.index;for(const rr of rs){let j=k+1;rg.setStart(o.n,k);while(j<=m.index+m[0].length){rg.setEnd(o.n,j);const q=rg.getBoundingClientRect();if(q.right>rr.right+.5){j--;break}j++}j=Math.min(Math.max(j,k+1),m.index+m[0].length);w.push([s.slice(k,j),rr]);k=j;if(k>=m.index+m[0].length)break}}}
  o.words=w}
 scrolled.forEach(([a,l,t])=>{a.scrollLeft=l;a.scrollTop=t});
 // the picture's box: the element, without the parts left out (so a skipped header leaves no gap)
 let L=Infinity,T=Infinity,Rr=-Infinity,B=-Infinity;
 const grow=r=>{if(r.width&&r.height){L=Math.min(L,r.left);T=Math.min(T,r.top);Rr=Math.max(Rr,r.right);B=Math.max(B,r.bottom)}};
 const own=solid(ecs.backgroundColor)||px(ecs.borderTopWidth)>0;
 for(const o of ops){if(o.e===el)continue;if(o.t==="text")o.words.forEach(w=>grow(w[1]));else grow(o.r)}
 if(L===Infinity){L=R.left;T=R.top;Rr=R.right;B=R.bottom}
 else if(own){
  // a block with its own background keeps its padding around what is shown, so parts left out leave no gap
  const pd=[ecs.paddingTop,ecs.paddingRight,ecs.paddingBottom,ecs.paddingLeft].map(v=>Math.min(px(v),18));
  L=Math.max(R.left,L-pd[3]);T=Math.max(R.top,T-pd[0]);Rr=Math.min(R.right,Rr+pd[1]);B=Math.min(R.bottom,B+pd[2]);
  ops[0].r={left:L,top:T,right:Rr,bottom:B,width:Rr-L,height:B-T}}
 const M=10,TH=title?(sub?46:30):0,W=Math.ceil(Rr-L)+2*M,H=Math.ceil(B-T)+TH+2*M;
 const S=Math.min(2,30000/H,30000/W,Math.sqrt(2.4e8/(W*H)));
 const cv=document.createElement("canvas");cv.width=Math.ceil(W*S);cv.height=Math.ceil(H*S);
 const x=cv.getContext("2d");x.scale(S,S);
 let bg=null;for(let a=el;a&&!bg;a=a.parentElement){const c=getComputedStyle(a).backgroundColor;if(solid(c))bg=c}
 x.fillStyle=bg||"#fff";x.fillRect(0,0,W,H);x.textBaseline="middle";
 const bcs=getComputedStyle(document.body);
 if(title){x.fillStyle=bcs.color;x.font="700 17px Outfit, Arial, sans-serif";x.fillText(title,M,M+10);
  if(sub){x.font="500 11.5px Inter, Arial, sans-serif";x.globalAlpha=.7;x.fillText(sub,M,M+30);x.globalAlpha=1}}
 const ox=M-L,oy=M+TH-T;
 const svgs=await Promise.all(ops.map(o=>o.t==="svg"?svgImage(o.e,o.r):null));
 ops.forEach((o,i)=>{
  x.save();x.globalAlpha=o.alpha;
  if(o.clip){x.beginPath();x.rect(o.clip.l+ox,o.clip.t+oy,o.clip.r-o.clip.l,o.clip.b-o.clip.t);x.clip()}
  if(o.t==="box"){const cs=o.cs,r=o.r,X=r.left+ox,Y=r.top+oy,rad=Math.min(px(cs.borderTopLeftRadius),r.width/2,r.height/2);
   const path=()=>{x.beginPath();if(rad&&x.roundRect)x.roundRect(X,Y,r.width,r.height,rad);else x.rect(X,Y,r.width,r.height)};
   const fill=solid(cs.backgroundColor)?cs.backgroundColor:(cs.backgroundImage!=="none"?firstColor(cs.backgroundImage):null);
   if(fill&&!(o.e===el&&!own)){x.fillStyle=fill;path();x.fill()}
   const bw=[px(cs.borderTopWidth),px(cs.borderRightWidth),px(cs.borderBottomWidth),px(cs.borderLeftWidth)],bc=[cs.borderTopColor,cs.borderRightColor,cs.borderBottomColor,cs.borderLeftColor];
   if(bw.every(v=>v===bw[0])&&bw[0]>0&&bc.every(c=>c===bc[0])&&solid(bc[0])&&cs.borderTopStyle!=="none"){x.strokeStyle=bc[0];x.lineWidth=bw[0];
    x.beginPath();const h=bw[0]/2;if(rad&&x.roundRect)x.roundRect(X+h,Y+h,r.width-bw[0],r.height-bw[0],Math.max(0,rad-h));else x.rect(X+h,Y+h,r.width-bw[0],r.height-bw[0]);x.stroke()}
   else{const sides=[[X,Y,r.width,bw[0]],[X+r.width-bw[1],Y,bw[1],r.height],[X,Y+r.height-bw[2],r.width,bw[2]],[X,Y,bw[3],r.height]];
    sides.forEach((sd,k)=>{if(bw[k]>0&&solid(bc[k])&&cs["border"+["Top","Right","Bottom","Left"][k]+"Style"]!=="none"){x.fillStyle=bc[k];x.fillRect(...sd)}})}}
  else if(o.t==="text"){const cs=o.cs;x.font=`${cs.fontStyle==="italic"?"italic ":""}${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;x.fillStyle=cs.color;
   if("letterSpacing"in x)x.letterSpacing=cs.letterSpacing==="normal"?"0px":cs.letterSpacing;
   const up=cs.textTransform==="uppercase",lo=cs.textTransform==="lowercase";
   for(const [w,r] of o.words){const t=up?w.toUpperCase():lo?w.toLowerCase():w;x.fillText(t,r.left+ox,r.top+oy+r.height/2+.5)}
   if(cs.textDecorationLine.includes("line-through"))for(const [,r] of o.words){x.fillRect(r.left+ox,r.top+oy+r.height/2,r.width,1)}}
  else if(o.t==="field"){const e=o.e,cs=o.cs,r=o.r;let t=e.tagName==="SELECT"?(e.options[e.selectedIndex]?.text||""):e.value;if(e.type==="checkbox"||e.type==="radio")t=e.checked?"✓":"";
   if(!t&&e.placeholder)t="";if(t){x.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;x.fillStyle=cs.color;x.beginPath();x.rect(r.left+ox,r.top+oy,r.width,r.height);x.clip();
    x.fillText(t,r.left+ox+px(cs.paddingLeft)+px(cs.borderLeftWidth),r.top+oy+r.height/2+.5)}}
  else if(o.t==="img"){try{x.drawImage(o.e,o.r.left+ox,o.r.top+oy,o.r.width,o.r.height)}catch(e){}}
  else if(o.t==="svg"&&svgs[i]){x.drawImage(svgs[i],o.r.left+ox,o.r.top+oy,o.r.width,o.r.height)}
  x.restore()});
 return new Promise((ok,no)=>{try{cv.toBlob(b=>b?ok(b):no(new Error("png")),"image/png")}catch(e){no(e)}})}

function toast(t){let el=document.getElementById("cimgToast");if(!el){el=document.createElement("div");el.id="cimgToast";el.className="ctoast";el.setAttribute("role","status");document.body.appendChild(el)}
 el.textContent=t;el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),3800)}
const txt=id=>{const e=id&&document.getElementById(id);return e?e.textContent.replace(/\s+/g," ").trim():""};

async function copy(btn){
 const el=document.getElementById(btn.dataset.cimg);if(!el||btn.disabled)return;
 const title=txt(btn.dataset.titleFrom)||btn.dataset.title||"Imagen",d=new Date();
 const ctx=[btn.dataset.sub||txt(btn.dataset.subFrom),`${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`].filter(Boolean).join(" · ");
 const lab=btn.querySelector("span")||btn,old=lab.textContent;btn.disabled=true;
 const blobP=render(el,title,ctx,btn.dataset.skip);
 const done=t=>{lab.textContent=t;btn.classList.add("did");setTimeout(()=>{lab.textContent=old;btn.classList.remove("did")},2200);btn.disabled=false};
 try{
  if(!navigator.clipboard||!navigator.clipboard.write||!window.ClipboardItem)throw new Error("noclip");
  await navigator.clipboard.write([new ClipboardItem({"image/png":blobP})]);   // the promise keeps the tap as the user gesture (Safari)
  done("¡Copiada!");toast("Copiada como imagen. Pégala donde quieras (Ctrl+V o mantener presionado › Pegar).");
 }catch(e){
  let b;try{b=await blobP}catch(_){toast("No se pudo armar la imagen.");btn.disabled=false;return}
  const name=title.replace(/[^\wáéíóúñÁÉÍÓÚÑ]+/g,"_").replace(/^_|_$/g,"").slice(0,50)+".png",file=new File([b],name,{type:"image/png"});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
   try{await navigator.share({files:[file]});done("Lista");return}catch(se){if(se&&se.name==="AbortError"){btn.disabled=false;return}}}
  const u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
  done("Descargada");toast(`Este navegador no deja copiar imágenes: se descargó ${name}.`);
 }}

document.addEventListener("click",e=>{const b=e.target.closest(".cimg[data-cimg]");if(b){e.preventDefault();copy(b)}});
new MutationObserver(dressAll).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",dressAll);else dressAll();
window.cimgRender=render; // for checks from the console
})();
