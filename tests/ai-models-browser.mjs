import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { chromium } from '@playwright/test'
const publicRoot=resolve('public')
const server=createServer(async(req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>Local image model tests</title>')}
  const file=resolve(publicRoot,'.'+new URL(req.url,'http://localhost').pathname)
  if(!file.startsWith(publicRoot+sep)){res.writeHead(404);return res.end()}
  try{const data=await readFile(file);res.setHeader('Content-Type',file.endsWith('.mjs')?'text/javascript':file.endsWith('.wasm')?'application/wasm':'application/octet-stream');res.end(data)}catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:'+server.address().port)
  page.on('console',msg=>console.log(msg.text()))
  for(const mode of ['upscale','style','remove','expand']){
    const result=await page.evaluate(async mode=>{
      const w=72,h=64,c=new OffscreenCanvas(w,h),ctx=c.getContext('2d')
      const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#de9966');grad.addColorStop(1,'#364c91')
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);ctx.fillStyle='#fafafa';ctx.fillRect(29,24,15,16)
      const blob=await c.convertToBlob({type:'image/png'}),file=new File([blob],'fixture.png',{type:'image/png'})
      const worker=new Worker('/ai-models/image-lab.mjs',{type:'module'})
      const data=await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{worker.terminate();reject(Error('Inference timed out.'))},180000)
        worker.onmessage=({data})=>{if(data.label){console.log(data.label);return}clearTimeout(timer);worker.terminate();if(data.error)reject(Error(data.error));else resolve(data)}
        worker.onerror=e=>{clearTimeout(timer);worker.terminate();reject(Error(e.message))}
        worker.postMessage({mode,file,margin:.25,edges:['right','top'],strength:.85,strokes:[{size:40,points:[[.5,.5]]}]})
      })
      const image=await createImageBitmap(data.blob),ow=image.width,oh=image.height
      const orig=new OffscreenCanvas(ow,oh).getContext('2d');orig.imageSmoothingQuality='high';orig.drawImage(c,0,0,ow,oh)
      const diffCanvas=new OffscreenCanvas(ow,oh).getContext('2d');diffCanvas.drawImage(image,0,0);image.close()
      const before=orig.getImageData(0,0,ow,oh).data,after=diffCanvas.getImageData(0,0,ow,oh).data
      let changed=0,border=0,center=0
      for(let i=0;i<ow*oh;i++){const delta=Math.abs(before[4*i]-after[4*i])+Math.abs(before[4*i+1]-after[4*i+1])+Math.abs(before[4*i+2]-after[4*i+2]);if(delta>4)changed++;const x=i%ow,y=Math.floor(i/ow);if(delta&&(x<2||y<2||x>=ow-2||y>=oh-2))border++;if(x===Math.floor(ow/2)&&y===Math.floor(oh/2))center=delta}
      let interiorChanged=0,generated=0
      if(mode==='expand'){
        const top=16
        const source=ctx.getImageData(0,0,w,h).data
        for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
          const inside=x<w&&y>=top
          const sx=x<w?x:2*w-x-1,sy=y>=top?y-top:top-y-1
          const a=4*(y*ow+x),b=4*(sy*w+sx)
          const difference=Math.abs(after[a]-source[b])+Math.abs(after[a+1]-source[b+1])+Math.abs(after[a+2]-source[b+2])
          if(inside&&difference>0)interiorChanged++
          if(!inside&&difference>4)generated++
        }
      }
      return {ow,oh,changed,border,center,interiorChanged,generated}
    },mode)
    console.log(mode,result)
    assert.equal(result.ow,mode==='upscale'?216:mode==='expand'?90:72);assert.equal(result.oh,mode==='upscale'?192:mode==='expand'?80:64)
    assert.ok(result.changed>50)
    if(mode==='expand'){assert.equal(result.interiorChanged,0);assert.ok(result.generated>100)}
    if(mode==='remove'){assert.equal(result.border,0);assert.ok(result.center>20)}
  }
}finally{await browser.close();server.close()}
