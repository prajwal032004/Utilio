import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {PDFDocument,StandardFonts} from 'pdf-lib';
import {unzipSync} from 'fflate';
import sharp from 'sharp';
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
 const svg=Buffer.from('<svg width="900" height="190"><rect width="900" height="190" fill="white"/><text x="45" y="120" fill="black" font-family="Arial" font-size="58">ACCOUNT BALANCE 300</text></svg>');
 const scan=await sharp(svg).png().toBuffer();
 const scanned=await PDFDocument.create(),img=await scanned.embedPng(scan);
 scanned.addPage([600,126.667]).drawImage(img,{x:0,y:0,width:600,height:126.667});
 await page.goto(base+'/tools/scanned-pdf-to-searchable-pdf/');
 const ui=page.locator('.pc-tool');await ui.locator('input[type=file]').setInputFiles({name:'scan.pdf',mimeType:'application/pdf',buffer:Buffer.from(await scanned.save())});
 await ui.locator('.pc-preview canvas').first().waitFor();
 await ui.getByRole('button',{name:'Recognize text'}).click();await ui.getByLabel('Converted text').waitFor({timeout:90000});
 assert.match(await ui.getByLabel('Converted text').inputValue(),/ACCOUNT BALANCE 300/i);
 await ui.locator('.pc-preview canvas').first().waitFor();
 const [searchable]=await Promise.all([page.waitForEvent('download'),ui.getByRole('button',{name:'Download result'}).click()]);assert.equal(searchable.suggestedFilename(),'scan-searchable.pdf');
 const next=await PDFDocument.load(await readFile(await searchable.path()));assert.equal(next.getPageCount(),1);
 assert.deepEqual(errors,[]);console.log('Static conversion routes, mobile editor, selectable input preview and Office downloads passed.');
}finally{await browser.close();}

