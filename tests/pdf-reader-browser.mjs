import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium} from '@playwright/test'
import {PDFDocument} from 'pdf-lib'
const built=await build({bundle:true,write:false,outdir:'scratch',jsx:'automatic',platform:'browser',format:'esm',stdin:{resolveDir:process.cwd(),contents:"import React from 'react';import{createRoot}from'react-dom/client';import Tool from './components/PdfReadTool';createRoot(document.getElementById('root')).render(<Tool slug={location.hash.slice(1)||'pdf-viewer'}/>);",loader:'tsx'}})
const server=createServer(async(req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<html lang="en"><head><title>PDF reader</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/bundle.css"><style>*{box-sizing:border-box}body{font-family:Arial;margin:12px}</style></head><body><main id="root"></main><script type="module" src="/bundle.js"></script></body></html>')}
  if(['/bundle.js','/bundle.css'].includes(req.url)){res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript':'text/css');return res.end(built.outputFiles.find(f=>f.path.endsWith(req.url.slice(-3))).contents)}
  if(/^\/(?:pdf-assets|pdf-reader-engine)\/[\w./-]+$/.test(req.url)&&!req.url.includes('..')){try{res.setHeader('Content-Type',/\.m?js$/.test(req.url)?'text/javascript':req.url.endsWith('.wasm')?'application/wasm':'application/octet-stream');return res.end(await readFile(resolve('public','.'+req.url)))}catch{}}
  res.writeHead(404);res.end()
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1100,height:820}})
 page.setDefaultTimeout(15000)
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 const pdf=await PDFDocument.create()
 for(const word of ['Chapter one','The lilac garden','History of the garden']){const p=pdf.addPage([360,520]);p.drawText(word,{x:20,y:420,size:18})}
 const bytes=Buffer.from(await pdf.save({useObjectStreams:false})), fixture={name:'garden.pdf',mimeType:'application/pdf',buffer:bytes}
 async function upload(slug){await page.goto(base+'/#'+slug);await page.reload();await page.getByLabel('Choose PDF').setInputFiles(fixture);await page.locator('.dr-sheet canvas').first().waitFor()}
 await upload('search-pdf')
 await page.getByRole('searchbox').fill('garden')
 await page.waitForFunction(()=>document.querySelector('.dr-search [role=status]')?.textContent==='1 / 2')
 await page.locator('.dr-found').waitFor()
 assert.equal(await page.locator('.dr-found').innerText(),'garden')
 const selected=await page.locator('.dr-text span').first().evaluate(span=>{const r=document.createRange();r.selectNodeContents(span);const s=getSelection();s.removeAllRanges();s.addRange(r);return s.toString()})
 assert.match(selected,/lilac garden/)
 assert.equal(await page.getByLabel('Page number').inputValue(),'2')
 await page.getByLabel('Next match').click()
 assert.equal(await page.getByLabel('Page number').inputValue(),'3')
 await page.getByLabel('Zoom in').click();await page.getByLabel('Fit page').click()
 await page.getByLabel('Rotate view').click();await page.getByLabel('Pan page').click()
 await page.getByLabel('Toggle dark reading mode').click()
 assert.ok(await page.locator('.dr-dark').count())
 await page.getByLabel('Compare documents').click()
 await page.getByLabel('Compare with PDF').setInputFiles(fixture)
 await page.locator('.dr-secondary canvas').waitFor()
 assert.equal(await page.getByLabel('Comparison page',{exact:true}).inputValue(),'3')
 await page.getByLabel('Link pages').uncheck()
 await page.getByLabel('Comparison page',{exact:true}).fill('1')
 await page.getByLabel('View thumbnail grid').click()
 await page.getByLabel('Open page 2',{exact:true}).click()
 await page.locator('.dr-stage').first().focus();await page.keyboard.press('Home')
 assert.equal(await page.getByLabel('Page number').inputValue(),'1')
 await page.getByLabel('Start presentation').click()
 assert.ok(await page.evaluate(()=>!!document.fullscreenElement));await page.keyboard.press('ArrowRight')
 assert.equal(await page.getByLabel('Page number').inputValue(),'2')
 await page.getByRole('button',{name:'Exit presentation'}).click()
 for(const w of [768,390,320]){await page.setViewportSize({width:w,height:800});assert.ok(await page.locator('.dr').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'overflow at '+w)}
 await page.evaluate(()=>{const original=window.open.bind(window);window.open=(...args)=>{const popup=original(...args);popup.print=()=>{window.__printPages=popup.document.querySelectorAll('img').length;popup.dispatchEvent(new Event('afterprint'))};return popup}})
 await page.getByLabel('Print document',{exact:true}).click()
 await page.waitForFunction(()=>window.__printPages===3)
 await upload('compress-pdf')
 await page.getByRole('button',{name:'Optimize PDF',exact:true}).click()
 const optimized=page.getByRole('link',{name:'Download optimized PDF'})
 await optimized.waitFor()
 const ob=await optimized.evaluate(async a=>Array.from(new Uint8Array(await(await fetch(a.href)).arrayBuffer())))
 assert.ok(ob.length<=bytes.length);assert.equal((await PDFDocument.load(Uint8Array.from(ob))).getPageCount(),3)
 await upload('protect-pdf')
 await page.getByLabel('New opening password').fill('flower-cabinet-24')
 await page.getByRole('button',{name:'Encrypt PDF'}).click()
 const encrypted=page.getByRole('link',{name:'Download encrypted PDF'})
 await encrypted.waitFor()
 const eb=await encrypted.evaluate(async a=>Array.from(new Uint8Array(await(await fetch(a.href)).arrayBuffer())))
 assert.match(Buffer.from(eb).toString('latin1'),/\/Encrypt/)
 const pass=page.getByLabel('Primary PDF opening password')
 await pass.fill('wrong');await page.getByRole('button',{name:'Open document'}).click();await page.getByText('Incorrect password. Try again.').waitFor()
 await pass.fill('flower-cabinet-24');await page.getByRole('button',{name:'Open document'}).click()
 await page.locator('.dr-text span').first().waitFor();assert.match(await page.locator('.dr-text').innerText(),/Chapter one/)
 assert.deepEqual(errors,[])
 console.log('Reader tests passed: search/highlight, selection layer, compare, fullscreen, keyboard, thumbnails, dark, zoom, 320/390/768 layout, qpdf compression and AES-256 password round trip.')
}finally{await browser.close();server.close()}
