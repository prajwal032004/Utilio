import qpdf from './qpdf.js'
self.onmessage=async({data})=>{
  try{
    const {file,mode,password}=data
    if(!['compress-pdf','protect-pdf'].includes(mode)||file.size>128*1024*1024)throw Error('Choose a PDF under 128 MB.')
    const errors=[]
    const mod=await qpdf({noInitialRun:true,locateFile:name=>new URL(name,import.meta.url).href,print:()=>{},printErr:line=>errors.push(String(line))})
    mod.FS.writeFile('/input.pdf',new Uint8Array(await file.arrayBuffer()))
    let args
    if(mode==='protect-pdf'){
      if(!password || new TextEncoder().encode(password).length>127)throw Error('Enter an opening password between 1 and 127 UTF-8 bytes.')
      const owner=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
      args=['--encrypt','--user-password='+password,'--owner-password='+owner,'--bits=256','--']
    }else args=['--object-streams=generate','--stream-data=compress','--recompress-flate','--compression-level=9']
    if(data.sourcePassword)args.push('--password='+data.sourcePassword)
    args.push('/input.pdf','/output.pdf')
    let code
    try{code=mod.callMain(args)}catch(e){if(typeof e.status==='number')code=e.status;else throw e}
    if(code && code!==3)throw Error(errors.some(s=>/password/i.test(s))?'The source PDF needs its correct opening password.':'qpdf could not process this document.')
    const bytes=mod.FS.readFile('/output.pdf')
    const smaller=mode==='compress-pdf'&&bytes.length>=file.size
    self.postMessage({blob:smaller?file:new Blob([bytes],{type:'application/pdf'}),original:smaller})
  }catch(e){self.postMessage({error:e.message||'Unable to process the PDF.'})}
}
