import type {PDFDocumentProxy} from 'pdfjs-dist'
export async function printReaderDocument(doc:PDFDocumentProxy,popup:Window,onProgress:(p:number)=>void,signal:AbortSignal){
  const target=popup.document
  target.title='Print PDF'
  const style=target.createElement('style')
  style.textContent='*{box-sizing:border-box}body{margin:0}img{display:block;max-width:100%;height:auto;break-after:page;margin:auto}img:last-child{break-after:auto}@page{size:auto;margin:0}'
  target.head.append(style)
  const msg=target.createElement('p');msg.textContent='Preparing pages for printing…';target.body.append(msg)
  let pixels=0
  const urls:string[]=[]
  try{
    for(let n=1;n<=doc.numPages;n++){
      if(signal.aborted||popup.closed)throw Error('Print preparation cancelled.')
      const page=await doc.getPage(n),v=page.getViewport({scale:1})
      const scale=Math.min(1.65,Math.sqrt(2200000/(v.width*v.height))),viewport=page.getViewport({scale})
      pixels+=viewport.width*viewport.height
      if(pixels>90000000)throw Error('This print job exceeds the in-browser print limit. Use the system PDF viewer to print the full document.')
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height)
      await page.render({canvas,viewport}).promise
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Unable to prepare this page.')),'image/png'))
      canvas.width=0;canvas.height=0
      if(signal.aborted||popup.closed)throw Error('Print preparation cancelled.')
      const img=target.createElement('img'),url=URL.createObjectURL(blob);urls.push(url);img.src=url;img.alt='Page '+n;img.style.width=v.width+'pt';target.body.append(img);await img.decode();onProgress(n)
    }
    msg.remove()
    popup.addEventListener('afterprint',()=>popup.close(),{once:true})
    popup.focus();popup.print()
  }catch(e){popup.close();throw e}
  finally{for(const url of urls)URL.revokeObjectURL(url)}
}
