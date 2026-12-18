/* Estatus de nómina de conductores (ANF), the web version of "Excel_Status_Conductores_ANF_V4.2.xlsx".
   The three red tabs of the Excel (BBDD Conductores, BBDD Equipos, BBDD Trazabilidad) are uploaded as files,
   the nómina is typed or pasted, and every column of the "Estatus" sheet is recalculated here with the same
   rules as the Excel formulas (column letters in the comments). The download is the same workbook
   (plantilla.xlsx, the original without data) with the bases and the nómina filled in; Excel recalculates
   it on open. No libraries: xlsx files are read and written here (CSP). */
"use strict";
const $=id=>document.getElementById(id);
const STORE="nomina-v1",STORE_DB="nomina-bd-v1",CAP=3329;

/* ---------- helpers ---------- */
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const up=v=>String(v??"").toUpperCase();
const str=v=>v==null?"":String(v);
const r1=x=>Math.round(x*10*(1+Number.EPSILON))/10;            // Excel ROUND(x,1) for x >= 0
const f1=n=>typeof n==="number"?n.toLocaleString("es-CL",{minimumFractionDigits:1,maximumFractionDigits:1}):str(n);
const fN=n=>typeof n==="number"?n.toLocaleString("es-CL"):str(n);
const nowSerial=()=>(Date.now()-new Date().getTimezoneOffset()*6e4)/864e5+25569;   // Excel NOW()
const sDate=s=>new Date(Math.round((s-25569)*864e5/1000)*1000);                     // read with UTC getters
const p2=n=>String(n).padStart(2,"0");
const fTx=s=>{const d=sDate(s);return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth()+1)}/${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`};
const fDT=s=>{if(typeof s!=="number"||!(s>0))return "—";const d=sDate(s);return `${p2(d.getUTCDate())}-${p2(d.getUTCMonth()+1)}-${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`};
const nk=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");

/* ---------- zip (read + write) ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}})();
function unzip(buf){
 const b=new Uint8Array(buf),dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 let e=b.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw new Error("zip");
 const n=dv.getUint16(e+10,true),out=new Map(),dec=new TextDecoder();let p=dv.getUint32(e+16,true);
 for(let i=0;i<n;i++){
  if(dv.getUint32(p,true)!==0x02014b50)throw new Error("zip");
  const method=dv.getUint16(p+10,true),crc=dv.getUint32(p+16,true),cs=dv.getUint32(p+20,true),us=dv.getUint32(p+24,true),
   nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
  const name=dec.decode(b.subarray(p+46,p+46+nl)),start=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);
  out.set(name,{method,crc,cs,us,data:b.subarray(start,start+cs)});p+=46+nl+xl+cl;
 }
 return out;
}
const pipe=async(u8,stream)=>new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
async function inflate(ent){
 if(ent.method===0)return ent.data;
 if(ent.method!==8||!("DecompressionStream" in window))throw new Error("inflate");
 return pipe(ent.data,new DecompressionStream("deflate-raw"));
}
async function zipText(z,name){const e=z.get(name);return e?new TextDecoder().decode(await inflate(e)):null}
async function packEntry(text){
 const data=new TextEncoder().encode(text),crc=CRC(data);
 if("CompressionStream" in window){try{const c=await pipe(data,new CompressionStream("deflate-raw"));return{method:8,crc,cs:c.length,us:data.length,data:c}}catch(e){}}
 return{method:0,crc,cs:data.length,us:data.length,data};
}
function zipBlob(entries){   // entries: [name,{method,crc,cs,us,data}]
 const enc=new TextEncoder(),parts=[],cen=[];let off=0;
 const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
 for(const[name,e]of entries){const nb=enc.encode(name);
  const lh=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(e.method),...u16(0),...u16(0x21),...u32(e.crc),...u32(e.cs),...u32(e.us),...u16(nb.length),...u16(0)]);
  parts.push(lh,nb,e.data);
  cen.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(e.method),...u16(0),...u16(0x21),...u32(e.crc),...u32(e.cs),...u32(e.us),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);
  off+=lh.length+nb.length+e.data.length}
 const cl=cen.reduce((a,b)=>a+b.length,0);
 const end=new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(entries.length),...u16(entries.length),...u32(cl),...u32(off),...u16(0)]);
 return new Blob([...parts,...cen,end],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

/* ---------- reading the uploaded files ---------- */
const colIx=ref=>{let n=0;for(const ch of ref.replace(/\d+$/,""))n=n*26+ch.charCodeAt(0)-64;return n-1};
async function readXlsx(buf){
 const z=unzip(buf),P=new DOMParser(),X=t=>P.parseFromString(t,"application/xml");
 const wb=X(await zipText(z,"xl/workbook.xml")),rels=X(await zipText(z,"xl/_rels/workbook.xml.rels")||"<r/>");
 const target={};for(const r of rels.getElementsByTagName("Relationship"))target[r.getAttribute("Id")]=r.getAttribute("Target");
 const ssT=await zipText(z,"xl/sharedStrings.xml"),ss=[];
 if(ssT)for(const si of X(ssT).getElementsByTagName("si")){let s="";for(const t of si.getElementsByTagName("t"))if(t.parentNode.nodeName!=="rPh")s+=t.textContent;ss.push(s)}
 const sheets=[];
 for(const sh of wb.getElementsByTagName("sheet")){
  let t=target[sh.getAttribute("r:id")]||"";t=t.startsWith("/")?t.slice(1):"xl/"+t.replace(/^\.\//,"");
  const xml=await zipText(z,t);if(!xml)continue;
  const rows=[];
  for(const row of X(xml).getElementsByTagName("row")){
   const ri=+row.getAttribute("r")-1,arr=[];
   for(const c of row.getElementsByTagName("c")){
    const ty=c.getAttribute("t"),v=c.getElementsByTagName("v")[0];let val="";
    if(ty==="s")val=v?ss[+v.textContent]??"":"";
    else if(ty==="inlineStr"){const is=c.getElementsByTagName("is")[0];val=is?is.textContent:""}
    else if(ty==="str"||ty==="e")val=v?v.textContent:"";
    else if(ty==="b")val=v?v.textContent==="1":"";
    else if(v&&v.textContent!=="")val=Number(v.textContent);
    arr[colIx(c.getAttribute("r"))]=val;
   }
   rows[ri]=arr;
  }
  sheets.push({name:sh.getAttribute("name"),rows:Array.from(rows,r=>r||[])});
 }
 return sheets;
}
function readCsv(buf){
 let t;try{t=new TextDecoder("utf-8",{fatal:true}).decode(buf)}catch(e){t=new TextDecoder("windows-1252").decode(buf)}
 t=t.replace(/^﻿/,"");
 const first=t.split(/\r?\n/,1)[0],cnt=ch=>first.split(ch).length;
 const d=[";",",","\t"].sort((a,b)=>cnt(b)-cnt(a))[0];
 const rows=[];let row=[],f="",q=false;
 for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=ch}
  else if(ch==='"')q=true;
  else if(ch===d){row.push(f);f=""}
  else if(ch==="\n"||ch==="\r"){if(ch==="\r"&&t[i+1]==="\n")i++;row.push(f);rows.push(row);row=[];f=""}
  else f+=ch}
 if(f!==""||row.length){row.push(f);rows.push(row)}
 return[{name:"CSV",rows}];
}

/* The three databases, with the Excel's column order (the formulas use those letters). */
const DB={
 cond:{label:"BBDD Conductores",cols:["business_name","transportista","name","rut","licencia_expire_date","carnet_expire_date","hoja_de_vida_expire_date","status_licencia","status_carnet","status_hoja_de_vida","id"],need:[1,3,7,8,9],dates:[4,5,6],last:"K"},
 eq:{label:"BBDD Equipos",cols:["business_name","transportista","id","plate","name","poliza_expire_date","permiso_circulacion_expire_date","revision_tecnica_expire_date","soap_expire_date","status_poliza","status_permiso_circulacion","status_revision_tecnica","status_soap"],need:[1,3,4,9,10,11,12],dates:[5,6,7,8],last:"M"},
 traz:{label:"BBDD Trazabilidad",cols:["Patente","Transportista","Sucursal","Proveedor GPS","Fecha Última Transmisión","Estado"],need:[0,3,4,5],dates:[4],last:"F"}
};
const ALIAS={plate:["patente"],fechaultimatransmision:["ultimatransmision","fechaultimatx"]};
function toSerial(v){
 if(typeof v==="number"||v===""||v==null)return v??"";
 const s=String(v).trim();if(!s)return "";
 let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/),y,mo,d,h,mi,se;
 if(m){y=+m[1];mo=+m[2];d=+m[3];h=+(m[4]||0);mi=+(m[5]||0);se=+(m[6]||0)}
 else if((m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/))){d=+m[1];mo=+m[2];y=+m[3];h=+(m[4]||0);mi=+(m[5]||0);se=+(m[6]||0)}
 else return s;
 return Date.UTC(y,mo-1,d,h,mi,se)/864e5+25569;
}
function classify(sheet){
 for(let r=0;r<Math.min(10,sheet.rows.length);r++){
  const hdr=(sheet.rows[r]||[]).map(nk);
  for(const k of ["cond","eq","traz"]){
   const map=DB[k].cols.map(c=>{const key=nk(c);let i=hdr.indexOf(key);if(i<0)for(const a of ALIAS[key]||[]){i=hdr.indexOf(a);if(i>=0)break}return i});
   if(DB[k].need.every(i=>map[i]>=0))return{kind:k,hr:r,map};
  }
 }
 return null;
}
function extract(sheet,c){
 const D=DB[c.kind],out=[];
 for(let r=c.hr+1;r<sheet.rows.length;r++){
  const row=sheet.rows[r]||[];
  const a=D.cols.map((_,i)=>{let v=c.map[i]<0?"":row[c.map[i]];if(v==null)v="";if(typeof v==="boolean")v=v?"TRUE":"FALSE";return D.dates.includes(i)?toSerial(v):v});
  if(a.some(v=>v!==""))out.push(a);
 }
 return out;
}

/* ---------- state ---------- */
let st={tr:"",op:"",nom:[]},db={};
try{const s=JSON.parse(localStorage.getItem(STORE)||"null");if(s&&Array.isArray(s.nom))st=s}catch(e){}
try{db=JSON.parse(localStorage.getItem(STORE_DB)||"{}")||{}}catch(e){db={}}
function save(){
 const n=st.nom.slice();while(n.length&&n[n.length-1].every(v=>!v))n.pop();
 try{localStorage.setItem(STORE,JSON.stringify({tr:st.tr,op:st.op,nom:n}))}catch(e){}
}
function saveDb(){
 try{localStorage.setItem(STORE_DB,JSON.stringify(db));return true}
 catch(e){try{localStorage.removeItem(STORE_DB)}catch(_){}return false}
}

/* ---------- the calculation (sheet "Estatus") ---------- */
const STAT=[["Aprobado","OK"],["En Revision","En Revision"],["Solicitado","Solicitado"],["Rechazado","Rechazado"],["Vencido","Vencido"]];
function best(rows,col){   // G..Q: best status among the matching BBDD rows
 for(const[s,out]of STAT){const S=up(s);if(rows.some(r=>up(r[col])===S))return out}
 return "SIN CDO";
}
const nonEmpty=a=>a.filter(v=>v!=="").length,okCount=a=>a.filter(v=>up(v)==="OK").length;
const cumple=a=>okCount(a)===nonEmpty(a)?"CUMPLE":"NO CUMPLE";
const gpsKey=s=>up(String(s).trim().replace(/\s+/g," ")).replace(/Á/g,"A").replace(/É/g,"E").replace(/Í/g,"I").replace(/Ó/g,"O").replace(/Ú/g,"U").replace(/ /g,"").replace(/"/g,"");
function indexBy(rows,col){const m=new Map();for(const r of rows||[]){const k=up(r[col]);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m}

function compute(){
 const C=db.cond?.rows||[],E=db.eq?.rows||[],T=db.traz?.rows||[];
 const cBy=indexBy(C,3),eBy=indexBy(E,3),tBy=indexBy(T,0);
 const TR=st.tr||"",trU=up(TR),pass=v=>!TR||up(v)===trU;
 const now=nowSerial();
 const resolve=(k,m)=>{if(!k)return "";if(m.has(k))return k;const a=k.slice(0,4)+"-"+k.slice(-2);if(m.has(a))return a;const b=k.slice(0,2)+"-"+k.slice(-4);if(m.has(b))return b;return k};
 let last=st.nom.length;while(last&&st.nom[last-1].every(v=>!v))last--;
 last=Math.min(last,CAP);
 const rows=[];
 for(let i=0;i<last;i++){
  const[B,Cr,D,Ev,F]=st.nom[i].map(str);
  const o={B,C:Cr,D,E:Ev,F};
  o.AI=Cr===""?"":up(Cr.trim()).replace(/[.\- ]/g,"");
  o.AJ=D===""?"":up(D.trim()).replace(/[- ]/g,"");
  o.AK=Ev===""?"":up(Ev.trim()).replace(/[- ]/g,"");
  o.AL=resolve(o.AJ,eBy);o.AM=resolve(o.AK,eBy);o.AN=resolve(o.AJ,tBy);
  const cr=o.AI?(cBy.get(o.AI)||[]).filter(r=>pass(r[1])):[];
  const live=r=>pass(r[1])&&!/deleted/i.test(str(r[4]));
  const et=o.AL?(eBy.get(o.AL)||[]).filter(live):[],es=o.AM?(eBy.get(o.AM)||[]).filter(live):[];
  [o.G,o.H,o.I]=o.AI?[best(cr,7),best(cr,8),best(cr,9)]:["","",""];
  [o.J,o.K,o.L,o.M]=o.AL?[best(et,9),best(et,10),best(et,11),best(et,12)]:["","","",""];
  [o.N,o.O,o.P,o.Q]=o.AM?[best(es,9),best(es,10),best(es,11),best(es,12)]:["","","",""];
  o.W=o.AI?(cr.length?"SÍ":"NO"):"";o.X=o.AL?(et.length?"SÍ":"NO"):"";o.Y=o.AM?(es.length?"SÍ":"NO"):"";
  o.Z=o.AI?cumple([o.G,o.H,o.I]):"";o.AA=o.AL?cumple([o.J,o.K,o.L,o.M]):"";o.AB=o.AM?cumple([o.N,o.O,o.P,o.Q]):"";
  const tz=o.AJ?(tBy.get(o.AN)||[]):[];
  o.AC=o.AJ?(tz.length?"SÍ":"NO"):"";
  o.AD="";if(o.AJ)for(const r of tz)if(str(r[3])!=="")o.AD=str(r[3]);
  o.AE=(!o.AJ||o.AD==="")?"":(gpsKey(F)===gpsKey(o.AD)?"SÍ":"NO");
  o.AF=!o.AJ?"":o.AC==="NO"?"NO REGISTRADO":tz.some(r=>up(r[5])==="CONECTADA")?"CONECTADO":tz.some(r=>up(r[5])==="CAIDA")?"CAÍDO":"SIN INTEGRACIÓN";
  o.AG=o.AJ?tz.reduce((m,r)=>typeof r[4]==="number"&&r[4]>m?r[4]:m,0):"";
  o.AH=typeof o.AG==="number"&&o.AG!==0?Math.max(0,r1((now-o.AG)*24)):"";
  o.R=!o.AJ?"":o.AF==="NO REGISTRADO"?"SIN REGISTRO":o.AF==="SIN INTEGRACIÓN"?"SIN INTEGRACIÓN":"OK";
  o.S=!o.AJ?"":o.AF==="CONECTADO"?"OK":o.AF==="CAÍDO"?(o.AG>0?fTx(o.AG)+" Hrs":"CAÍDO"):"";
  const docs=[o.G,o.H,o.I,o.J,o.K,o.L,o.M,o.N,o.O,o.P,o.Q];
  o.T=o.AI?(okCount(docs)===nonEmpty(docs)?"HABILITADO":"NO HABILITADO"):"";
  o.U=o.AI?r1(okCount(docs)/nonEmpty(docs)*100):"";
  if(o.AI){const p=[],ok=v=>up(v)==="OK";
   if(o.W==="NO")p.push("Conductor sin registro en BBDD");
   if(o.W==="SÍ"){if(!ok(o.G))p.push("Licencia: "+o.G);if(!ok(o.H))p.push("Carnet: "+o.H);if(!ok(o.I))p.push("Hoja de vida: "+o.I)}
   if(o.X==="NO")p.push("Tracto sin registro en BBDD");
   if(o.X==="SÍ"){if(!ok(o.J))p.push("Tracto Póliza: "+o.J);if(!ok(o.K))p.push("Tracto Permiso Circulación: "+o.K);if(!ok(o.L))p.push("Tracto Revisión Técnica: "+o.L);if(!ok(o.M))p.push("Tracto Soap: "+o.M)}
   if(o.Y==="NO")p.push("Semirremolque sin registro en BBDD");
   if(o.Y==="SÍ"){if(!ok(o.N))p.push("Semirremolque Póliza: "+o.N);if(!ok(o.O))p.push("Semirremolque Permiso Circulación: "+o.O);if(!ok(o.P))p.push("Semirremolque Revisión Técnica: "+o.P);if(!ok(o.Q))p.push("Semirremolque Soap: "+o.Q)}
   if(o.R==="SIN REGISTRO")p.push("GPS: tracto sin registro en BBDD");else if(o.R==="SIN INTEGRACIÓN")p.push("GPS: sin integración");
   if(o.AF==="CAÍDO")p.push("GPS caído, últ. tx "+o.S);
   if(o.AE==="NO")p.push("Proveedor GPS en BBDD: "+o.AD);
   o.V=p.join("; ");
  }else o.V="";
  if(!o.AI)o.A="";
  else if(TR)o.A=TR;
  else{const all=cBy.get(o.AI)||[];o.A=all.length?str(all[0][1])+(all.length>1?` (+${all.length-1})`:""):"SIN REGISTRO"}
  rows.push(o);
 }
 return{rows,agg:aggregate(rows)};
}

/* ---------- the Dashboard (and the hidden "Listas" sheet) ---------- */
const DOCS=[["G","Conductor · Licencia"],["H","Conductor · Carnet"],["I","Conductor · Hoja de vida"],["J","Tracto · Póliza"],["K","Tracto · Permiso Circulación"],["L","Tracto · Revisión Técnica"],["M","Tracto · Soap"],["N","Semirremolque · Póliza"],["O","Semirremolque · Permiso Circulación"],["P","Semirremolque · Revisión Técnica"],["Q","Semirremolque · Soap"]];
const DST=["OK","Vencido","Rechazado","En Revision","Solicitado","SIN CDO"];
function aggregate(R){
 const cnt=(f,v)=>R.reduce((n,o)=>n+(up(o[f])===up(v)?1:0),0),cntNE=f=>R.reduce((n,o)=>n+(o[f]!==""?1:0),0);
 const pct=(a,b)=>b?r1(a/b*100):0;
 const a={};
 a.n=cntNE("AI");a.hab=cnt("T","HABILITADO");a.noh=cnt("T","NO HABILITADO");a.pHab=pct(a.hab,a.n);
 a.sinReg=cnt("W","NO")+cnt("X","NO")+cnt("Y","NO");
 a.docs=DOCS.map(([f,lab])=>{const c=DST.map(s=>cnt(f,s)),tot=c.reduce((x,y)=>x+y,0);return{lab,c,tot,p:pct(c[0],tot)}});
 const sumc=i=>a.docs.reduce((n,d)=>n+d.c[i],0);
 a.dOk=sumc(0);a.dVen=sumc(1);a.dRech=sumc(2);a.dRev=sumc(3)+sumc(4);a.dSin=sumc(5);
 a.con=cnt("AF","CONECTADO");a.pCon=pct(a.con,cntNE("AJ"));a.caid=cnt("AF","CAÍDO");a.sinInt=cnt("AF","SIN INTEGRACIÓN")+cnt("AF","NO REGISTRADO");
 a.oldest=R.reduce((m,o)=>typeof o.AG==="number"&&o.AG>0&&(m===0||o.AG<m)?o.AG:m,0);
 const comp=(lab,f,w)=>{const c=cnt(f,"CUMPLE"),n=cnt(f,"NO CUMPLE");return{lab,c,n,t:c+n,p:pct(c,c+n),s:w?cnt(w,"NO"):"—"}};
 a.comp=[comp("CDO Conductor","Z","W"),comp("CDO Tracto","AA","X"),comp("CDO Semirremolque","AB","Y")];
 a.gen={lab:"ESTADO GENERAL",c:a.hab,n:a.noh,t:a.hab+a.noh,p:pct(a.hab,a.hab+a.noh),s:"—"};
 // Ranking of GPS providers: every provider of the nómina (the Excel lists only the first 20).
 const prov=[],seen=new Set();
 for(const o of R){if(o.F===""||o.AI==="")continue;const k=up(o.F);if(!seen.has(k)){seen.add(k);prov.push(o.F)}}
 a.rank=prov.map((name,k)=>{
  const P=up(name),mine=R.filter(o=>up(o.F)===P),tr=mine.filter(o=>o.AJ!=="");
  const D=tr.length,Ec=mine.filter(o=>o.AF==="CONECTADO").length,Fc=mine.filter(o=>o.AF==="CAÍDO").length,
   G=mine.filter(o=>o.AF==="SIN INTEGRACIÓN"||o.AF==="NO REGISTRADO").length,H=D?r1(Ec/D*100):0,
   I=mine.length?r1(mine.filter(o=>o.T==="HABILITADO").length/mine.length*100):0,
   hs=mine.filter(o=>typeof o.AH==="number"&&o.AH>=0).map(o=>o.AH),J=hs.length?hs.reduce((x,y)=>x+y,0)/hs.length:"";
  return{name,D,E:Ec,F:Fc,G,H,I,J,K:r1(H)*1e8+D*1000+(100-(k+1))};
 }).sort((x,y)=>y.K-x.K);
 a.noList=R.filter(o=>o.T==="NO HABILITADO");
 return a;
}

/* ---------- colours (the Excel's conditional formats) ---------- */
function cls(v){
 const u=up(v);
 if(u==="APROBADO"||u==="OK"||u==="HABILITADO"||u==="CUMPLE")return "ok";
 if(u==="VENCIDO")return "ven";
 if(u==="SIN CDO"||u==="RECHAZADO"||u==="NO HABILITADO"||u==="NO CUMPLE"||u==="SIN REGISTRO")return "bad";
 if(u==="SOLICITADO"||u==="SIN INTEGRACIÓN")return "sol";
 if(u==="EN REVISION")return "rev";
 return "";
}
const clsPct=v=>typeof v==="number"?(v>=100?"ok":"bad"):"";

/* ---------- nómina grid ---------- */
const nomB=$("nomB");
function padRows(){const want=Math.min(CAP,Math.max(10,lastFilled()+3));while(st.nom.length<want)st.nom.push(["","","","",""])}
function lastFilled(){let l=st.nom.length;while(l&&st.nom[l-1].every(v=>!v))l--;return l}
function rowHtml(i){
 const v=st.nom[i];
 return `<tr data-r="${i}"><td class="ix">${i+1}</td>${[0,1,2,3,4].map(c=>`<td><input type="text" data-c="${c}" value="${esc(v[c])}" aria-label="${["Conductor","RUT","Patente tracto","Patente acoplado","Proveedor GPS"][c]} fila ${i+1}" autocomplete="off" spellcheck="false"></td>`).join("")}<td class="o"></td><td class="o"></td><td class="o"></td><td class="o"></td><td class="o w"></td></tr>`;
}
function renderNom(){padRows();nomB.innerHTML=st.nom.map((_,i)=>rowHtml(i)).join("")}
function growRows(){const have=nomB.rows.length;padRows();if(st.nom.length>have)nomB.insertAdjacentHTML("beforeend",st.nom.slice(have).map((_,k)=>rowHtml(have+k)).join(""))}

nomB.addEventListener("input",e=>{
 const inp=e.target;if(!inp.matches("input"))return;
 const r=+inp.closest("tr").dataset.r,c=+inp.dataset.c;st.nom[r][c]=inp.value;growRows();schedule();
});
// Pasting several cells from Excel fills the grid from that cell on, like the Excel's "Nomina" sheet.
nomB.addEventListener("paste",e=>{
 const inp=e.target;if(!inp.matches("input"))return;
 const t=(e.clipboardData||window.clipboardData).getData("text");
 if(!/[\t\n]/.test(t.replace(/\r?\n$/,"")))return;
 e.preventDefault();
 const r0=+inp.closest("tr").dataset.r,c0=+inp.dataset.c;
 putRows(parseTsv(t),r0,c0);
});
function parseTsv(t){return t.replace(/\r/g,"").replace(/\n+$/,"").split("\n").map(l=>l.split("\t").map(s=>s.trim()))}
function putRows(lines,r0,c0){
 let cut=0;
 lines.forEach((cells,k)=>{const r=r0+k;if(r>=CAP){cut++;return}
  while(st.nom.length<=r)st.nom.push(["","","","",""]);
  cells.forEach((v,j)=>{if(c0+j<5)st.nom[r][c0+j]=v})});
 renderNom();schedule(0);
 $("nCount").dataset.warn=cut?`Se cargaron hasta ${fN(CAP)} conductores (capacidad del Excel); ${cut} filas quedaron fuera.`:"";
}

/* ---------- rendering ---------- */
let res={rows:[],agg:aggregate([])};
let tm=0;function schedule(ms=150){clearTimeout(tm);tm=setTimeout(update,ms)}
function update(){
 res=compute();save();
 paintNom();paintDash();paintSt();
}
function paintNom(){
 const R=res.rows,dupSets=[1,2,3].map(c=>{const m=new Map();st.nom.forEach(v=>{const k=up(v[c]);if(k)m.set(k,(m.get(k)||0)+1)});return m});
 for(const tr of nomB.rows){
  const i=+tr.dataset.r,o=R[i],cells=tr.cells,v=st.nom[i];
  [1,2,3].forEach((c,j)=>cells[c+1].firstChild.classList.toggle("dup",!!v[c]&&dupSets[j].get(up(v[c]))>1));
  const show=o&&o.C!=="";
  const put=(td,val,cl)=>{td.textContent=val;td.className="o"+(td.classList.contains("w")?" w":"")+(cl?" "+cl:"")};
  put(cells[6],show?o.T:"",show?cls(o.T):"");
  put(cells[7],show?f1(o.U):"",show?clsPct(o.U):"");
  put(cells[8],show?o.R:"",show?cls(o.R):"");
  put(cells[9],show?o.S:"",show&&o.S!==""?(up(o.S)==="OK"?"ok":"ven"):"");
  cells[10].textContent=show?o.V:"";cells[10].className="o w";
 }
 const n=res.agg.n,w=$("nCount").dataset.warn||"";
 $("nCount").textContent=(n?`${fN(n)} conductor${n===1?"":"es"} en la nómina (capacidad ${fN(CAP)}).`:"La nómina está vacía.")+(w?" "+w:"");
}
/* ---------- what each thing is (the «i» buttons) ---------- */
const INFO={
 bases:["Bases de datos","Las tres bases del control documental (CDO), tal como salen del sistema: Conductores (licencia, carnet y hoja de vida), Equipos (póliza, permiso de circulación, revisión técnica y SOAP de tractos y semirremolques) y Trazabilidad (estado del GPS de cada tracto). Quedan guardadas en este equipo; no se envían a ningún lado."],
 datos:["Datos","Transportista: si eliges uno, cada conductor y equipo se valida solo contra los registros de esa empresa; vacío toma el mejor estado entre todas. Operación: solo cambia el título del Dashboard y del Estatus."],
 nomina:["Nómina","Los conductores a revisar, con su RUT, patentes y proveedor GPS. Se pega desde Excel en la primera celda. Las columnas grises se calculan solas: estado general, % de documentos aprobados, integración GPS, trazabilidad y observaciones. Naranjo = RUT o patente repetida."],
 dash:["Dashboard de cumplimiento","Resume la nómina contra las bases. Un conductor está habilitado cuando todos sus documentos y los de su tracto y semirremolque están Aprobados. La meta es 100 %: verde cumple, rojo no cumple. La barrita bajo cada número muestra su porcentaje y la raya marca la meta."],
 n:["Conductores en nómina","Conductores de la nómina que tienen RUT. Es el total sobre el que se calculan los porcentajes de conductores."],
 pHab:["% Habilitados","Habilitados ÷ conductores en nómina. Meta: 100 %. Verde solo si todos están habilitados."],
 hab:["Habilitados","Conductores con todos sus documentos (y los de su tracto y semirremolque) en estado Aprobado."],
 noh:["No habilitados","Conductores con al menos un documento que no está aprobado (vencido, rechazado, en revisión, solicitado o sin CDO) o que no aparecen en la BBDD. El motivo de cada uno está en la última tabla."],
 sinReg:["Sin registro en BBDD","Conductores, tractos y semirremolques de la nómina que no se encontraron en las bases. Cada uno suma 1, así que un conductor puede sumar hasta 3."],
 dOk:["Docs aprobados","Documentos en estado Aprobado. Cada conductor tiene 11: 3 suyos, 4 del tracto y 4 del semirremolque. El % es sobre todos los documentos revisados."],
 dVen:["Docs vencidos","Documentos cuya fecha de vigencia ya pasó. % sobre todos los documentos revisados."],
 dSin:["Docs sin CDO","Documentos que no tienen ningún registro en la BBDD (no se han cargado al control documental). % sobre todos los documentos revisados."],
 dRech:["Docs rechazados","Documentos cargados pero rechazados en la revisión. % sobre todos los documentos revisados."],
 dRev:["Docs en revisión / solicitados","Documentos que todavía no se aprueban: en revisión o solicitados. % sobre todos los documentos revisados."],
 con:["GPS conectados","Tractos cuyo GPS aparece Conectado en la BBDD de Trazabilidad. % sobre los tractos de la nómina."],
 pCon:["% Conectividad GPS","GPS conectados ÷ tractos de la nómina. Meta: 100 %."],
 caid:["GPS caídos","Tractos con GPS integrado pero sin transmitir. En el Estatus se ve la hora de su última transmisión. % sobre los tractos de la nómina."],
 sinInt:["Sin integración / sin registro","Tractos cuyo GPS no está integrado o que no aparecen en la BBDD de Trazabilidad. % sobre los tractos de la nómina."],
 old:["Transmisión más antigua","La última transmisión más vieja entre los tractos de la nómina: el GPS que lleva más tiempo sin reportar."],
 comp:["Cumplimiento por componente","Para el conductor, el tracto y el semirremolque: cumple cuando todos sus documentos están aprobados. % Cumple = cumple ÷ total. Sin registro = no se encontró en la BBDD. La última fila es el estado general (habilitados). Las barras muestran el mismo % con la raya de la meta de 100 %."],
 docs:["Estado por documento","Cada uno de los 11 documentos con cuántos conductores lo tienen en cada estado, el total y el % aprobado (meta 100 %)."],
 rank:["Ranking de proveedores GPS","Los proveedores GPS de la nómina ordenados por % de tractos conectados (desempate por cantidad de tractos). % Habilitados = conductores habilitados de ese proveedor. Hrs prom. sin tx = horas promedio desde la última transmisión. Las barras muestran la conectividad con la raya de la meta de 100 %."],
 gen:["Estado general","Conductores habilitados y no habilitados, con su porcentaje. El centro muestra el % habilitados; la meta es 100 %."],
 dbars:["Documentos por estado","Una barra por documento, dividida por estado con el % de cada parte escrito dentro. A la derecha, el % aprobado con el color de la meta (100 %)."],
 no:["Conductores no habilitados","Todos los conductores no habilitados, con el estado de cada componente, su % de documentos aprobados y el motivo. El detalle completo de todos está en Estatus."],
 estatus:["Estatus","La hoja Estatus del Excel: una fila por conductor con el estado de cada documento del conductor, del tracto y del semirremolque, el GPS, el estado general, el % de documentos aprobados y las observaciones. Colores: verde aprobado, amarillo vencido o solicitado, morado en revisión, rojo rechazado o sin CDO."]
};
const ib=(k,l)=>`<button class="inf" type="button" data-i="${k}" aria-label="Qué es: ${esc(l)}">i</button>`;
const tip=$("tip");let tipBtn=null;
function openTip(b){
 const d=INFO[b.dataset.i];if(!d)return;
 if(tipBtn===b){closeTip();return}
 if(tipBtn)tipBtn.setAttribute("aria-expanded","false");
 tipBtn=b;b.setAttribute("aria-expanded","true");
 $("tipH").textContent=d[0];$("tipP").textContent=d[1];
 tip.classList.remove("on");tip.style.left="0px";tip.style.top="0px";
 const r=b.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 let x=Math.min(Math.max(12,r.left-18),innerWidth-w-12),y=r.bottom+10;
 if(y+h>innerHeight-12)y=Math.max(12,r.top-h-10);
 tip.style.left=x+"px";tip.style.top=y+"px";
 requestAnimationFrame(()=>{if(tipBtn===b)tip.classList.add("on")});
}
function closeTip(){if(!tipBtn)return;tipBtn.setAttribute("aria-expanded","false");tipBtn=null;tip.classList.remove("on")}
$("tipX").addEventListener("click",()=>{const b=tipBtn;closeTip();if(b)b.focus()});
document.addEventListener("click",e=>{const b=e.target.closest(".inf");if(b){openTip(b);return}if(tipBtn&&!tip.contains(e.target))closeTip()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&tipBtn){const b=tipBtn;closeTip();b.focus()}});
addEventListener("scroll",closeTip,{passive:true});

/* ---------- copy a table as an image ---------- */
// Each table is drawn on a canvas from its own layout and computed colours (so it looks like the page, with the
// ✔ ✖ ⚠ symbols), whole even if part of it is scrolled out of view, and put on the clipboard as a PNG to paste
// elsewhere. Where the browser can't copy images it is shared or downloaded instead.
const CIMG_SVG='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>';
const cimg=(id,title)=>`<button class="cimg" type="button" data-tbl="${id}" data-title="${esc(title)}" aria-label="Copiar la tabla ${esc(title)} como imagen">${CIMG_SVG}<span>Copiar imagen</span></button>`;
const cssContent=c=>{if(!c||c==="none"||c==="normal")return "";const m=c.match(/^"(.*)"$/s);return m?m[1].replace(/\\(.)/g,"$1"):""};
const solid=c=>!!c&&c!=="transparent"&&!/^rgba\([^,]+,[^,]+,[^,]+,\s*0(\.0+)?\)$/.test(c)&&!/\/\s*0(\.0+)?\)$/.test(c);
function tableImage(table,title){
 const tr0=table.getBoundingClientRect(),cardBg=getComputedStyle(table.closest(".card")||document.body).backgroundColor;
 // the nómina grid has many empty rows to type in: only rows with data go in the image
 const keep=tr=>!(table.id==="tNom"&&tr.parentNode.tagName==="TBODY"&&[...tr.querySelectorAll("input")].every(i=>!i.value.trim()));
 const rows=[...table.rows].filter(keep);
 const W=Math.ceil(tr0.width),TH=title?40:0,H=Math.ceil(rows.reduce((h,r)=>h+r.getBoundingClientRect().height,0))+TH+8;
 // browsers refuse canvases over ~32k px a side or ~250 M px: very long tables are drawn smaller instead of failing
 const S=Math.min(2,30000/H,30000/W,Math.sqrt(2.4e8/(W*H)));
 const cv=document.createElement("canvas");cv.width=Math.ceil(W*S);cv.height=Math.ceil(H*S);
 const x=cv.getContext("2d");x.scale(S,S);x.fillStyle=solid(cardBg)?cardBg:"#fff";x.fillRect(0,0,W,H);x.textBaseline="middle";
 if(title){const ts=getComputedStyle(document.body);x.fillStyle=ts.color;x.font=`700 17px Outfit, Arial, sans-serif`;x.fillText(title,4,17);
  x.font=`500 11.5px Inter, Arial, sans-serif`;x.fillStyle=getComputedStyle(document.querySelector(".hint")||document.body).color;
  const d=new Date(),op=st.op.trim();x.fillText(`${op?"Operación "+op.toUpperCase()+" · ":""}${st.tr?"Transportista "+st.tr+" · ":""}${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`,4,33)}
 let y=TH;
 for(const tr of rows){
  const rr=tr.getBoundingClientRect(),rowBg=getComputedStyle(tr).backgroundColor;
  for(const c of tr.cells){
   const r=c.getBoundingClientRect(),cs=getComputedStyle(c),cx=r.left-tr0.left,cw=r.width,ch=rr.height;
   const inp=c.querySelector("input"),is=inp&&getComputedStyle(inp);
   const bg=inp&&solid(is.backgroundColor)?is.backgroundColor:solid(cs.backgroundColor)?cs.backgroundColor:solid(rowBg)?rowBg:null;
   if(bg){x.fillStyle=bg;x.fillRect(cx,y,cw,ch)}
   x.fillStyle=cs.borderTopColor;x.fillRect(cx,y,cw,.75);
   if(parseFloat(cs.borderRightWidth)>0){x.fillStyle=cs.borderRightColor;x.fillRect(cx+cw-.75,y,.75,ch)}
   const txt=(cssContent(getComputedStyle(c,"::before").content)+(inp?inp.value:c.textContent)).replace(/[ \t\n\r]+/g," ").trim();
   if(!txt)continue;
   const src=inp?is:cs;x.font=`${src.fontStyle==="italic"?"italic ":""}${src.fontWeight} ${src.fontSize} ${src.fontFamily}`;x.fillStyle=src.color;
   const pl=parseFloat(cs.paddingLeft)+(inp?parseFloat(is.paddingLeft):0),pr=parseFloat(cs.paddingRight),avail=Math.max(4,cw-pl-pr),fs=parseFloat(src.fontSize);
   // wrap where the page wraps (observaciones, motivo, headers); one line with "…" elsewhere
   let lines=[];
   if(cs.whiteSpace!=="nowrap"&&x.measureText(txt).width>avail){let cur="";for(const w of txt.split(" ")){const t=cur?cur+" "+w:w;if(cur&&x.measureText(t).width>avail){lines.push(cur);cur=w}else cur=t}if(cur)lines.push(cur)}
   else{let t=txt;if(x.measureText(t).width>avail){while(t.length>1&&x.measureText(t+"…").width>avail)t=t.slice(0,-1);t+="…"}lines=[t]}
   const lh=fs*1.25,maxL=Math.max(1,Math.floor((ch-4)/lh));lines=lines.slice(0,maxL);
   const al=cs.textAlign,ax=al==="center"?cx+pl+avail/2:al==="right"||al==="end"?cx+cw-pr:cx+pl;x.textAlign=al==="center"?"center":al==="right"||al==="end"?"right":"left";
   x.save();x.beginPath();x.rect(cx,y,cw,ch);x.clip();
   lines.forEach((l,k)=>x.fillText(l,ax,y+ch/2+(k-(lines.length-1)/2)*lh+.5));x.restore();
  }
  y+=rr.height;
 }
 x.textAlign="left";x.strokeStyle=getComputedStyle(table.closest(".tw")||table).borderTopColor;x.lineWidth=1;x.strokeRect(.5,TH+.5,W-1,y-TH-1);
 return new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error("png")),"image/png"));
}
const toast=t=>{let el=$("toast");if(!el){el=document.createElement("div");el.id="toast";el.className="toast";el.setAttribute("role","status");document.body.appendChild(el)}
 el.textContent=t;el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),3800)};
async function copyTable(btn){
 const table=$(btn.dataset.tbl);if(!table||btn.disabled)return;
 const title=btn.dataset.title||"Tabla",lab=btn.querySelector("span"),old=lab.textContent;btn.disabled=true;
 let blobP;try{blobP=tableImage(table,title)}catch(e){toast("No se pudo armar la imagen de la tabla.");btn.disabled=false;return}
 const done=t=>{lab.textContent=t;btn.classList.add("did");setTimeout(()=>{lab.textContent=old;btn.classList.remove("did")},2200);btn.disabled=false};
 try{
  if(!navigator.clipboard||!navigator.clipboard.write||!window.ClipboardItem)throw new Error("noclip");
  await navigator.clipboard.write([new ClipboardItem({"image/png":blobP})]);   // the promise keeps the tap as the user gesture (Safari)
  done("¡Copiada!");toast("Tabla copiada como imagen. Pégala donde quieras (Ctrl+V o mantener presionado › Pegar).");
 }catch(e){
  let b;try{b=await blobP}catch(_){toast("No se pudo armar la imagen de la tabla.");btn.disabled=false;return}
  const name=title.replace(/[^\wáéíóúñÁÉÍÓÚÑ]+/g,"_").replace(/^_|_$/g,"").slice(0,50)+".png",file=new File([b],name,{type:"image/png"});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
   try{await navigator.share({files:[file]});done("Lista");return}catch(se){if(se&&se.name==="AbortError"){btn.disabled=false;return}}}
  const u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
  done("Descargada");toast(`Este navegador no deja copiar imágenes: se descargó ${name}.`);
 }
}
document.addEventListener("click",e=>{const b=e.target.closest(".cimg");if(b)copyTable(b)});

/* ---------- dashboard ---------- */
const pc=v=>typeof v==="number"&&isFinite(v)?f1(v)+" %":"—";
const pOf=(x,t)=>t?x/t*100:null;
// key, label, value text, colour, note, status class (ok/bad), meter [percent, goal]
const tile=(k,lab,val,c,sub,st,m)=>`<div class="tile ${c}"><small><span title="${esc(lab)}">${esc(lab)}</span>${ib(k,lab)}</small><div class="tv ${st||""}"><b>${val}</b>${m?`<i class="mt" aria-hidden="true"><i style="width:${m[0]==null?0:Math.min(100,Math.max(0,m[0])).toFixed(1)}%"></i>${m[1]!=null?`<u style="left:${m[1]}%"></u>`:""}</i>`:""}<span>${sub||"&nbsp;"}</span></div></div>`;
const COLS=["#2E9E5B","#E0A100","#C0392B","#8E7CC3","#F2C94C","#9C0006"];
const GOAL_C={ok:"#2E9E5B",bad:"#C0392B","":"var(--line)"};
// horizontal percentage bars with the 100 % goal line
const pbars=rows=>`<div class="pb2">${rows.map(([lab,p,sub],i)=>{const c=p==null?"":clsPct(p);return `<div class="r"><span class="n" title="${esc(lab)}">${esc(lab)}</span><span class="trk"><span class="fill" style="width:${p==null?0:Math.min(100,p).toFixed(1)}%;background:${GOAL_C[c]};animation-delay:${i*50}ms"></span><u style="left:100%"></u></span><span class="v"><em class="pill ${c}">${pc(p)}</em>${sub?`<small>${sub}</small>`:""}</span></div>`}).join("")}</div>`;
function donut(parts,center,sub){
 const tot=parts.reduce((s,p)=>s+p[1],0),R0=52,cx=74;let off=0,arcs="",labs="";
 if(tot)parts.forEach(p=>{if(!(p[1]>0))return;const v=p[1]/tot*100;
  arcs+=`<circle r="${R0}" cx="${cx}" cy="${cx}" fill="none" stroke="${p[2]}" stroke-width="22" pathLength="100" stroke-dasharray="${v.toFixed(3)} ${(100-v).toFixed(3)}" stroke-dashoffset="${(-off).toFixed(3)}" transform="rotate(-90 ${cx} ${cx})"/>`;
  if(v>=6){const a=(off+v/2)/100*2*Math.PI-Math.PI/2;labs+=`<text class="dp" x="${(cx+R0*Math.cos(a)).toFixed(1)}" y="${(cx+R0*Math.sin(a)+3.5).toFixed(1)}">${Math.round(v)}%</text>`}
  off+=v});
 if(!arcs)arcs=`<circle r="${R0}" cx="${cx}" cy="${cx}" fill="none" stroke="var(--line)" stroke-width="22"/>`;
 return `<div class="donut"><svg viewBox="0 0 148 148" role="img" aria-label="Habilitados y no habilitados">${arcs}${labs}<text class="dc1" x="${cx}" y="${cx+4}">${esc(center)}</text><text class="dc2" x="${cx}" y="${cx+19}">${esc(sub)}</text></svg>
  <div class="lgs">${parts.map((p,i)=>{const v=tot?p[1]/tot*100:null;return `<div class="lg"><i style="background:${p[2]}"></i><span class="nm">${esc(p[0])}</span><b>${fN(p[1])}</b><em>${pc(v)}</em><span class="pb"><span style="width:${v==null?0:v.toFixed(1)}%;background:${p[2]};animation-delay:${i*60}ms"></span></span></div>`}).join("")}</div></div>`;
}
function paintDash(){
 const a=res.agg,op=st.op.trim();
 $("s4t").textContent="Dashboard de Cumplimiento — "+(op?"Operación "+op.toUpperCase():"Nómina de Conductores");
 const miss=["cond","eq","traz"].filter(k=>!db[k]).map(k=>DB[k].label);
 let h=miss.length?`<p class="err">Faltan bases: ${miss.join(", ")}. Sin ellas los documentos salen "SIN CDO" o "SIN REGISTRO".</p>`:"";
 const dTot=a.docs.reduce((s,d)=>s+d.tot,0),tr=res.rows.filter(o=>o.AJ!=="").length;
 const okc=p=>a.n?clsPct(p):"";
 h+=`<div class="goals"><span>Meta:</span><span><b>100 %</b> habilitados, documentos aprobados y GPS conectados</span><span>verde cumple · rojo no cumple</span></div>`;
 h+=`<div class="tiles">${tile("n","Conductores en nómina",fN(a.n),"",`${fN(dTot)} documentos revisados`)}${tile("pHab","% Habilitados",pc(a.n?a.pHab:null),"",`${fN(a.hab)} de ${fN(a.n)} · meta 100 %`,okc(a.pHab),[a.n?a.pHab:null,null])}${tile("hab","Habilitados",fN(a.hab),"g",`${pc(pOf(a.hab,a.n))} de la nómina`,"",[pOf(a.hab,a.n)])}${tile("noh","No habilitados",fN(a.noh),"r",`${pc(pOf(a.noh,a.n))} de la nómina`,"",[pOf(a.noh,a.n)])}${tile("sinReg","Sin registro en BBDD",fN(a.sinReg),"k","conductores + tractos + semirr.")}</div>`;
 const dp=x=>[pOf(x,dTot)],ds=x=>`${pc(pOf(x,dTot))} de ${fN(dTot)} docs`;
 h+=`<div class="tiles">${tile("dOk","Docs aprobados",fN(a.dOk),"g",ds(a.dOk)+" · meta 100 %","",[pOf(a.dOk,dTot),null])}${tile("dVen","Docs vencidos",fN(a.dVen),"y",ds(a.dVen),"",dp(a.dVen))}${tile("dSin","Docs sin CDO",fN(a.dSin),"r",ds(a.dSin),"",dp(a.dSin))}${tile("dRech","Docs rechazados",fN(a.dRech),"r",ds(a.dRech),"",dp(a.dRech))}${tile("dRev","Docs en revisión / solicitados",fN(a.dRev),"p",ds(a.dRev),"",dp(a.dRev))}</div>`;
 const ts=x=>`${pc(pOf(x,tr))} de ${fN(tr)} tractos`;
 h+=`<div class="tiles">${tile("con","GPS conectados",fN(a.con),"g",ts(a.con),"",[pOf(a.con,tr)])}${tile("pCon","% Conectividad GPS",pc(tr?a.pCon:null),"",`${fN(a.con)} de ${fN(tr)} · meta 100 %`,tr?clsPct(a.pCon):"",[tr?a.pCon:null,null])}${tile("caid","GPS caídos",fN(a.caid),"y",ts(a.caid),"",[pOf(a.caid,tr)])}${tile("sinInt","Sin integración / sin registro",fN(a.sinInt),"o",ts(a.sinInt),"",[pOf(a.sinInt,tr)])}${tile("old","Transmisión más antigua",fDT(a.oldest),"k","el GPS que lleva más sin reportar","",null).replace("<b>","<b class=\"sm\">")}</div>`;
 const comp=[...a.comp,a.gen].map((c,i)=>`<tr${i===3?' class="gr"':""}><td class="b">${esc(c.lab)}</td><td class="c">${fN(c.c)}</td><td class="c">${fN(c.n)}</td><td class="c">${fN(c.t)}</td><td class="c ${c.t?clsPct(c.p):""}">${f1(c.p)} %</td><td class="c">${fN(c.s)}</td></tr>`).join("");
 const docs=a.docs.map(d=>`<tr><td>${esc(d.lab)}</td>${d.c.map(x=>`<td class="c">${fN(x)}</td>`).join("")}<td class="c">${fN(d.tot)}</td><td class="c ${d.tot?clsPct(d.p):""}">${f1(d.p)} %</td></tr>`).join("");
 const rank=a.rank.map((p,i)=>`<tr><td>${i+1}°&nbsp;&nbsp; ${esc(p.name)}</td><td class="c">${fN(p.D)}</td><td class="c">${fN(p.E)}</td><td class="c">${fN(p.F)}</td><td class="c">${fN(p.G)}</td><td class="c ${clsPct(p.H)}">${f1(p.H)} %</td><td class="c ${clsPct(p.I)}">${f1(p.I)} %</td><td class="c">${p.J===""?"":f1(p.J)}</td></tr>`).join("")||`<tr><td colspan="8" class="c">Sin proveedores GPS en la nómina.</td></tr>`;
 const bars=a.docs.map((d,k)=>`<div class="r"><span class="n" title="${esc(d.lab)}">${esc(d.lab)}</span><span class="trk"><span class="bk" style="animation-delay:${k*40}ms">${d.c.map((x,i)=>{if(!x)return "";const w=x/(d.tot||1)*100;return `<span style="width:${w.toFixed(2)}%;background:${COLS[i]}" title="${i===0?"Aprobado":DST[i]}: ${fN(x)} (${f1(w)} %)">${w>=12?Math.round(w)+"%":""}</span>`}).join("")}</span></span><span class="v"><em class="pill ${d.tot?clsPct(d.p):""}">${d.tot?f1(d.p)+" %":"—"}</em></span></div>`).join("");
 const H3=(t,k,tb)=>`<h3 class="sub">${t}${ib(k,t)}${tb?cimg(tb,t):""}</h3>`;
 const B=(t,k,body,cl,tb)=>`<div class="blk${cl?" "+cl:""}">${H3(t,k,tb)}${body}</div>`;
 const compT=`<div class="tw"><table class="t" id="tComp"><thead><tr><th class="l">Componente</th><th>Cumple</th><th>No cumple</th><th>Total</th><th>% Cumple</th><th>Sin registro en BBDD</th></tr></thead><tbody>${comp}</tbody></table></div>
  <div class="chart" style="margin-top:10px;flex:none">${pbars([...a.comp,a.gen].map(c=>[c.lab==="ESTADO GENERAL"?"Estado general":c.lab,c.t?c.p:null,`${fN(c.c)} de ${fN(c.t)}`]))}<div class="leg" style="margin-top:8px"><span>┆ meta 100 %</span><span>verde cumple · rojo no cumple · — sin datos</span></div></div>`;
 // row 1: compliance by component | overall status
 h+=`<div class="drow">${B("Cumplimiento por componente","comp",compT,"","tComp")}${B("Estado general","gen",`<div class="chart">${donut([["Habilitado",a.hab,"#2E9E5B"],["No habilitado",a.noh,"#C0392B"]],a.hab+a.noh?pc(a.pHab):"—","habilitados")}</div>`)}</div>`;
 // row 2: the 11 documents as a table | the same as bars
 h+=`<div class="drow">${B("Estado por documento (según BBDD)","docs",`<div class="tw"><table class="t" id="tDocs"><thead><tr><th class="l">Documento</th><th>Aprobado</th><th>Vencido</th><th>Rechazado</th><th>En Revision</th><th>Solicitado</th><th>SIN CDO</th><th>Total</th><th>% Aprobado</th></tr></thead><tbody>${docs}</tbody></table></div>`,"","tDocs")}${B("Documentos por estado","dbars",`<div class="chart"><div class="leg">${DST.map((s,i)=>{const n=a.docs.reduce((t,d)=>t+d.c[i],0);return `<span><i style="background:${COLS[i]}"></i>${s==="OK"?"Aprobado":s}: <b>${fN(n)}</b> (${pc(pOf(n,dTot))})</span>`}).join("")}</div><div class="hb">${bars}</div><div class="leg" style="margin-top:8px"><span>Dentro: % de cada estado · derecha: % aprobado (meta 100 %) · — sin datos</span></div></div>`)}</div>`;
 // row 3: GPS ranking | connectivity bars (the table takes the whole row when there are no providers)
 const rankT=`<p class="hint" style="margin:-4px 0 8px">Ordenado por % de tractos con GPS conectado; desempate por cantidad de tractos.</p><div class="tw"><table class="t" id="tRank"><thead><tr><th class="l">Proveedor GPS</th><th>Tractos</th><th>Conectados</th><th>Caídos</th><th>Sin integr. / Sin reg.</th><th>% Conectividad</th><th>% Habilitados</th><th>Hrs prom. sin tx</th></tr></thead><tbody>${rank}</tbody></table></div>`;
 h+=`<div class="drow">${B("Ranking de proveedores GPS (nómina)","rank",rankT,a.rank.length?"":"full","tRank")}${a.rank.length?B("Conectividad GPS por proveedor","rank",`<div class="chart">${pbars(a.rank.map(p=>[p.name,p.D?p.H:null,`${fN(p.E)} de ${fN(p.D)} tractos`]))}<div class="leg" style="margin-top:8px"><span>┆ meta 100 %</span><span>verde cumple · rojo no cumple</span></div></div>`):""}</div>`;
 const no=a.noList.map(o=>`<tr><td>${esc(o.B)}</td><td>${esc(o.C)}</td><td>${esc(o.D)}</td><td>${esc(o.E)}</td><td class="c ${cls(o.Z)}">${esc(o.Z)}</td><td class="c ${cls(o.AA)}">${esc(o.AA)}</td><td class="c ${cls(o.AB)}">${esc(o.AB)}</td><td class="c ${clsPct(o.U)}">${f1(o.U)} %</td><td class="w">${esc(o.V)}</td></tr>`).join("")||`<tr><td colspan="9" class="c">No hay conductores no habilitados.</td></tr>`;
 h+=`${H3("Conductores NO habilitados y motivo","no","tNo")}<div class="tw"><table class="t" id="tNo"><thead><tr><th class="l">Conductor</th><th>RUT</th><th>Tracto</th><th>Batea</th><th>CDO Conductor</th><th>CDO Tracto</th><th>CDO Semirremolque</th><th>% Cumpl. docs</th><th class="l">Motivo</th></tr></thead><tbody>${no}</tbody></table></div>`;
 $("dash").innerHTML=h;
 if(tipBtn&&!document.contains(tipBtn))closeTip();
}
const ST_COLS=[["A","TRANSPORTISTA"],["B","CONDUCTOR"],["C","RUT"],["D","TRACTO"],["E","BATEA"],["F","PROVEEDOR GPS"],["G","Licencia"],["H","Carnet"],["I","Hoja de vida"],["J","Póliza"],["K","Permiso Circulación"],["L","Revisión Técnica"],["M","Soap"],["N","Póliza"],["O","Permiso Circulación"],["P","Revisión Técnica"],["Q","Soap"],["R","INTEGRACIÓN GPS"],["S","TRAZABILIDAD"],["T","ESTADO GENERAL"],["U","% CUMPL. DOCS"],["V","OBSERVACIONES"]];
function paintSt(){
 const op=st.op.trim(),title=op?"OPERACIÓN: "+op.toUpperCase():"ESTATUS DE NÓMINA";
 $("stTitle").textContent=title;
 const rows=res.rows.filter(o=>o.B||o.C||o.D||o.E||o.F);
 const head=`<thead><tr><th colspan="6" class="l">${esc(title)}</th><th colspan="3">CDO CONDUCTOR</th><th colspan="4">CDO TRACTO</th><th colspan="4">CDO SEMIRREMOLQUE</th><th colspan="2">GPS</th><th colspan="3">RESULTADO</th></tr><tr>${ST_COLS.map(([k,l],i)=>`<th${i<6||k==="V"?' class="l"':""}>${esc(l)}</th>`).join("")}</tr></thead>`;
 const body=rows.map(o=>"<tr>"+ST_COLS.map(([k])=>{
  const v=o[k];
  if(k==="A")return `<td class="${v==="SIN REGISTRO"?"bad nos":""}">${esc(v)}</td>`;
  if(k==="U")return `<td class="c b ${clsPct(v)}">${f1(v)}</td>`;
  if(k==="V")return `<td class="w">${esc(v)}</td>`;
  if(k==="S")return `<td class="c ${v===""?"":up(v)==="OK"?"ok":"ven"}">${esc(v)}</td>`;
  if(k>="G"&&k.length===1&&k<="T")return `<td class="c${k==="T"?" b":""} ${cls(v)}">${esc(v)}</td>`;
  return `<td>${esc(v)}</td>`}).join("")+"</tr>").join("")||`<tr><td colspan="22">La nómina está vacía.</td></tr>`;
 $("tSt").innerHTML=head+"<tbody>"+body+"</tbody>";
}

/* ---------- databases: upload ---------- */
function paintDb(){
 for(const k of ["cond","eq","traz"]){
  const el=$("db-"+k),d=db[k];el.classList.toggle("on",!!d);
  el.querySelector(".st").textContent=d?`${fN(d.rows.length)} registros · ${d.file} · ${d.at}`:"Falta subirla";
  el.querySelector(".btn").firstChild.textContent=d?"Cambiar archivo":"Subir archivo";
 }
 const sel=$("tr"),names=new Map();
 for(const r of [...(db.cond?.rows||[]),...(db.eq?.rows||[])]){const v=str(r[1]).trim();if(v&&!names.has(up(v)))names.set(up(v),v)}
 if(st.tr&&!names.has(up(st.tr)))names.set(up(st.tr),st.tr);
 const list=[...names.values()].sort((a,b)=>a.localeCompare(b,"es",{sensitivity:"base"}));
 sel.innerHTML=`<option value="">Todos</option>`+list.map(v=>`<option${v===st.tr?" selected":""}>${esc(v)}</option>`).join("");
}
async function loadFiles(files){
 $("eDb").textContent="";$("mDb").textContent="Leyendo…";
 const got=[],bad=[];
 for(const f of files){
  try{
   const buf=await f.arrayBuffer(),isZip=new Uint8Array(buf.slice(0,2)).join()==="80,75";
   const sheets=isZip?await readXlsx(buf):readCsv(buf);
   let any=false;
   for(const sh of sheets){const c=classify(sh);if(!c)continue;
    const rows=extract(sh,c);
    const d=new Date(),at=`${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
    db[c.kind]={file:f.name,at,rows};got.push(`${DB[c.kind].label} (${fN(rows.length)})`);any=true}
   if(!any)bad.push(f.name);
  }catch(e){bad.push(f.name)}
 }
 const saved=saveDb();
 $("mDb").textContent=got.length?`Cargada${got.length>1?"s":""}: ${got.join(", ")}.`+(saved?"":" No se pudo guardar en este equipo (muy grande): quedan cargadas solo mientras la página esté abierta."):"";
 if(bad.length)$("eDb").textContent=`No encontré las columnas de ninguna base en: ${bad.join(", ")}. La primera fila debe tener los encabezados tal como salen del sistema (por ejemplo rut, status_licencia; plate, status_poliza; Patente, Estado).`;
 paintDb();update();
}
document.querySelectorAll("input[type=file][data-db]").forEach(inp=>inp.addEventListener("change",()=>{if(inp.files.length)loadFiles([...inp.files]);inp.value=""}));
const drop=$("drop");
drop.addEventListener("dragover",e=>{e.preventDefault();drop.classList.add("over")});
drop.addEventListener("dragleave",()=>drop.classList.remove("over"));
drop.addEventListener("drop",e=>{e.preventDefault();drop.classList.remove("over");if(e.dataTransfer.files.length)loadFiles([...e.dataTransfer.files])});

