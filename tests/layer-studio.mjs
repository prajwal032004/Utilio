import assert from "node:assert/strict"
import {readFile} from "node:fs/promises"
import {chromium} from "playwright"
import {build} from "esbuild"
import {AxeBuilder} from "@axe-core/playwright"

const fixture=!process.env.UTLIO_LAYER_URL
const origin=process.env.UTLIO_LAYER_URL||"https://utlio.test/"
const browser=await chromium.launch({channel:"chrome",headless:true})
try{
 const ctx=await browser.newContext({viewport:{width:1400,height:1000},acceptDownloads:true});const page=await ctx.newPage()
 page.setDefaultTimeout(25000)
 if(fixture){
  const bundle=await build({stdin:{contents:`import React,{useState} from "react";import {createRoot} from "react-dom/client";import LayerStudio from "./components/LayerStudio";function App(){const [file,setFile]=useState(null);return <><input type="file" aria-label="Choose photo" onChange={e=>setFile(e.target.files[0])}/>{file&&<LayerStudio file={file} tool="image-designer" onApply={result=>{window.applied=result;setFile(null)}}/>}</>}createRoot(document.querySelector("main")).render(<App/>);`,resolveDir:process.cwd(),loader:"tsx"},jsx:"automatic",define:{"process.env.NODE_ENV":JSON.stringify("production")},bundle:true,write:false,outdir:"layer-test",loader:{".woff2":"empty"},minify:true});
  await page.route("https://utlio.test/**",r=>{const path=new URL(r.request().url()).pathname;if(path==="/")return r.fulfill({contentType:"text/html",body:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Designer test</title><style>:root{--ink:#25242d;--surface:#fffefa;--bg:#faf9f6;--line:#dfded9;--muted:#676570;--accent:#6744cc}body{margin:12px}</style><link rel="stylesheet" href="/app.css"><main></main><script src="/app.js"></script></html>`});const ext=path.split(".").pop(),asset=bundle.outputFiles.find(f=>f.path.endsWith("."+ext));return asset?r.fulfill({body:Buffer.from(asset.contents),contentType:ext==="js"?"application/javascript":"text/css"}):r.fulfill({status:404,body:""})})
 }
 await page.goto(origin,{waitUntil:"domcontentloaded",timeout:90000})
 const errors=[];page.on("pageerror",e=>errors.push(e.message))
 const images=await page.evaluate(()=>{
  return ["#f00000","#0000ff"].map(fillStyle=>{const c=document.createElement("canvas");c.width=120;c.height=80;const ctx=c.getContext("2d");ctx.fillStyle=fillStyle;ctx.fillRect(0,0,120,80);return c.toDataURL().split(",")[1]})
 })
 const blob=(i)=>({name:i?"blue.png":"red.png",mimeType:"image/png",buffer:Buffer.from(images[i],"base64")})
 await page.locator("input[type=file]").first().setInputFiles(blob(0))
 const studio=page.getByRole("region",{name:"Layer designer"})
 const btn=name=>studio.getByRole("button",{name,exact:true})
 const board=studio.locator("canvas")
 await board.waitFor()
 const pixel=(x,y)=>board.evaluate((c,[x,y])=>Array.from(c.getContext("2d").getImageData(x,y,1,1).data),[x,y])
 assert.deepEqual(await pixel(60,40),[240,0,0,255])
 await btn("Mask").click()
 const trace=async points=>{await board.scrollIntoViewIfNeeded();const rect=await board.boundingBox();await page.mouse.move(rect.x+points[0][0]*rect.width,rect.y+points[0][1]*rect.height);await page.mouse.down();for(const [x,y] of points.slice(1))await page.mouse.move(rect.x+x*rect.width,rect.y+y*rect.height,{steps:3});await page.mouse.up()}
 await trace([[.05,.1],[.4,.8]]);await btn("Keep selection").click()
 assert.deepEqual(await pixel(20,40),[240,0,0,255]);assert.deepEqual(await pixel(90,40),[0,0,0,0])
 await studio.getByLabel("Add layer photos").setInputFiles(blob(1))
 await btn("blue.png").waitFor()
 await studio.getByLabel("Clip to layer below").check()
 assert.deepEqual(await pixel(20,40),[0,0,255,255]);assert.deepEqual(await pixel(90,40),[0,0,0,0])
 const mp=page.waitForEvent("download");await btn("Save project").click();const md=await mp,maskBytes=await readFile(await md.path())
 const maskJson=JSON.parse(maskBytes.toString());assert.equal(maskJson.scene.layers[0].masks[0].mode,"keep");assert.equal(maskJson.scene.layers[1].clipBelow,true)
 await studio.getByLabel("Open layer project").setInputFiles({name:"mask.utlio.json",mimeType:"application/json",buffer:maskBytes});await studio.getByText("Project opened.",{exact:true}).waitFor()
 assert.deepEqual(await pixel(20,40),[0,0,255,255]);assert.deepEqual(await pixel(90,40),[0,0,0,0])
 await btn("Delete layer").click()
 await btn("Clear layer masks (1)").click()
 await studio.getByLabel("Selection shape").selectOption("Ellipse");await trace([[.25,.25],[.75,.75]])
 await btn("Hide selection").click();assert.deepEqual(await pixel(60,40),[0,0,0,0]);assert.deepEqual(await pixel(20,40),[240,0,0,255]);await btn("Clear layer masks (1)").click()
 await studio.getByLabel("Selection shape").selectOption("Lasso");await trace([[.1,.1],[.8,.1],[.45,.9],[.1,.1]])
 await btn("Keep selection").click();assert.deepEqual(await pixel(50,30),[240,0,0,255]);assert.deepEqual(await pixel(110,70),[0,0,0,0]);await btn("Clear layer masks (1)").click()
 await btn("Stickers").click()
 await btn("Add Spark sticker").click()
 assert.deepEqual(await pixel(60,40),[219,166,255,255])
 const scaleHandle=await btn("Resize selected layer").boundingBox(),widthBefore=Number(await studio.getByLabel("Layer width").inputValue())
 await page.mouse.move(scaleHandle.x+scaleHandle.width/2,scaleHandle.y+scaleHandle.height/2);await page.mouse.down();await page.mouse.move(scaleHandle.x+48,scaleHandle.y+48,{steps:4});await page.mouse.up()
 assert.ok(Number(await studio.getByLabel("Layer width").inputValue())>widthBefore);await btn("Undo layer edit").click()
 await studio.getByLabel("Blend mode").selectOption("multiply")
 assert.deepEqual(await pixel(60,40),[206,0,0,255])
 await btn("Undo layer edit").click()
 assert.deepEqual(await pixel(60,40),[219,166,255,255])
 await btn("Redo layer edit").click()
 await studio.getByLabel("Hide Spark").click()
 assert.deepEqual(await pixel(60,40),[240,0,0,255])
 await btn("Show Spark").click()
 await btn("Delete layer").click()
 await btn("Collage").click()
 await studio.getByLabel("Add layer photos").setInputFiles(blob(1))
 await btn("Columns").click()
 assert.deepEqual(await pixel(20,40),[240,0,0,255]);assert.deepEqual(await pixel(100,40),[0,0,255,255])
 await board.focus();await page.keyboard.press("ArrowRight")
 assert.equal(await studio.getByLabel("Layer center X",{exact:true}).inputValue(),"91")
 await btn("Undo layer edit").click()
 const download=async name=>{const p=page.waitForEvent("download");await btn(name).click();const d=await p;return {name:d.suggestedFilename(),buffer:await readFile(await d.path())}}
 const original=await download("Download PNG")
 const readExport=async png=>page.evaluate(async base64=>{
  const img=new Image();img.src="data:image/png;base64,"+base64;await img.decode()
  const c=document.createElement("canvas");c.width=img.width;c.height=img.height;const ctx=c.getContext("2d");ctx.drawImage(img,0,0)
  return [img.width,img.height,...[20,100].map(x=>Array.from(ctx.getImageData(x,40,1,1).data))]
 },png.buffer.toString("base64"))
 assert.deepEqual(await readExport(original),[120,80,[240,0,0,255],[0,0,255,255]])
 const saved=await download("Save project");const proj=JSON.parse(saved.buffer.toString());assert.equal(proj.assets.length,2);assert.equal(proj.scene.layers.length,2)
 await btn("Draw").click();const bounds=await board.boundingBox(),pt=(x,y)=>[bounds.x+x*bounds.width,bounds.y+y*bounds.height]
 await page.mouse.move(...pt(.10,.3));await page.mouse.down();await page.mouse.move(...pt(.9,.4),{steps:9});await page.mouse.up()
 await btn("Brush stroke").waitFor()
 await btn("Templates").click();await btn("Editorial").click()
 await studio.getByLabel("Text content").fill("STUDIO");await studio.getByLabel("Typeface").selectOption("Mono")
 assert.equal(await studio.getByLabel("Text content").inputValue(),"STUDIO")
 await btn("Duplicate layer").click();await btn("Text copy").waitFor()
 const enriched=await download("Save project");assert.equal(JSON.parse(enriched.buffer.toString()).scene.layers.length,6)
 await studio.getByLabel("Open layer project").setInputFiles({name:saved.name,mimeType:"application/json",buffer:saved.buffer})
 await studio.getByText("Project opened.",{exact:true}).waitFor()
 assert.deepEqual(await readExport(await download("Download PNG")),await readExport(original))
 const bad=Buffer.from(JSON.stringify({...proj,scene:{...proj.scene,width:-1}}))
 await studio.getByLabel("Open layer project").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:bad})
 await studio.getByText("Choose a valid UTLIO layer project, version 1.").waitFor()
 assert.deepEqual(await pixel(20,40),[240,0,0,255])
 await page.setViewportSize({width:390,height:844})
 assert.ok(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 const findings=await new AxeBuilder({page}).include(".ls").withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze()
 assert.deepEqual(findings.violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),[])
 await btn("Apply design").click()
 await studio.waitFor({state:"hidden"})
 assert.deepEqual(errors,[])
 console.log("Layer Studio passed preview/export pixel, blend, drawing, typography, collage, keyboard, project round-trip, invalid project, undo/redo, mobile layout and axe checks.")
}finally{await browser.close()}





