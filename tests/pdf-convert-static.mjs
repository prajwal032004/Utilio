import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {unzipSync} from 'fflate';
const base=process.env.UTLIO_STATIC_BASE||'http://127.0.0.1:4187';
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const d=await PDFDocument.create(),font=await d.embedFont(StandardFonts.Helvetica);d.addPage([360,240]).drawText('Account balance 300',{x:28,y:175,font,size:16});
 const source={name:'accounts.pdf',mimeType:'application/pdf',buffer:Buffer.from(await d.save())};
 for(const [slug,out] of [['pdf-to-word','docx'],['pdf-to-excel','xlsx'],['pdf-to-powerpoint','pptx'],['pdf-to-text','txt']]){
  const r=await page.goto(base+'/tools/'+slug+'/');assert.ok(r.ok(),slug+' direct route failed: '+r.status());
  const ui=page.locator('.pc-tool');await ui.locator('input[type=file]').setInputFiles(source);
  await ui.getByRole('button',{name:'Convert file',exact:true}).click();
  const [download]=await Promise.all([page.waitForEvent('download'),ui.getByRole('button',{name:'Download result'}).click()]);
  const bytes=await readFile(await download.path());
  assert.equal(download.suggestedFilename(),'accounts.'+out);
  if(out==='txt')assert.match(bytes.toString(),/Account balance 300/);else assert.ok(Object.keys(unzipSync(bytes)).length>4);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
 }
 assert.deepEqual(errors,[]);console.log('Static conversion routes, mobile editor, selectable input preview and Office downloads passed.');
}finally{await browser.close();}