/* ---------- data, buttons ---------- */
$("tr").addEventListener("change",e=>{st.tr=e.target.value;schedule(0)});
$("op").value=st.op||"";
$("op").addEventListener("input",e=>{st.op=e.target.value;schedule()});
$("bAdd").addEventListener("click",()=>{const n=Math.min(CAP,st.nom.length+5);while(st.nom.length<n)st.nom.push(["","","","",""]);growRows();
 const first=st.nom.findIndex((v,i)=>i>=lastFilled());const inp=nomB.rows[first>=0?first:0]?.querySelector("input");if(inp)inp.focus()});
$("bPaste").addEventListener("click",()=>{$("pTxt").value="";$("dPaste").showModal();$("pTxt").focus()});
$("pNo").addEventListener("click",()=>$("dPaste").close());
$("pOk").addEventListener("click",()=>{const t=$("pTxt").value;if(t.trim()){st.nom=[];putRows(parseTsv(t),0,0)}$("dPaste").close()});
$("bClr").addEventListener("click",()=>$("dAsk").showModal());
$("aNo").addEventListener("click",()=>$("dAsk").close());
$("aOk").addEventListener("click",()=>{st.nom=[];$("nCount").dataset.warn="";renderNom();update();$("dAsk").close()});

function summary(){
 const a=res.agg,op=st.op.trim(),L=[];
 L.push("Estatus de nómina de conductores"+(op?" – Operación "+op.toUpperCase():""));
 L.push("Transportista: "+(st.tr||"Todos"));
 L.push(`Conductores en nómina: ${fN(a.n)}`);
 L.push(`Habilitados: ${fN(a.hab)} (${f1(a.pHab)} %)`);
 L.push(`No habilitados: ${fN(a.noh)}`);
 L.push(`Sin registro en BBDD: ${fN(a.sinReg)}`);
 L.push(`GPS conectados: ${fN(a.con)} (${f1(a.pCon)} %), caídos: ${fN(a.caid)}, sin integración o sin registro: ${fN(a.sinInt)}`);
 if(a.noList.length){L.push("","No habilitados:");a.noList.forEach((o,i)=>L.push(`${i+1}. ${o.B} (${o.C}) – ${o.V}`))}
 return L.join("\n");
}
$("bCopy").addEventListener("click",async()=>{
 const t=summary();let ok=false;
 try{await navigator.clipboard.writeText(t);ok=true}catch(e){}
 if(!ok){const ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{ok=document.execCommand("copy")}catch(e){}ta.remove()}
 $("mX").textContent=ok?"Resumen copiado. Pégalo en WhatsApp o en el correo.":"No se pudo copiar el resumen.";
});

