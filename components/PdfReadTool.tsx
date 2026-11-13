'use client'
import {useEffect,useRef,useState} from 'react'
import {FileText,FolderOpen,ShieldCheck,Download} from 'lucide-react'
import DocumentReader from './DocumentReader'
import './document-reader.css'
export default function PdfReadTool({slug}:{slug:string}){
  const [file,setFile]=useState<File|null>(null),[password,setPassword]=useState(''),[sourcePassword,setSourcePassword]=useState('')
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<{url:string;file:File;note:string}|null>(null),[preview,setPreview]=useState(false)
  const work=useRef<Worker|null>(null)
  useEffect(()=>()=>{work.current?.terminate()},[])
  useEffect(()=>()=>{if(result)URL.revokeObjectURL(result.url)},[result])
  const transform=['compress-pdf','protect-pdf'].includes(slug)
  const protect=slug==='protect-pdf'
  function reset(){setResult(null);setPreview(false);setError('')}
  function choose(input:File|undefined){if(!input)return;work.current?.terminate();work.current=null;setBusy(false);reset();setPassword('');setSourcePassword('');setFile(input)}
  function run(){
    if(!file||busy)return
    reset();setBusy(true)
    try{
      const worker=new Worker('/pdf-reader-engine/transform.mjs',{type:'module'})
      work.current=worker
      const done=()=>{worker.terminate();work.current=null;setBusy(false)}
      worker.onerror=()=>{done();setError('The local processing engine could not start.')}
      worker.onmessage=({data})=>{
        done()
        if(data.error){setError(data.error);return}
        const out=new File([data.blob],file.name.replace(/\.pdf$/i,'')+(protect?'-protected.pdf':'-compressed.pdf'),{type:'application/pdf'})
        const delta=Math.max(0,100*(1-out.size/file.size))
        const note=protect?'AES-256 encrypted PDF':data.original?'The source is already as compact as this lossless optimization can make it.':'Saved '+delta.toFixed(1)+'% by optimizing PDF structure.'
        setResult({file:out,url:URL.createObjectURL(out),note});setPreview(true)
      }
      worker.postMessage({file,mode:slug,password,sourcePassword})
    }catch{setBusy(false);setError('The processing worker could not start on this device.')}
  }
  return <div className="dr-tool" onDragOver={e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()}} onDrop={e=>{if(e.dataTransfer.files.length){e.preventDefault();choose(e.dataTransfer.files[0])}}}>
    {!file?<label className="dr-upload"><FileText size={34}/><strong>Open a PDF</strong><span>Drop a document here or choose it from your device.</span><input aria-label="Choose PDF" type="file" accept="application/pdf,.pdf" onChange={e=>choose(e.target.files?.[0])}/><small><ShieldCheck size={13}/> Local processing</small></label>:
    <><div className="dr-toolhead"><label><FolderOpen size={16}/> Change PDF <input aria-label="Change PDF" type="file" accept="application/pdf,.pdf" onChange={e=>choose(e.target.files?.[0])}/></label></div>
    {transform&&<div className="dr-xform">
      <label>Current password, if encrypted<input type="password" autoComplete="off" value={sourcePassword} onChange={e=>{setSourcePassword(e.target.value);reset()}} disabled={busy}/></label>
      {protect&&<label>New opening password<input type="password" autoComplete="new-password" value={password} onChange={e=>{setPassword(e.target.value);reset()}} disabled={busy}/></label>}
      <button onClick={run} disabled={busy||(protect&&!password)}>{busy?'Processing…':protect?'Encrypt PDF':'Optimize PDF'}</button>
      {busy&&<button onClick={()=>{work.current?.terminate();work.current=null;setBusy(false)}}>Cancel</button>}
      {result&&<><a href={result.url} download={result.file.name}><Download size={15}/> Download {protect?'encrypted':'optimized'} PDF</a><button aria-pressed={preview} onClick={()=>setPreview(!preview)}>{preview?'View source':'Preview output'}</button><p role="status">{result.note} {(result.file.size/1024).toFixed(1)} KB.</p></>}
      {error&&<p role="alert">{error}</p>}
    </div>}
    <DocumentReader key={(preview?'output':'source')+file.lastModified+file.name} file={preview&&result?result.file:file} tool={slug}/></>}
  </div>
}
