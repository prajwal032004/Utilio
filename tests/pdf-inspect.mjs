import {chromium} from "playwright"
import {build} from "esbuild"
import {PDFDocument,PDFName,PDFString,StandardFonts} from "pdf-lib"
import {unzipSync} from "fflate"
import {createHash} from "node:crypto"
import {createServer} from "node:http"
import {readFile} from "node:fs/promises"
import {resolve,sep,extname} from "node:path"
import {once} from "node:events"
import assert from "node:assert/strict"
import sharp from "sharp"
import {AxeBuilder} from "@axe-core/playwright"

const pdf=await PDFDocument.create();pdf.setTitle("Studio report");pdf.setAuthor("UTLIO QA");pdf.setLanguage("en-GB")
const font=await pdf.embedFont(StandardFonts.Helvetica)
const png=await sharp({create:{width:12,height:8,channels:4,background:{r:15,g:85,b:240,alpha:1}}}).png().toBuffer()
const image=await pdf.embedPng(png)
for(let n=0;n<2;n++){const p=pdf.addPage([400,500]);p.drawText("Fruit inventory",{x:20,y:450,size:15,font})
 for(const [row,a,b] of [[0,"Item","Units"],[1,"Apricots","15"],[2,"Pears","42"]]){p.drawText(a,{x:20,y:380-row*24,size:12,font});p.drawText(b,{x:190,y:380-row*24,size:12,font})}
 if(!n){p.drawImage(image,{x:20,y:170,width:120,height:80});const note=pdf.context.obj({Type:"Annot",Subtype:"Link",Rect:[10,8,90,24],A:{S:"URI",URI:PDFString.of("https://example.org/fixture")}});p.node.addAnnot(pdf.context.register(note));p.setBleedBox(0,0,400,500);p.setTrimBox(10,10,380,480)}}
