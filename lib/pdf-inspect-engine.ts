import * as js from "pdfjs-dist"
import {PDFDocument,PDFName,PDFDict,PDFRawStream,PDFArray,PDFString,PDFHexString,decodePDFRawStream} from "pdf-lib"
import {zipSync,strToU8} from "fflate"
import type {PDFDocumentProxy,PDFPageProxy} from "pdfjs-dist"
export type InspectOptions={range:string;password:string;gap:number;query:string;copies:number;duplex:boolean;unitCost:number;dpi:number;offset:number;hash:string}
export const defaultInspect:InspectOptions={range:"",password:"",gap:12,query:"",copies:1,duplex:false,unitCost:.1,dpi:300,offset:0,hash:"SHA-256"}
export type InspectResult={text:string;blob:Blob;filename:string;description?:string}
const MAX=96*1048576
const rawText=(b:Uint8Array)=>new TextDecoder("latin1").decode(b)
const compact=(n:number)=>Math.round(n*100)/100
const json=(v:unknown)=>JSON.stringify(v,(_,x)=>x instanceof Map?Object.fromEntries(x):x instanceof Set?[...x]:x,2)
const bytesBlob=(b:Uint8Array,mime:string)=>new Blob([new Uint8Array(b).buffer],{type:mime})
const fileSafe=(s:string)=>s.replace(/[^a-zA-Z0-9._-]+/g,"_").replace(/^\.+/,"").slice(0,130)||"attachment"
const csvCell=(v:unknown)=>{let s=String(v??"");if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
const csv=(rows:unknown[][])=>rows.map(row=>row.map(csvCell).join(",")).join("\r\n")
function result(slug:string,value:unknown,ext="json",description?:string):InspectResult{
 const text=typeof value==="string"?value:json(value)
 return {text:text.length>56000?text.slice(0,56000)+"\n… Full output is available in the download.":text,blob:new Blob([text],{type:ext==="json"?"application/json":ext==="csv"?"text/csv;charset=utf-8":"text/plain;charset=utf-8"}),filename:slug+"."+ext,description}
}
function archive(slug:string,files:Record<string,Uint8Array>,rows:unknown[],description:string):InspectResult{
 const report=result(slug,rows,"json",description)
 if(!Object.keys(files).length)return report
 files["manifest.json"]=strToU8(json(rows));return {...report,blob:bytesBlob(zipSync(files,{level:0}),"application/zip"),filename:slug+".zip"}
}
function addTo(files:Record<string,Uint8Array>,key:string,data:Uint8Array){
 if(Object.keys(files).length>=700||Object.values(files).reduce((n,b)=>n+b.length,0)+data.length>128*1048576)throw Error("Export exceeds 700 files or 128 MB. Use a smaller selection.")
 files[key]=data
}
export function resolvePages(s:string,n:number){
 if(!s.trim())return Array.from({length:n},(_,i)=>i+1)
 if(s.length>5000)throw Error("Page range is too long.")
 const pages=new Set<number>()
 for(const raw of s.split(",")){const m=/^(\d+)(?:\s*-\s*(\d+))?$/.exec(raw.trim());if(!m)throw Error("Use a page range such as 1, 3–5 (enter a regular hyphen).")
 const start=+m[1],end=+(m[2]||m[1]);if(start<1||start>end||end>n)throw Error("Select pages from 1 to "+n+".");for(let p=start;p<=end;p++)pages.add(p)}
 return [...pages]
}
export function decodeBase64(text:string):File{
 const raw=text.trim().replace(/^data:application\/pdf;base64,/i,"").replace(/\s/g,"")
 if(raw.length>128*1048576)throw Error("Use a PDF up to 96 MB.")
 let binary:string;try{binary=atob(raw)}catch{throw Error("Enter valid Base64 or an application/pdf data URI.")}
 if(!binary.slice(0,1024).includes("%PDF-"))throw Error("The decoded data has no PDF header.")
 return new File([Uint8Array.from(binary,c=>c.charCodeAt(0))],"decoded.pdf",{type:"application/pdf"})
}
async function digest(data:Uint8Array,alg:string){return [...new Uint8Array(await crypto.subtle.digest(alg,new Uint8Array(data).buffer))].map(b=>b.toString(16).padStart(2,"0")).join("")}
function encode(bytes:Uint8Array){let res="";for(let i=0;i<bytes.length;i+=24576)res+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));return res}
type TextItem={str:string;x:number;y:number;width:number;height:number;fontName:string;end:boolean}
async function pageText(p:PDFPageProxy){
 const text=await p.getTextContent(),items:TextItem[]=text.items.flatMap(it=>"str" in it?[{str:it.str,x:it.transform[4],y:it.transform[5],width:it.width,height:it.height,fontName:it.fontName,end:it.hasEOL}]:[])
 return {items,styles:text.styles,lang:text.lang,text:items.map(i=>i.str+(i.end?"\n":" ")).join("").trim()}
}
function wordCount(s:string){let n=0;const segmenter=new Intl.Segmenter(undefined,{granularity:"word"});for(const x of segmenter.segment(s))if(x.isWordLike)n++;return n}
function table(items:TextItem[],gap:number){
 const rows:{y:number;h:number;items:TextItem[]}[]=[]
 for(const i of items.filter(x=>x.str.trim()).sort((a,b)=>b.y-a.y||a.x-b.x)){
  let row=rows.at(-1);if(!row||Math.abs(row.y-i.y)>Math.max(1.5,Math.min(row.h,i.height)*.45)){row={y:i.y,h:i.height,items:[]};rows.push(row)}row.items.push(i)
 }
 return rows.map(r=>{const cells:string[]=[];let last=-Infinity;for(const i of r.items.sort((a,b)=>a.x-b.x)){if(i.x-last>gap||!cells.length)cells.push(i.str);else cells[cells.length-1]+=(i.x>last+1?" ":"")+i.str;last=i.x+i.width}return cells}).filter(row=>row.length>=2)
}
function dimension(page:PDFPageProxy){
 const {width:w,height:h}=page.getViewport({scale:1}),a=Math.min(w,h),b=Math.max(w,h)
 const known=([[595.28,841.89,"A4"],[419.53,595.28,"A5"],[841.89,1190.55,"A3"],[612,792,"Letter"],[612,1008,"Legal"],[792,1224,"Tabloid"]] as [number,number,string][]).find(([x,y])=>Math.abs(x-a)<2&&Math.abs(y-b)<2)
 return {page:page.pageNumber,widthPt:compact(w),heightPt:compact(h),widthMm:compact(w/72*25.4),heightMm:compact(h/72*25.4),widthIn:compact(w/72),heightIn:compact(h/72),areaSquareInches:compact(w*h/72**2),rotation:page.rotate,paper:known?.[2]||"Custom"}
}
type Region={role?:string;alt?:string;lang?:string;children?:Region[];type?:string;id?:string}
function flatten(tree:Region|null){
 const out:{role:string;alt:string|null;lang:string|null;depth:number}[]=[]
 const queue:{item:Region;depth:number}[]=tree?[{item:tree,depth:0}]:[]
 while(queue.length){const {item,depth}=queue.pop()!;if(item.role)out.push({role:item.role,alt:item.alt||null,lang:item.lang||null,depth});for(let i=(item.children?.length||0)-1;i>=0;i--)queue.push({item:item.children![i],depth:depth+1})}
 return out
}
type BitmapData={bitmap?:ImageBitmap;width:number;height:number;data?:Uint8Array|Uint8ClampedArray;kind?:number}
function pngImage(img:BitmapData):Promise<Uint8Array>{
 if(!img.width||!img.height||img.width*img.height>32e6)throw Error("Image exceeds 32 megapixels or has no decoded pixels.")
 const c=document.createElement("canvas");c.width=img.width;c.height=img.height;const ctx=c.getContext("2d");if(!ctx)throw Error("Canvas unavailable.")
 if(img.bitmap)ctx.drawImage(img.bitmap,0,0)
 else if(img.data){
  const out=ctx.createImageData(c.width,c.height),src=img.data,stride=Math.ceil(c.width/8)
  for(let i=0;i<c.width*c.height;i++){const d=i*4
   if(img.kind===js.ImageKind.GRAYSCALE_1BPP){const bit=src[Math.floor(i/c.width)*stride+((i%c.width)>>3)]&(128>>(i%c.width%8));out.data[d]=out.data[d+1]=out.data[d+2]=bit?255:0;out.data[d+3]=255}
   else{const channels=img.kind===js.ImageKind.RGB_24BPP?3:4;for(let k=0;k<3;k++)out.data[d+k]=src[channels*i+k];out.data[d+3]=channels===3?255:src[channels*i+3]}
  }ctx.putImageData(out,0,0)
 }else throw Error("The decoder returned no image payload.")
 return new Promise<Blob>((yes,no)=>c.toBlob(b=>b?yes(b):no(Error("PNG encoding failed.")),"image/png")).then(b=>b.arrayBuffer()).then(buf=>new Uint8Array(buf)).finally(()=>{c.width=c.height=1})
}
async function images(page:PDFPageProxy,exporting:boolean,files:Record<string,Uint8Array>){
 const ops=await page.getOperatorList(),seen=new Set<string>(),rows:Record<string,unknown>[]=[]
 for(let i=0;i<ops.fnArray.length;i++){
 const fn=ops.fnArray[i],args=ops.argsArray[i]
 if(![js.OPS.paintImageXObject,js.OPS.paintImageXObjectRepeat,js.OPS.paintInlineImageXObject,js.OPS.paintInlineImageXObjectGroup].includes(fn))continue
 const ref=args[0];let image:BitmapData
 if(typeof ref==="string"){
  if(seen.has(ref))continue;seen.add(ref)
  image=await new Promise<BitmapData>((yes,no)=>(ref.startsWith("g_")?page.commonObjs:page.objs).get(ref,yes,no))
 }else image=ref
 const name="page-"+page.pageNumber+"-image-"+(rows.length+1)+".png"
 const row:Record<string,unknown>={page:page.pageNumber,name,width:image?.width,height:image?.height,storage:image?.bitmap?"bitmap":image?.kind??"unknown"}
 if(exporting)try{addTo(files,name,await pngImage(image))}catch(e){if((e as Error).message.startsWith("Export exceeds"))throw e;row.warning=(e as Error).message}
 rows.push(row)
 }return rows
}
const fieldsFor=async(doc:PDFDocumentProxy)=>[...(await doc.getFieldObjects()||new Map())].flatMap(([name,objects])=>objects.map((obj:object)=>{const x=obj as Record<string,unknown>;return {name,type:x.type,value:x.value,defaultValue:x.defaultValue,readOnly:x.readOnly,required:x.required,pageIndex:x.page,options:x.items}}))
async function metadata(doc:PDFDocumentProxy){
 const m=await doc.getMetadata();return {info:m.info as Record<string,unknown>,xmp:m.metadata?Object.fromEntries(m.metadata):{}}
}
const linkRow=(x:Record<string,unknown>,page:number)=>{const url=String(x.url||x.unsafeUrl||"");let parsed:URL|undefined;try{parsed=new URL(url)}catch{}return {page,url,destination:x.dest??null,action:x.action??null,kind:url?"external":"internal",syntax:url?(parsed?"absolute URL":"relative or malformed"):"document destination",scheme:parsed?.protocol||null}}
const is=(slug:string,...ids:string[])=>ids.includes(slug)
async function inspectRaw(slug:string,bytes:Uint8Array,pages:number[]){
 const parsed=await PDFDocument.load(bytes,{updateMetadata:false});const objects=parsed.context.enumerateIndirectObjects(),files:Record<string,Uint8Array>={},rows:Record<string,unknown>[]=[]
 const val=(dict:PDFDict,key:string)=>dict.get(PDFName.of(key))
 if(is(slug,"pdf-bleed-checker","pdf-print-readiness-checker"))return result(slug,pages.map(n=>{const p=parsed.getPage(n-1),trim=p.getTrimBox(),bleed=p.getBleedBox();return {page:n,media:p.getMediaBox(),trim,bleed,declaresBleed:!!val(p.node,"BleedBox"),declaresTrim:!!val(p.node,"TrimBox"),rotation:p.getRotation().angle,bleedBeyondTrimPt:{left:trim.x-bleed.x,right:bleed.x+bleed.width-trim.x-trim.width,top:bleed.y+bleed.height-trim.y-trim.height,bottom:trim.y-bleed.y}}}),"json","Boxes are in PDF points. Print acceptance also depends on your printer and job requirements.")
 const done=new Set<string>()
 for(const [ref,obj] of objects){
 const d=obj instanceof PDFRawStream?obj.dict:obj instanceof PDFDict?obj:null
 if(!d)continue
 const type=String(val(d,"Type")||""),subtype=String(val(d,"Subtype")||""),refId=ref.toString()
 if(is(slug,"extract-fonts-from-pdf","extract-color-profiles")){
  const emit=(stream:PDFRawStream,name:string)=>{if(done.has(name))return;done.add(name);try{const decoded=decodePDFRawStream(stream).decode();addTo(files,name,decoded);rows.push({name,bytes:decoded.length})}catch(e){if((e as Error).message.startsWith("Export exceeds"))throw e;rows.push({name,warning:"Unsupported stream filter."})}}
  if(slug==="extract-fonts-from-pdf")for(const key of ["FontFile","FontFile2","FontFile3"]){const stream=parsed.context.lookup(val(d,key));if(stream instanceof PDFRawStream){
   const ext=key==="FontFile2"?"ttf":key==="FontFile"?"pfa":String(val(stream.dict,"Subtype"))==="/OpenType"?"otf":"cff";emit(stream,fileSafe(String(val(d,"FontName")||"font"))+"-"+ref.objectNumber+"."+ext)
  }}
  else if(obj instanceof PDFRawStream&&val(d,"N")){try{const decoded=decodePDFRawStream(obj).decode();if(decoded.length>=128&&rawText(decoded.subarray(36,40))==="acsp")emit(obj,"profile-"+ref.objectNumber+".icc")}catch{/* Candidate is a different stream type. */}}
 }else if(is(slug,"pdf-signature-inspector","pdf-signature-timestamp-inspector")){
  if(type==="/Sig"||val(d,"ByteRange")){const txt=(key:string)=>{const v=val(d,key);return v instanceof PDFString||v instanceof PDFHexString?v.decodeText():String(v||"")};const arr=parsed.context.lookup(val(d,"ByteRange")),ranges=arr instanceof PDFArray?arr.asArray().map(x=>Number(String(x))):[];rows.push({ref:refId,signer:txt("Name"),reason:txt("Reason"),declaredSigningTime:txt("M"),subFilter:txt("SubFilter"),byteRanges:ranges,withinFile:ranges.length===4&&ranges.every(Number.isSafeInteger)&&ranges.every(n=>n>=0)&&ranges[0]===0&&ranges[1]<=ranges[2]&&ranges[2]+ranges[3]<=bytes.length})}
 }else if(slug==="pdf-stream-inspector"){if(obj instanceof PDFRawStream)rows.push({ref:refId,type,subtype,filter:String(val(d,"Filter")||"none"),compressedBytes:obj.getContentsSize()})}
 else rows.push({ref:refId,type:type||"Dictionary",subtype,stream:obj instanceof PDFRawStream,keys:d.keys().map(String)})
 }
 if(slug.startsWith("extract-"))return archive(slug,files,rows,slug.includes("font")?"Only embedded font programs can be extracted. Subset fonts contain a subset of glyphs.":"Only recognized embedded ICC profile streams are included.")
 if(slug==="pdf-structure-analyzer"){const types:Record<string,number>={};for(const row of rows)types[String(row.type)]=(types[String(row.type)]||0)+1;return result(slug,{indirectObjects:objects.length,dictionaryTypes:types,streamCount:rows.filter(r=>r.stream).length})}
 return result(slug,rows,"json",slug.includes("signature")?"Declared signing information and byte-range bounds only. Cryptographic validity, trusted timestamps and certificate trust require a dedicated verifier.":undefined)
}
export async function inspectPdf(slug:string,file:File,opts:InspectOptions,signal:AbortSignal,progress:(n:number,label:string)=>void):Promise<InspectResult>{
 const check=()=>signal.throwIfAborted()
 if(file.size>MAX)throw Error("Choose a PDF up to 96 MB.")
 const bytes=new Uint8Array(await file.arrayBuffer());check()
 const header=rawText(bytes.subarray(0,1024)),match=/%PDF-(\d+\.\d+)/.exec(header)
 if(slug==="pdf-mime-type-checker")return result(slug,{browserMime:file.type||null,extension:file.name.split(".").pop(),header:match?.[0]||null,matchesPdfSignature:!!match})
 if(slug==="pdf-header-checker")return result(slug,{signature:match?.[0]||null,offset:match?.index??null,hasHeader:!!match})
 if(!match)throw Error("The file has no recognized PDF header.")
 if(slug==="pdf-file-size-checker")return result(slug,{bytes:bytes.length,kilobytes:bytes.length/1000,megabytes:bytes.length/1e6,kibibytes:bytes.length/1024,mebibytes:bytes.length/1048576})
 if(is(slug,"pdf-to-base64","pdf-to-data-uri"))return result(slug,(slug.endsWith("uri")?"data:application/pdf;base64,":"")+encode(bytes),"txt")
 if(is(slug,"pdf-checksum-generator","pdf-sha-256-generator")){const algo=slug==="pdf-sha-256-generator"?"SHA-256":opts.hash;if(!["SHA-256","SHA-384","SHA-512"].includes(algo))throw Error("Choose a supported digest.");return result(slug,{algorithm:algo,bytes:bytes.length,hex:await digest(bytes,algo)})}
 if(slug==="pdf-binary-inspector"){
  if(!Number.isInteger(opts.offset)||opts.offset<0||opts.offset>=bytes.length)throw Error("Enter a byte offset between 0 and "+(bytes.length-1)+".")
  const lines=[];for(let i=opts.offset;i<Math.min(bytes.length,opts.offset+4096);i+=16){const b=bytes.subarray(i,i+16);lines.push(i.toString(16).padStart(8,"0")+"  "+[...b].map(x=>x.toString(16).padStart(2,"0")).join(" ").padEnd(48)+" "+[...b].map(x=>x>=32&&x<=126?String.fromCharCode(x):".").join(""))}
  return result(slug,lines.join("\n"),"txt","Up to 4,096 bytes from the selected offset.")
 }
 if(slug==="pdf-cross-reference-checker"){
  const tail=rawText(bytes.subarray(Math.max(0,bytes.length-65536))),m=[...tail.matchAll(/startxref\s+(\d+)/g)].at(-1),offset=m?Number(m[1]):null,at=offset!==null&&offset<bytes.length?rawText(bytes.subarray(offset,offset+96)):""
  return result(slug,{declaredOffset:offset,inFile:offset!==null&&offset<bytes.length,kind:at.startsWith("xref")?"xref table":/^\d+\s+\d+\s+obj/.test(at)?"indirect object (possible xref stream)":"unrecognized",eofMarker:tail.includes("%%EOF"),targetBytes:at})
 }
 if(slug==="pdf-linearization-checker"){
  const leading=rawText(bytes.subarray(0,8192)),first=/\d+\s+\d+\s+obj([\s\S]*?)endobj/.exec(leading)?.[1]||"",lin=/\/Linearized\s+([\d.]+)/.exec(first),len=/\/L\s+(\d+)/.exec(first)
  return result(slug,{linearizationHeader:!!lin,version:lin?.[1]||null,declaredLength:lin&&len?Number(len[1]):null,fileBytes:bytes.length},"json","Checks the first-object declaration. Full hint-table conformance requires separate validation.")
 }
 progress(7,"Opening PDF")
 js.GlobalWorkerOptions.workerSrc="/pdf-assets/pdf.worker.min.mjs"
 const task=js.getDocument({data:bytes.slice(),password:opts.password||undefined,cMapUrl:"/pdf-assets/cmaps/",cMapPacked:true,standardFontDataUrl:"/pdf-assets/standard_fonts/",wasmUrl:"/pdf-assets/wasm/",iccUrl:"/pdf-assets/iccs/",enableXfa:false})
 const abort=()=>{void task.destroy()};signal.addEventListener("abort",abort,{once:true})
 try{
 const doc=await task.promise;check()
 const pages=resolvePages(opts.range,doc.numPages),results:Record<string,unknown>[]=[],files:Record<string,Uint8Array>={}
 if(is(slug,"base64-to-pdf"))return {text:"Validated "+doc.numPages+" page(s), "+file.size+" bytes.",blob:file,filename:"decoded.pdf"}
 if(is(slug,"pdf-page-counter"))return result(slug,{pages:doc.numPages,selectedPages:pages.length})
 if(is(slug,"pdf-print-cost-calculator","pdf-booklet-print-calculator")){
  if(!Number.isInteger(opts.copies)||opts.copies<1||opts.copies>100000||!Number.isFinite(opts.unitCost)||opts.unitCost<0)throw Error("Enter positive whole copies and a nonnegative sheet cost.")
  if(slug==="pdf-print-cost-calculator"){const sheets=(opts.duplex?Math.ceil(pages.length/2):pages.length)*opts.copies;return result(slug,{pagesPerCopy:pages.length,copies:opts.copies,duplex:opts.duplex,sheets,totalCost:compact(sheets*opts.unitCost),costPerSheet:opts.unitCost})}
  const seq:(number|null)[]=[...pages];while(seq.length%4)seq.push(null)
  return result(slug,{sourcePages:pages.length,blankPositions:seq.length-pages.length,sheetsPerCopy:seq.length/4,sheets:Array.from({length:seq.length/4},(_,i)=>({sheet:i+1,front:[seq[seq.length-1-2*i],seq[2*i]],back:[seq[2*i+1],seq[seq.length-2-2*i]]}))},"json","Left-to-right saddle stitching. Each pair lists the left then right page. Null means a blank.")
 }
 if(is(slug,"pdf-object-inspector","pdf-structure-analyzer","pdf-stream-inspector","extract-fonts-from-pdf","extract-color-profiles","pdf-signature-inspector","pdf-signature-timestamp-inspector","pdf-bleed-checker","pdf-print-readiness-checker"))return await inspectRaw(slug,bytes,pages)
 if(is(slug,"pdf-metadata-viewer","pdf-metadata-to-json","extract-metadata-from-pdf","pdf-version-checker","pdf-properties-viewer","pdf-metadata-privacy-checker","pdf-archival-declaration","pdf-ua-declaration")){
  const m=await metadata(doc)
  if(slug==="pdf-version-checker")return result(slug,{headerVersion:match[1],parserVersion:m.info.PDFFormatVersion})
  if(slug==="pdf-properties-viewer")return result(slug,{name:file.name,bytes:file.size,pages:doc.numPages,fingerprints:doc.fingerprints,...m})
  if(slug==="pdf-metadata-privacy-checker")return result(slug,{informationFields:Object.fromEntries(Object.entries(m.info).filter(([k])=>/author|producer|creator|date|subject|title|custom|keyword/i.test(k))),xmpFields:Object.fromEntries(Object.entries(m.xmp).filter(([k])=>/creator|date|history|author|credit|contact|gps|identifier|documentid|instanceid/i.test(k)))},"json","Screens declared metadata. Page content, embedded files and images can carry additional private information.")
  if(slug.includes("declaration")){const prefix=slug.includes("archival")?"pdfaid:":"pdfuaid:";return result(slug,{declarations:Object.fromEntries(Object.entries(m.xmp).filter(([k])=>k.startsWith(prefix)))},"json","Metadata declaration only. This result does not certify PDF/A or PDF/UA conformance.")}
  return result(slug,m)
 }
 if(is(slug,"extract-bookmarks-from-pdf","pdf-bookmark-inspector"))return result(slug,(await doc.getOutline())||[])
 if(is(slug,"extract-pdf-form-fields","pdf-form-field-analyzer","pdf-form-data-to-csv","pdf-form-data-to-json")){
  const rows=await fieldsFor(doc)
  if(slug.endsWith("csv"))return result(slug,csv([["Field","Type","Value","Read only","Required"],...rows.map(f=>[f.name,f.type,Array.isArray(f.value)?f.value.join(", "):f.value,f.readOnly,f.required])]),"csv")
  if(slug==="pdf-form-field-analyzer"){const byType:Record<string,number>={};for(const x of rows)byType[String(x.type)]=(byType[String(x.type)]||0)+1;return result(slug,{widgets:rows.length,countsByType:byType,fields:rows})}
  return result(slug,rows)
 }
 if(is(slug,"pdf-permission-checker","pdf-security-analyzer","pdf-encryption-checker")){
  const meta=await metadata(doc),allowed=await doc.getPermissions()
  const security={securityFilter:meta.info.EncryptFilterName||null,encrypted:!!meta.info.EncryptFilterName,declaredPermissions:allowed?Object.fromEntries(Object.entries(js.PermissionFlag).filter(([,v])=>typeof v==="number").map(([k,v])=>[k,allowed.has(v)])):null}
  return result(slug,slug==="pdf-security-analyzer"?{...security,javascriptActionsPresent:await doc.hasJSActions(),catalogAttachmentCount:(await doc.getAttachments())?.size||0,formFields:(await doc.getFieldObjects())?.size||0}:security,"json","Permission flags describe the document settings. A null permission list means no restriction flags were returned.")
 }
 if(slug==="pdf-search-tool"&&!opts.query.trim())throw Error("Enter a phrase to search for.")
 if(slug==="pdf-dpi-calculator"&&(!Number.isFinite(opts.dpi)||opts.dpi<=0||opts.dpi>9600))throw Error("Enter a DPI between 1 and 9,600.")
 if(slug==="extract-tables-from-pdf"&&(!Number.isFinite(opts.gap)||opts.gap<0||opts.gap>500))throw Error("Enter a column gap between 0 and 500 points.")
 const mark=slug.includes("accessibility")||slug.includes("tagged")?await doc.getMarkInfo():null
 const attachments=is(slug,"extract-attachments-from-pdf","pdf-embedded-content-checker")
 const seenAttachment=new Set<string>()
 const attach=async(id:string,label:string,content:Uint8Array|null|undefined,page:number|null)=>{
  if(seenAttachment.has(id))return;seenAttachment.add(id)
  const data=content??await doc.getAttachmentContent(id)
  if(data&&slug.startsWith("extract-"))addTo(files,"attachment-"+seenAttachment.size+"-"+fileSafe(label),data)
  results.push({id,name:label,bytes:data?.length??null,page})
 }
 if(attachments)for(const [id,f] of await doc.getAttachments()||[])await attach(id,f.filename,f.content,null)
 const isAcc=is(slug,"pdf-accessibility-checker","pdf-reading-order-checker","pdf-language-checker","pdf-alt-text-checker","pdf-heading-structure-checker","pdf-tagged-content-checker","pdf-accessibility-report")
 const segments:string[]=[],tabular:unknown[][]=[],duplicates=new Map<string,number[]>()
 let totalWords=0,totalChars=0,lastHeading=0
 for(const [index,n] of pages.entries()){
  check();progress(12+Math.round(index/pages.length*81),"Inspecting page "+n+" of "+doc.numPages)
  const page=await doc.getPage(n)
  try{
  if(is(slug,"extract-page-dimensions","pdf-page-size-checker","pdf-page-size-calculator","pdf-dpi-calculator")){
   const dim=dimension(page);results.push(slug==="pdf-dpi-calculator"?{...dim,dpi:opts.dpi,targetWidth:Math.round(dim.widthPt*opts.dpi/72),targetHeight:Math.round(dim.heightPt*opts.dpi/72)}:dim)
  }else if(is(slug,"extract-images-from-pdf","extract-all-images-from-pdf","pdf-image-inspector"))results.push(...await images(page,slug.startsWith("extract-"),files))
  else if(is(slug,"extract-links-from-pdf","pdf-link-checker","extract-annotations-from-pdf")||attachments){
   const notes=await page.getAnnotations()
   if(attachments){for(const x of notes)if(x.subtype==="FileAttachment"&&x.file){const id=x.fileId||x.file.attachmentId||x.file.id||x.id;await attach(id,x.file.filename||"embedded-file",x.file.content,n)}}
   else if(slug==="extract-annotations-from-pdf"){for(const a of notes)results.push({page:n,id:a.id,type:a.subtype,rect:a.rect,author:a.titleObj?.str||null,contents:a.contentsObj?.str||null,modified:a.modificationDate||null,url:a.url||null})}
   else for(const a of notes)if(a.subtype==="Link")results.push(linkRow(a,n))
  }else if(is(slug,"validate-pdf","pdf-integrity-checker")){
   const op=await page.getOperatorList();results.push({page:n,parsed:true,drawingOperators:op.fnArray.length})
  }else if(slug==="pdf-javascript-detector"){
   const actions=await page.getJSActions();if(actions?.size)results.push({page:n,eventNames:[...actions.keys()]})
  }else if(slug==="pdf-ink-usage-estimator"){
   const base=page.getViewport({scale:1}),v=page.getViewport({scale:320/Math.max(base.width,base.height)}),c=document.createElement("canvas");c.width=Math.max(1,Math.ceil(v.width));c.height=Math.max(1,Math.ceil(v.height))
   try{await page.render({canvas:c,viewport:v,background:"#ffffff"}).promise;const a=c.getContext("2d")!.getImageData(0,0,c.width,c.height).data;let ink=0;for(let i=0;i<a.length;i+=4)ink+=1-(.2126*a[i]+.7152*a[i+1]+.0722*a[i+2])/255;results.push({page:n,sampledWidth:c.width,sampledHeight:c.height,meanOpticalDarknessPercent:compact(ink/(c.width*c.height)*100)})}finally{c.width=c.height=1}
  }else{
   const text=await pageText(page),word=wordCount(text.text),chars=Array.from(text.text).length;totalWords+=word;totalChars+=chars
   if(isAcc){const tags=flatten(await page.getStructTree() as Region|null);const language=text.lang||null
    const headings=tags.filter(t=>/^H[1-6]$/.test(t.role)).map(t=>{const level=+t.role[1],skipped=lastHeading>0&&level>lastHeading+1;lastHeading=level;return {level,skippedLevel:skipped}})
    const figures=tags.filter(t=>t.role==="Figure").map(t=>({alt:t.alt,hasDescription:!!t.alt?.trim()}))
    if(slug==="pdf-heading-structure-checker")results.push({page:n,headings})
    else if(slug==="pdf-alt-text-checker")results.push({page:n,taggedFigures:figures})
    else if(slug==="pdf-language-checker")results.push({page:n,documentLanguage:language,taggedLanguages:[...new Set(tags.map(t=>t.lang).filter(Boolean))]})
    else if(slug==="pdf-reading-order-checker")results.push({page:n,tagSequence:tags,sampleText:text.text.slice(0,1600)})
    else results.push({page:n,language,extractableCharacters:chars,tagged:!!tags.length,roles:tags.map(t=>t.role),headings,figures})
   }else if(is(slug,"extract-text-from-pdf","extract-page-text-by-range"))segments.push("Page "+n+"\n"+text.text)
   else if(slug==="extract-tables-from-pdf"){const extracted=table(text.items,opts.gap);for(const row of extracted)tabular.push([n,...row])}
   else if(slug==="pdf-text-to-json")results.push({page:n,text:text.text,items:text.items})
   else if(slug==="pdf-font-inspector")results.push({page:n,fonts:Object.keys(text.styles).map(k=>({id:k,...text.styles[k]}))})
   else if(slug==="pdf-search-tool"){const s=text.text.toLocaleLowerCase(),q=opts.query.trim().toLocaleLowerCase();let i=0;while((i=s.indexOf(q,i))>=0){results.push({page:n,offset:i,excerpt:text.text.slice(Math.max(0,i-40),i+q.length+70)});i+=q.length;if(results.length>30000)throw Error("More than 30,000 results. Narrow your page range or query.")}}
   else if(slug==="pdf-duplicate-content-checker"){if(text.text.trim()){const k=await digest(new TextEncoder().encode(text.text.normalize().toLowerCase().replace(/\s+/g," ").trim()),"SHA-256");duplicates.set(k,[...(duplicates.get(k)||[]),n])}}
   else if(slug==="pdf-content-analyzer")results.push({page:n,words:word,characters:chars,annotations:(await page.getAnnotations()).length,rasterImages:(await images(page,false,files)).length})
   else if(slug==="pdf-word-counter")results.push({page:n,words:word})
   else if(slug==="pdf-character-counter")results.push({page:n,characters:chars,withoutWhitespace:Array.from(text.text.replace(/\s/gu,"")).length})
   else if(slug==="pdf-text-selection-checker")results.push({page:n,hasEmbeddedText:!!text.text.trim(),characters:chars})
   else if(slug==="pdf-page-data-extractor")results.push({...dimension(page),words:word,characters:chars})
   else throw Error("This inspection has no registered processing engine.")
  }
  }finally{page.cleanup()}
 }
 if(segments.length)return result(slug,segments.join("\n\n"),"txt","Extracts the embedded text layer. Image-only pages require OCR.")
 if(slug==="extract-tables-from-pdf"){const count=Math.max(0,...tabular.slice(0,20000).map(r=>r.length-1));return result(slug,csv([["Page",...Array.from({length:count},(_,i)=>"Column "+(i+1))],...tabular]),"csv","Spatial reconstruction of aligned text. Image-only tables, merged cells and irregular columns require review. Detected "+tabular.length+" candidate row(s).")}
 if(is(slug,"extract-images-from-pdf","extract-all-images-from-pdf","extract-attachments-from-pdf"))return archive(slug,files,results,"Archives contain extraction results and a JSON manifest. Vector drawings and stencil masks are separate from raster images.")
 if(isAcc)return result(slug,{markInfo:mark,pages:results},"json","Automated screening of available tags and embedded text. Reading order, meaning and formal accessibility conformance need manual review.")
 if(slug==="pdf-javascript-detector")return result(slug,{documentOrFieldActionsPresent:await doc.hasJSActions(),documentEvents:[...(await doc.getJSActions())?.keys()||[]],pageActions:results},"json","Reads declared JavaScript actions. It does not execute embedded scripts.")
 if(slug==="pdf-duplicate-content-checker")return result(slug,{groups:[...duplicates.values()].filter(p=>p.length>1)},"json","Matches identical normalized embedded text. Visually different pages can share text.")
 if(slug==="pdf-integrity-checker")return result(slug,{sha256:await digest(bytes,"SHA-256"),pages:results},"json","Successful parsing and a fingerprint describe this file. Authenticity requires a known reference digest or verified signature.")
 if(slug==="pdf-word-counter")return result(slug,{words:totalWords,pages:results})
 if(slug==="pdf-character-counter")return result(slug,{characters:totalChars,pages:results})
 return result(slug,results,"json",slug==="pdf-ink-usage-estimator"?"Composite optical darkness estimates image coverage. Toner consumption varies with the printer and color separations.":undefined)
 }catch(e){if((e as Error).name==="PasswordException")throw Error("This document requires its authorized password. Enter it below and run again.");throw e}
 finally{signal.removeEventListener("abort",abort);await task.destroy().catch(()=>{})}
}


