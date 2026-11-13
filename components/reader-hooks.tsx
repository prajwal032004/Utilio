'use client'
import {useEffect,useRef,useState} from 'react'
import type {PDFDocumentProxy, PDFDocumentLoadingTask} from 'pdfjs-dist'

export function useReaderDocument(file:File|null){
  const [doc,setDoc]=useState<PDFDocumentProxy|null>(null),[error,setError]=useState(''),[locked,setLocked]=useState('')
  const resume=useRef<((password:string)=>void)|null>(null)
  useEffect(()=>{
    let task:PDFDocumentLoadingTask|undefined,dead=false
    setDoc(null);setError('');setLocked('');resume.current=null
    if(!file)return
    let url=''
    async function load(){
      if(!file)return
      if(file.size>256*1024*1024)throw Error('Choose a PDF under 256 MB.')
      if(!(await file.slice(0,1024).text()).includes('%PDF-'))throw Error('This file has no PDF signature.')
      const pdf=await import('pdfjs-dist')
      if(dead)return
      url=URL.createObjectURL(file)
      pdf.GlobalWorkerOptions.workerSrc='/pdf-assets/pdf.worker.min.mjs'
      task=pdf.getDocument({url,rangeChunkSize:262144,cMapUrl:'/pdf-assets/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdf-assets/standard_fonts/',iccUrl:'/pdf-assets/iccs/',wasmUrl:'/pdf-assets/wasm/'})
      task.onPassword=(submit:(p:string)=>void,reason:number)=>{if(!dead){resume.current=submit;setLocked(reason===pdf.PasswordResponses.INCORRECT_PASSWORD?'Incorrect password. Try again.':'This PDF needs its opening password.')}}
      const pdfDoc=await task.promise
      if(!dead){setLocked('');setDoc(pdfDoc)}
    }
    void load().catch(e=>{if(!dead)setError(e.message||'Unable to read this PDF.')})
    return()=>{dead=true;resume.current=null;if(task)void task.destroy().catch(()=>{}).finally(()=>{if(url)URL.revokeObjectURL(url)});else if(url)URL.revokeObjectURL(url)}
  },[file])
  return {doc,error,locked,unlock:(pass:string)=>{if(resume.current){const send=resume.current;resume.current=null;setLocked('');send(pass)}}}
}
export function ReaderPassword({label,message,unlock}:{label:string;message:string;unlock:(p:string)=>void}){
  const [pass,setPass]=useState('')
  return <form className="dr-password" onSubmit={e=>{e.preventDefault();unlock(pass);setPass('')}}><p role="status">{message}</p><label>{label} opening password<input aria-label={label+' opening password'} type="password" autoComplete="off" value={pass} onChange={e=>setPass(e.target.value)}/></label><button type="submit" disabled={!pass}>Open document</button></form>
}
export function usePdfSearch(doc:PDFDocumentProxy|null,query:string) {
  const [matches,setMatches]=useState<{page:number;start:number;end:number}[]>([]),[scan,setScan]=useState(''),[truncated,setTruncated]=useState(false)
  useEffect(()=>{
    let dead=false;setMatches([]);setScan('');setTruncated(false)
    const needle=query.trim().toLowerCase()
    if(!needle||!doc)return
    async function search(){
      if(!doc)return
      const hits:{page:number;start:number;end:number}[]=[]
      let skipped=0
      for(let n=1;n<=doc.numPages&&!dead;n++){
        try{
          const page=await doc.getPage(n)
          const content=await page.getTextContent()
          if(dead)return
          const text=content.items.flatMap(item=>'str' in item?[item.str]:[]).join(' ').toLowerCase()
          let i=0
          while((i=text.indexOf(needle,i))!==-1){hits.push({page:n,start:i,end:i+needle.length});i+=needle.length;if(hits.length===1000)break}
        }catch{skipped++}
        if(dead)return
        if(n===1||n%10===0)setScan('Searching page '+n+' of '+doc.numPages+'…')
        if(hits.length>=1000){setTruncated(true);break}
      }
      if(!dead){setMatches(hits);setScan(skipped?'Could not search '+skipped+' page(s).':'')}
    }
    const timer=setTimeout(()=>{setScan('Searching…');void search()},220)
    return()=>{dead=true;clearTimeout(timer)}
  },[doc,query])
  return {matches,scan,truncated}
}