/* ---------- download: the same workbook, filled in ---------- */
const xs=s=>String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const isCell=(ref,s,v)=>v===""||v==null?"":typeof v==="number"?`<c r="${ref}"${s}><v>${v}</v></c>`:`<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xs(v)}</t></is></c>`;
const L=i=>{let s="";i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s};
function bbddSheet(xml,kind){
 const D=DB[kind],rows=db[kind]?.rows||[];
 const body=rows.map((r,k)=>{const n=k+2;return `<row r="${n}">`+r.map((v,i)=>{
  const ref=L(i)+n,s=D.dates.includes(i)&&typeof v==="number"?' s="1"':(kind==="cond"&&i===10&&typeof v==="number"?' s="2"':"");
  return isCell(ref,s,v)}).join("")+"</row>"}).join("");
 return xml.replace(/<\/row><\/sheetData>|<\/row>\s*<\/sheetData>/,"</row>"+body+"</sheetData>")
  .replace(/<dimension ref="[^"]*"\/>/,`<dimension ref="A1:${D.last}${rows.length+1}"/>`);
}
async function download(){
 const btn=$("bXls");btn.disabled=true;$("mX").textContent="Armando el Excel…";
 try{
  if(!("DecompressionStream" in window))throw new Error("old");
  const z=unzip(await (await fetch("/nomina/plantilla.xlsx",{cache:"no-cache"})).arrayBuffer());
  const R=res.rows,edit={};
  // Nomina: A–E typed values, F–J with the calculated values cached (Excel recalculates on open anyway).
  let s1=await zipText(z,"xl/worksheets/sheet1.xml");
  s1=s1.replace(/<c r="([A-E])(\d+)"( s="\d+")?\/>/g,(m,c,n,s)=>{const i=+n-5,v=i>=0&&i<CAP?st.nom[i]?.["ABCDE".indexOf(c)]:"";return v?isCell(c+n,s||"",v):m});
  s1=s1.replace(/<c r="([F-J])(\d+)"( s="\d+")?><f>([^<]*)<\/f><\/c>/g,(m,c,n,s,f)=>{const o=R[+n-5];if(!o||o.C==="")return m;
   const v={F:o.T,G:o.U,H:o.R,I:o.S,J:o.V}[c];if(v===""||v==null)return m;
   return typeof v==="number"?`<c r="${c}${n}"${s||""}><f>${f}</f><v>${v}</v></c>`:`<c r="${c}${n}"${s||""} t="str"><f>${f}</f><v>${xs(v)}</v></c>`});
  edit["xl/worksheets/sheet1.xml"]=s1;
  // Dashboard: Transportista (D5) and Operación (D6); the list of the D5 drop-down.
  const names=[...new Map([...(db.cond?.rows||[]),...(db.eq?.rows||[])].map(r=>str(r[1]).trim()).filter(Boolean).map(v=>[up(v),v])).values()].sort((a,b)=>a.localeCompare(b,"es",{sensitivity:"base"}));
  let s3=await zipText(z,"xl/worksheets/sheet3.xml");
  s3=s3.replace(/<c r="D5"( s="\d+")?\/>/,(m,s)=>st.tr?isCell("D5",s||"",st.tr):m).replace(/<c r="D6"( s="\d+")?\/>/,(m,s)=>st.op.trim()?isCell("D6",s||"",st.op.trim()):m)
   .replace(/Listas!\$A\$2:\$A\$\d+/,`Listas!$A$2:$A$${Math.max(2,names.length+1)}`);
  edit["xl/worksheets/sheet3.xml"]=s3;
  edit["xl/worksheets/sheet4.xml"]=bbddSheet(await zipText(z,"xl/worksheets/sheet4.xml"),"cond");
  edit["xl/worksheets/sheet5.xml"]=bbddSheet(await zipText(z,"xl/worksheets/sheet5.xml"),"eq");
  edit["xl/worksheets/sheet6.xml"]=bbddSheet(await zipText(z,"xl/worksheets/sheet6.xml"),"traz");
  // Listas: transportistas in column A.
  let s7=await zipText(z,"xl/worksheets/sheet7.xml");
  s7=s7.replace(/<c r="A(\d+)"( s="\d+")?\/>/g,(m,n,s)=>{const v=names[+n-2];return +n>=2&&v?isCell("A"+n,s||"",v):m});
  const lastRow=Math.max(...[...s7.matchAll(/<row r="(\d+)"/g)].map(m=>+m[1]));
  let extra="";for(let i=lastRow-1;i<names.length;i++)extra+=`<row r="${i+2}">${isCell("A"+(i+2),"",names[i])}</row>`;
  if(extra)s7=s7.replace("</sheetData>",extra+"</sheetData>").replace(/<dimension ref="A1:([A-Z]+)\d+"\/>/,`<dimension ref="A1:$1${names.length+1}"/>`);
  edit["xl/worksheets/sheet7.xml"]=s7;
  const out=[];
  for(const[name,e]of z)out.push([name,edit[name]!=null?await packEntry(edit[name]):e]);
  const d=new Date(),op=st.op.trim().replace(/[^\wáéíóúñÁÉÍÓÚÑ-]+/g,"_").slice(0,40);
  const fname=`Estatus_Conductores_ANF${op?"_"+op:""}_${p2(d.getDate())}-${p2(d.getMonth()+1)}-${d.getFullYear()}.xlsx`;
  const u=URL.createObjectURL(zipBlob(out)),a=document.createElement("a");a.href=u;a.download=fname;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
  $("mX").textContent=`Se descargó ${fname}. Al abrirlo, Excel recalcula todas las pestañas.`;
 }catch(e){$("mX").textContent=e.message==="old"?"Este navegador es muy antiguo para armar el Excel. Actualízalo o usa Chrome.":"No se pudo generar el Excel."}
 btn.disabled=false;
}
$("bXls").addEventListener("click",download);

// On a phone the colour legend starts closed: open it takes the whole screen.
if(matchMedia("(max-width:700px)").matches)document.querySelectorAll("details.clr").forEach(d=>d.open=false);
paintDb();renderNom();update();

// Bar segments: a % that does not fit inside its segment is left out instead of being cut or touching the next one.
(()=>{let q=0;const ctx=document.createElement("canvas").getContext("2d");
 const fit=()=>{q=0;document.querySelectorAll(".hb .bk span").forEach(s=>{if(s.dataset.l===undefined)s.dataset.l=s.textContent;const full=s.dataset.l;if(!full||!s.offsetParent)return;
  const cs=getComputedStyle(s);ctx.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;const t=ctx.measureText(full).width+4<=s.clientWidth?full:"";if(s.textContent!==t)s.textContent=t})};
 const later=()=>{if(!q)q=requestAnimationFrame(fit)};
 new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(n=>n.nodeType===1)||m.type==="attributes"))later()}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","open","class"]});
 addEventListener("resize",later);later()})();
