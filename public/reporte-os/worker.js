/* Reads the "Reporte de OS ULOG" .xlsx in the background, in pieces (the sheet is ~120 MB of XML once
   unzipped, too big to parse whole on a phone). Sends back compact columns: text columns as an index into a
   list of names, numbers as typed arrays. No libraries (CSP). */
"use strict";
const WANT={suc:"sucursal",id:"service_order_id",fc:"fecha_de_creacion",est:"estado",fdrm:"fdr_mov",vel:"velocidad",dur:"duracion",cli:"cliente",tra:"transportista",vr:"vueltas_real",vm:"vueltas_meta"};
const TEXT=["suc","est","cli","tra"];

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

async function read(file){
 const z=await entries(file);
 // first sheet of the workbook
 let path="xl/worksheets/sheet1.xml";
 const wb=z.get("xl/workbook.xml"),rl=z.get("xl/_rels/workbook.xml.rels");
 if(wb&&rl){const w=await text(file,wb),r=await text(file,rl),id=(w.match(/<sheet\b[^>]*\br:id="([^"]+)"/)||[])[1];
  if(id){const m=r.match(new RegExp('<Relationship\\b[^>]*\\bId="'+id+'"[^>]*\\bTarget="([^"]+)"'))||r.match(new RegExp('<Relationship\\b[^>]*\\bTarget="([^"]+)"[^>]*\\bId="'+id+'"'));if(m)path=m[1].startsWith("/")?m[1].slice(1):"xl/"+m[1].replace(/^\.\//,"")}}
 const ent=z.get(path);if(!ent)throw new Error("hoja");
 const ss=[];const se=z.get("xl/sharedStrings.xml");
 if(se&&se.cs>0){const t=await text(file,se);for(const m of t.matchAll(/<si>([\s\S]*?)<\/si>/g)){let s="";for(const q of m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g))s+=q[1];ss.push(unesc(s))}}

 let cap=131072,n=0;const num={};for(const k of ["fc","fdr","fdrm","vel","dur","vr","vm","id"])num[k]=new Float64Array(cap).fill(NaN);
 const idx={},dict={},map={};for(const k of TEXT){idx[k]=new Int32Array(cap).fill(-1);dict[k]=[];map[k]=new Map()}
 const grow=()=>{cap*=2;for(const k in num){const a=new Float64Array(cap).fill(NaN);a.set(num[k]);num[k]=a}for(const k of TEXT){const a=new Int32Array(cap).fill(-1);a.set(idx[k]);idx[k]=a}};
 let col=null,hdr=false,buf="",seen=0;
 const total=ent.cs;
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
 function take(cells){
  if(!hdr){
   const h=cells.map(c=>String(c??"").trim().toLowerCase());
   col={};for(const k in WANT)col[k]=h.indexOf(WANT[k]);
   const miss=["suc","fc","est","cli","tra"].filter(k=>col[k]<0);
   if(miss.length)throw new Error("cols:"+miss.map(k=>WANT[k]).join(", "));
   hdr=true;return;
  }
  if(n>=cap)grow();
  let any=false;
  for(const k in num){const j=col[k];if(j<0)continue;const v=cells[j];if(typeof v==="number"&&isFinite(v)){num[k][n]=v;any=true}else if(typeof v==="string"&&v.trim()!==""&&isFinite(+v)){num[k][n]=+v;any=true}}
  for(const k of TEXT){const j=col[k];if(j<0)continue;const v=String(cells[j]??"").trim();if(!v)continue;any=true;let i=map[k].get(v);if(i===undefined){i=dict[k].length;dict[k].push(v);map[k].set(v,i)}idx[k][n]=i}
  if(any)n++;
 }
 const reader=(await stream(file,ent)).getReader();
 let last=0;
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
  const now=Date.now();if(now-last>250){last=now;postMessage({type:"progress",rows:n,mb:Math.round(seen/1048576)})}
  if(done)break;
 }
 if(!hdr)throw new Error("vacía");
 const out={n,dict,cols:{}};
 for(const k in num)out.cols[k]=num[k].slice(0,n);
 for(const k of TEXT)out.cols[k]=idx[k].slice(0,n);
 return out;
}
onmessage=async e=>{
 try{
  if(!("DecompressionStream" in self)||!("TextDecoderStream" in self))throw new Error("old");
  const d=await read(e.data);
  postMessage({type:"done",data:d},Object.values(d.cols).map(a=>a.buffer));
 }catch(err){postMessage({type:"error",msg:String(err&&err.message||err)})}
};
