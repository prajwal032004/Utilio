import {chromium} from "playwright"
import {build} from "esbuild"
import {readFile} from "node:fs/promises"
import {createServer} from "node:http"
import {once} from "node:events"
import {resolve,extname,sep} from "node:path"
import assert from "node:assert/strict"
import {AxeBuilder} from "@axe-core/playwright"
const bundle=await build({stdin:{contents:`import React,{useState} from "react";import {createRoot} from "react-dom/client";import Portrait from "./components/PortraitAiStudio";function App(){const [file,set]=useState(null);return <><input id="source" aria-label="Choose portrait" type="file" onChange={e=>set(e.target.files[0])}/>{file&&<Portrait file={file} tool="ai-lipstick" onApply={result=>{window.applied=result;set(null)}}/>}</>}createRoot(document.querySelector("main")).render(<App/>);`,resolveDir:process.cwd(),loader:"tsx"},jsx:"automatic",define:{"process.env.NODE_ENV":JSON.stringify("production")},bundle:true,write:false,outdir:"portrait-tests",minify:true})
const root=resolve("public")
const server=createServer(async(req,res)=>{
 try{
  const pathname=new URL(req.url,"http://localhost").pathname
  if(pathname==="/"){res.setHeader("Content-Type","text/html");return res.end('<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portrait QA</title><style>:root{--ink:#25242d;--surface:#fffefa;--bg:#faf9f6;--line:#dfded9;--muted:#676570;--accent:#6744cc}body{font-family:Arial}</style><link rel="stylesheet" href="/app.css"></head><body><main></main><script src="/app.js"></script></body></html>')}
  const mime={".mjs":"application/javascript",".js":"application/javascript",".wasm":"application/wasm",".css":"text/css",".png":"image/png"}
  res.setHeader("Content-Type",mime[extname(pathname)]||"application/octet-stream")
  if(pathname==="/app.js"||pathname==="/app.css")return res.end(bundle.outputFiles.find(f=>f.path.endsWith(extname(pathname))).contents)
  const target=resolve(root,"."+pathname)
  if(!target.startsWith(root+sep))return res.writeHead(403).end()
  return res.end(await readFile(target))
 }catch{res.writeHead(404).end()}
})
server.listen(0,"127.0.0.1");await once(server,"listening")
const browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader"]})
try{
 const ctx=await browser.newContext({viewport:{width:1200,height:860},acceptDownloads:true})
 const page=await ctx.newPage(),errors=[],external=[]
 page.on("pageerror",e=>errors.push(e.message))
 page.on("console",m=>{if(m.type()==="error"||m.type()==="warning")console.log(m.type(),m.text().slice(0,190))})
 const origin=process.env.UTLIO_PORTRAIT_URL||"http://127.0.0.1:"+server.address().port+"/"
 page.on("request",r=>{if(/^http/.test(r.url())&&new URL(r.url()).origin!==new URL(origin).origin)external.push(r.url())})
 await page.goto(origin,{waitUntil:"domcontentloaded"})
 if(process.env.UTLIO_PORTRAIT_NO_WORKER==="1")await page.evaluate(()=>Object.defineProperty(window,"Worker",{configurable:true,value:undefined}))
 await page.evaluate(()=>{window.phaseLog=[];const collect=()=>{const meter=document.querySelector(".pai [role=progressbar]");if(!meter)return;const k=meter.getAttribute("aria-valuenow")+" "+meter.getAttribute("aria-label");if(!window.phaseLog.includes(k))window.phaseLog.push(k)};new MutationObserver(collect).observe(document.body,{attributes:true,subtree:true,childList:true,characterData:true})})
 const upload=page.locator('input[type="file"]').first(),studio=page.getByRole("region",{name:"AI portrait studio"})
 await upload.setInputFiles("tests/fixtures/portrait-astronaut.png")
 await studio.getByText(/1 face detected/).waitFor({timeout:100000}).catch(async err=>{throw Error(await studio.innerText(),{cause:err})})
 await studio.getByRole("button",{name:"Download PNG",exact:true}).waitFor()
 await page.waitForFunction(()=>!document.querySelector(".pai [role=progressbar]"))
 const phases=await page.evaluate(()=>window.phaseLog);console.log("Observed progress",phases)
 for(const state of ["8 Decoding portrait","45 Initializing face detector","75 Detecting facial landmarks","92 Rendering portrait preview"])assert.ok(phases.includes(state),"Missing portrait phase "+state)
 console.log(await studio.locator("header small").innerText())
 const result=studio.getByRole("button",{name:"Download PNG",exact:true}),reset=studio.getByRole("button",{name:"Reset adjustments"})
 const canvas=studio.locator("canvas")
 const remember=()=>canvas.evaluate(c=>{window.untouched=c.getContext("2d").getImageData(0,0,c.width,c.height).data})
 await reset.click()
 await page.waitForFunction(()=>document.querySelector(".pai-control b").textContent==="0%")
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 await remember()
 for(const name of ["Skin smoothing","Teeth whitening","Eye brightening","Lipstick","Blush"]){
  await reset.click()
  await studio.getByRole("slider",{name,exact:true}).focus();await page.keyboard.press("End")
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const {changed,outside}=await canvas.evaluate(c=>{const baseline=window.untouched,actual=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let changed=0,outside=0;for(let i=0;i<actual.length;i+=4){if(actual[i]!==baseline[i]||actual[i+1]!==baseline[i+1]||actual[i+2]!==baseline[i+2]){changed++;if(i<512*40*4)outside++}}return {changed,outside}})
  assert.ok(changed>5,name+" did not change measurable pixels")
  assert.ok(changed<16000,name+" affected too much of the photograph")
  assert.equal(outside,0)
  console.log(name+" changed "+changed+" localized pixels")
 }
 const p=page.waitForEvent("download");await result.click();const d=await p,bytes=await readFile(await d.path());assert.equal(bytes.readUInt32BE(16),512);assert.equal(bytes.readUInt32BE(20),512)
 const match=await page.evaluate(async src=>{const i=new Image();i.src="data:image/png;base64,"+src;await i.decode();const canvas=document.querySelector(".pai canvas"),c=document.createElement("canvas");c.width=i.width;c.height=i.height;const ctx=c.getContext("2d");ctx.drawImage(i,0,0);const a=ctx.getImageData(0,0,512,512).data,b=canvas.getContext("2d").getImageData(0,0,512,512).data;return a.every((v,k)=>v===b[k])},bytes.toString("base64"));assert.ok(match)
 await page.setViewportSize({width:390,height:850});assert.ok(await studio.evaluate(n=>n.scrollWidth<=n.clientWidth+1))
 const audit=await new AxeBuilder({page}).include(".pai").withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();assert.deepEqual(audit.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),[])
 if(!process.env.UTLIO_PORTRAIT_URL){
  const contact=await page.evaluate(async data=>{const im=new Image();im.src="data:image/png;base64,"+data;await im.decode();const c=document.createElement("canvas");c.width=512;c.height=256;const ctx=c.getContext("2d");ctx.drawImage(im,136,26,180,180,0,0,256,256);ctx.drawImage(im,136,26,180,180,256,0,256,256);return c.toDataURL().split(",")[1]},(await readFile("tests/fixtures/portrait-astronaut.png")).toString("base64"))
  await upload.setInputFiles({name:"two-faces.png",mimeType:"image/png",buffer:Buffer.from(contact,"base64")})
  await studio.getByText(/2 faces detected/).waitFor({timeout:12000}).catch(async e=>{throw Error("Multi-face status "+await studio.innerText(),{cause:e})})
  await studio.getByLabel("Face",{exact:true}).selectOption("0")
  await reset.click();await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await remember()
  await studio.getByRole("slider",{name:"Lipstick",exact:true}).focus();await page.keyboard.press("End");await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const halves=await canvas.evaluate(c=>{const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data,b=window.untouched,n=[0,0];for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n[(i/4)%c.width<c.width/2?0:1]++;return n});assert.ok(Math.min(...halves)===0&&Math.max(...halves)>5)
  const blank=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=128;c.height=128;const ctx=c.getContext("2d");ctx.fillStyle="#ccf";ctx.fillRect(0,0,128,128);return c.toDataURL().split(",")[1]})
  await upload.setInputFiles({name:"blank.png",mimeType:"image/png",buffer:Buffer.from(blank,"base64")});await studio.getByText(/No face detected/).waitFor({timeout:60000});assert.ok(await result.isDisabled())
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[])
 console.log("Verified real portrait detection, five face-aware effects, preview/export equality, local-only requests, small viewport and accessibility.")
}finally{await browser.close();server.close()}