const embeddedBytes=new TextEncoder().encode("page-note-contents"),fs=pdf.context.register(pdf.context.obj({Type:"Filespec",F:PDFString.of("annotation.txt"),EF:{F:pdf.context.register(pdf.context.flateStream(embeddedBytes,{Type:"EmbeddedFile"}))}}))
pdf.getPages()[1].node.addAnnot(pdf.context.register(pdf.context.obj({Type:"Annot",Subtype:"FileAttachment",Rect:[10,10,20,20],FS:fs})))
const form=pdf.getForm(),field=form.createTextField("reference");field.setText("QA-149");field.addToPage(pdf.getPages()[0],{x:20,y:60,width:80,height:20})
await pdf.attach(new TextEncoder().encode("hello attachment"),"readme.txt",{mimeType:"text/plain"})
const bytes=Buffer.from(await pdf.save()),expectedHash=createHash("sha256").update(bytes).digest("hex")
const code=`import {inspectPdf,defaultInspect,decodeBase64,resolvePages} from "./lib/pdf-inspect-engine";import {pdfInspectTools} from "./lib/pdf-inspect-tools";window.engine={inspectPdf,defaultInspect,decodeBase64,resolvePages,tools:pdfInspectTools};`
const bundle=await build({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,platform:"browser",format:"esm",target:"es2022",write:false,minify:true,define:{"process.env.NODE_ENV":'"production"'}})
const root=resolve("public")
const server=createServer(async(req,res)=>{try{const p=new URL(req.url,"http://localhost").pathname;if(p==="/")return res.writeHead(200,{"content-type":"text/html"}).end('<title>PDF inspection fixtures</title><script type="module" src="/app.js"></script>');if(p==="/app.js")return res.writeHead(200,{"content-type":"application/javascript"}).end(bundle.outputFiles[0].contents);const target=resolve(root,"."+p);if(!target.startsWith(root+sep))return res.writeHead(403).end();const contents=await readFile(target);res.writeHead(200,{"content-type":extname(p)===".mjs"?"application/javascript":extname(p)===".wasm"?"application/wasm":"application/octet-stream"}).end(contents)}catch{res.writeHead(404).end()}})
server.listen(0,"127.0.0.1");await once(server,"listening")
const browser=await chromium.launch({headless:true,channel:"chrome"})
try{
 const ctx=await browser.newContext(),page=await ctx.newPage();await page.goto("http://127.0.0.1:"+server.address().port)
 await page.waitForFunction(()=>!!window.engine)
 const outputs=await page.evaluate(async base64=>{
  const {tools,decodeBase64,inspectPdf,defaultInspect,resolvePages}=window.engine
  const file=decodeBase64(base64),out={}
  for(const {slug} of tools){
   try{const r=await inspectPdf(slug,file,{...defaultInspect,query:"Pears"},new AbortController().signal,()=>{})
   let zipped
   if(r.filename.endsWith(".zip"))zipped=btoa(String.fromCharCode(...new Uint8Array(await r.blob.arrayBuffer())))
   out[slug]={text:r.text,zipped,filename:r.filename}}
   catch(e){throw Error(slug+": "+e.message)}
  }
  try{resolvePages("7-3",10);throw Error("Range accepted.")}catch(e){if(e.message==="Range accepted.")throw e}
  return out
 },bytes.toString("base64"))
 const parsed=s=>JSON.parse(outputs[s].text)
 assert.equal(parsed("pdf-page-counter").pages,2)
 assert.equal(parsed("pdf-sha-256-generator").hex,expectedHash)
 assert.equal(outputs["pdf-to-base64"].text,bytes.toString("base64"))
 assert.equal(parsed("pdf-metadata-viewer").info.Title,"Studio report")
 assert.equal(parsed("extract-links-from-pdf")[0].url,"https://example.org/fixture")
 assert.match(outputs["extract-tables-from-pdf"].text,/"1","Pears","42"/)
 assert.match(outputs["pdf-form-data-to-csv"].text,/QA-149/)
 assert.equal(parsed("pdf-language-checker").pages[0].documentLanguage,"en-GB")
 assert.ok(parsed("pdf-word-counter").words>=15)
 assert.ok(parsed("pdf-cross-reference-checker").inFile)
 assert.equal(parsed("pdf-dpi-calculator")[0].targetWidth,1667)
 const imgZip=unzipSync(Buffer.from(outputs["extract-images-from-pdf"].zipped,"base64")),key=Object.keys(imgZip).find(k=>k.endsWith(".png"));assert.ok(key)
 const raster=await sharp(imgZip[key]).raw().toBuffer({resolveWithObject:true});assert.equal(raster.info.width,12);assert.deepEqual([...raster.data.subarray(0,3)],[15,85,240])
 const attZip=unzipSync(Buffer.from(outputs["extract-attachments-from-pdf"].zipped,"base64"));assert.equal(Buffer.from(attZip[Object.keys(attZip).find(k=>k.endsWith("readme.txt"))]).toString(),"hello attachment")
 assert.equal(Buffer.from(attZip[Object.keys(attZip).find(k=>k.endsWith("annotation.txt"))]).toString(),"page-note-contents")
 if(process.env.UTLIO_INSPECT_ORIGIN){
  const tool="extract-tables-from-pdf";await page.goto(process.env.UTLIO_INSPECT_ORIGIN+"/tools/"+tool+"/")
  const panel=page.getByRole("region",{name:"PDF inspection workspace"})
  await panel.getByLabel("PDF to inspect").setInputFiles({name:"tables.pdf",mimeType:"application/pdf",buffer:bytes})
  await panel.getByLabel("Page range").fill("1")
  await panel.getByRole("button",{name:"Run tool"}).click()
  await panel.getByLabel("Inspection result").waitFor();assert.match(await panel.getByLabel("Inspection result").innerText(),/Apricots/)
  const d=page.waitForEvent("download");await panel.getByRole("button",{name:"Download CSV"}).click();const download=await d;assert.match(await readFile(await download.path(),"utf8"),/"1","Pears","42"/)
  await panel.getByRole("button",{name:"Open document preview"}).click();await panel.locator("canvas").first().waitFor()
  await panel.getByRole("button",{name:"Close document preview"}).click()
  for(const width of [390,768,1440]){await page.setViewportSize({width,height:840});assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1))}
  const axe=await new AxeBuilder({page}).include(".pdi").withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();assert.deepEqual(axe.violations.map(v=>v.id),[])
 }
 console.log("Verified "+Object.keys(outputs).length+" independent PDF inspection routes against real PDF.js output, embedded image pixel values, attached file bytes, table cells, fields, checksums, metadata and geometry.")
}finally{await browser.close();server.close()}



