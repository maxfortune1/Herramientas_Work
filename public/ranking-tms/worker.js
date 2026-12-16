/* Reads, in the background, either of the two files the ranking needs and sends back only small totals:
   - the "reporte_de_os_ulog" .xlsx (~100.000 OS, ~120 MB of XML once unzipped): counts per month (by
     fecha_origen) and branch;
   - the CDO "% por sucursal" export: the CDO FINAL of each branch.
   The kind of file is told by its header row, so either upload box takes either file. No libraries (CSP). */
"use strict";
async function entries(file){
 const tail=Math.min(file.size,66000),b=new Uint8Array(await file.slice(file.size-tail).arrayBuffer()),dv=new DataView(b.buffer);
 let e=b.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw new Error("zip");
 const n=dv.getUint16(e+10,true),cdSize=dv.getUint32(e+12,true),cdOff=dv.getUint32(e+16,true);
 const cd=new Uint8Array(await file.slice(cdOff,cdOff+cdSize).arrayBuffer()),cv=new DataView(cd.buffer),dec=new TextDecoder(),out=new Map();
 let p=0;
 for(let i=0;i<n;i++){
  if(cv.getUint32(p,true)!==0x02014b50)throw new Error("zip");
  const method=cv.getUint16(p+10,true),cs=cv.getUint32(p+20,true),nl=cv.getUint16(p+28,true),xl=cv.getUint16(p+30,true),cl=cv.getUint16(p+32,true),lo=cv.getUint32(p+42,true);
  out.set(dec.decode(cd.subarray(p+46,p+46+nl)),{method,cs,lo});p+=46+nl+xl+cl;
 }
 return out;
}
async function stream(file,ent){
 const h=new DataView(await file.slice(ent.lo,ent.lo+30).arrayBuffer());
 const start=ent.lo+30+h.getUint16(26,true)+h.getUint16(28,true);
 let s=file.slice(start,start+ent.cs).stream();
 if(ent.method===8)s=s.pipeThrough(new DecompressionStream("deflate-raw"));
 else if(ent.method!==0)throw new Error("zip");
 return s.pipeThrough(new TextDecoderStream());
}
async function text(file,ent){let t="";const r=(await stream(file,ent)).getReader();for(;;){const{done,value}=await r.read();if(done)return t;t+=value}}
const unesc=s=>s.indexOf("&")<0?s:s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-f]+);/gi,(m,k)=>k==="lt"?"<":k==="gt"?">":k==="quot"?'"':k==="apos"?"'":k==="amp"?"&":String.fromCodePoint(k[1]==="x"||k[1]==="X"?parseInt(k.slice(2),16):+k.slice(1)));
const colIx=l=>{let n=0;for(let i=0;i<l.length;i++)n=n*26+l.charCodeAt(i)-64;return n-1};
const norm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").trim().toLowerCase();

// Excel serial (days since 1899-12-30, local time written as is) or a text date → "YYYY-MM"
function monthOf(v){
 if(typeof v==="number"&&isFinite(v)&&v>1){const d=new Date(Date.UTC(1899,11,30)+Math.round(v*864e5));return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")}
 if(typeof v==="string"){let m=/^(\d{4})-(\d{2})/.exec(v.trim());if(m)return m[1]+"-"+m[2];m=/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/.exec(v.trim());if(m)return m[3]+"-"+m[2].padStart(2,"0")}
 return "";
}
function dayOf(v){
 if(typeof v==="number"&&isFinite(v)&&v>1){const d=new Date(Date.UTC(1899,11,30)+Math.round(v*864e5));return d.toISOString().slice(0,10)}
 if(typeof v==="string"){const m=/^(\d{4}-\d{2}-\d{2})/.exec(v.trim());if(m)return m[1]}
 return "";
}
const filled=v=>v!=null&&String(v).trim()!=="";
const num=v=>typeof v==="number"?v:typeof v==="string"&&v.trim()!==""&&isFinite(+v)?+v:NaN;

async function read(file){
 const z=await entries(file);
 let path="xl/worksheets/sheet1.xml";
 const wb=z.get("xl/workbook.xml"),rl=z.get("xl/_rels/workbook.xml.rels");
 if(wb&&rl){const w=await text(file,wb),r=await text(file,rl),id=(w.match(/<sheet\b[^>]*\br:id="([^"]+)"/)||[])[1];
  if(id){const m=r.match(new RegExp('<Relationship\\b[^>]*\\bId="'+id+'"[^>]*\\bTarget="([^"]+)"'))||r.match(new RegExp('<Relationship\\b[^>]*\\bTarget="([^"]+)"[^>]*\\bId="'+id+'"'));if(m)path=m[1].startsWith("/")?m[1].slice(1):"xl/"+m[1].replace(/^\.\//,"")}}
 const ent=z.get(path);if(!ent)throw new Error("hoja");
 const ss=[];const se=z.get("xl/sharedStrings.xml");
 if(se&&se.cs>0){const t=await text(file,se);for(const m of t.matchAll(/<si>([\s\S]*?)<\/si>/g)){let s="";for(const q of m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g))s+=q[1];ss.push(unesc(s))}}

 const cellRe=/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
 function row(body){
  const cells=[];cellRe.lastIndex=0;let m;
  while((m=cellRe.exec(body))){
   const a=m[1],r=/\br="([A-Z]+)\d*"/.exec(a);if(!r)continue;
   const t=(/\bt="([^"]+)"/.exec(a)||[])[1]||"n",inner=m[2]||"";
   let v;
   if(t==="inlineStr"){v="";for(const q of inner.matchAll(/<t[^>]*>([^<]*)<\/t>/g))v+=q[1];v=unesc(v)}
   else{const vv=/<v>([^<]*)<\/v>/.exec(inner);if(!vv)continue;v=vv[1];if(t==="s")v=ss[+v]??"";else if(t==="str"||t==="e")v=unesc(v);else v=+v}
   cells[colIx(r[1])]=v;
  }
  return cells;
 }

 let kind="",col=null,rows=0,maxDay="",minDay="";
 const agg={},cdo={};
 function take(cells){
  if(!kind){
   const h=[];for(let i=0;i<cells.length;i++)h.push(norm(cells[i]));
   const at=k=>h.indexOf(k);
   if(at("cdo final")>=0&&at("sucursal")>=0){kind="cdo";col={suc:at("sucursal"),cdo:at("cdo final"),vt:at("viajes totales")};return}
   if(at("fecha_origen")>=0&&at("sucursal")>=0){
    kind="os";col={suc:at("sucursal"),fo:at("fecha_origen"),est:at("estado"),vel:at("velocidad"),con:at("conductor"),pat:at("patente"),fi:at("fecha_inicio_viaje")};return}
   throw new Error("tipo");
  }
  const suc=String(cells[col.suc]??"").trim();if(!suc)return;
  if(kind==="cdo"){
   if(/^total/i.test(suc))return;
   let v=num(cells[col.cdo]);if(!isFinite(v))return;if(v>1.5)v/=100;
   cdo[suc]={cdo:v,vt:col.vt>=0?num(cells[col.vt]):NaN};rows++;return;
  }
  const fo=cells[col.fo],m=monthOf(fo);if(!m)return;
  rows++;
  const d=dayOf(fo);if(d){if(d>maxDay)maxDay=d;if(!minDay||d<minDay)minDay=d}
  const k=m+"|"+suc,a=agg[k]||(agg[k]={os:0,can:0,p:0,a:0,m:0,ini:0});
  a.os++;
  if(col.est>=0&&norm(cells[col.est])==="cancelada"){a.can++;return}
  a.p++;
  if((col.con<0||filled(cells[col.con]))&&(col.pat<0||filled(cells[col.pat])))a.a++;
  if(col.vel>=0&&num(cells[col.vel])>0)a.m++;
  if(col.fi>=0&&filled(cells[col.fi]))a.ini++;
 }
 const reader=(await stream(file,ent)).getReader();
 let last=0,buf="",seen=0;
 for(;;){
  const{done,value}=await reader.read();
  if(value){buf+=value;seen+=value.length}
  const end=done?buf.length:buf.lastIndexOf("</row>")+6;
  if(end>5){
   const part=buf.slice(0,end);buf=buf.slice(end);
   let p=0;
   for(;;){const a=part.indexOf("<row",p);if(a<0)break;const gt=part.indexOf(">",a);if(gt<0)break;
    if(part[gt-1]==="/"){p=gt+1;continue}
    const b=part.indexOf("</row>",gt);if(b<0)break;take(row(part.slice(gt+1,b)));p=b+6}
  }
  const now=Date.now();if(now-last>250){last=now;postMessage({type:"progress",rows,mb:Math.round(seen/1048576)})}
  if(done)break;
 }
 if(!kind)throw new Error("vacía");
 if(kind==="cdo")return{kind,rows,cdo};
 return{kind,rows,agg,minDay,maxDay};
}
onmessage=async e=>{
 try{
  if(!("DecompressionStream" in self)||!("TextDecoderStream" in self))throw new Error("old");
  postMessage({type:"done",data:await read(e.data)});
 }catch(err){postMessage({type:"error",msg:String(err&&err.message||err)})}
};
