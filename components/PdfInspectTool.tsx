"use client"
import {useEffect,useRef,useState} from "react"
import dynamic from "next/dynamic"
import {ArrowDownToLine,ChevronDown,FileSearch,FileUp,Play,X} from "lucide-react"
import {pdfInspectTools} from "../lib/pdf-inspect-tools"
import type {InspectOptions,InspectResult} from "../lib/pdf-inspect-engine"
import "./pdf-inspect.css"
const Reader=dynamic(()=>import("./DocumentReader"),{ssr:false,loading:()=> <p role="status">Opening document reader…</p>})
const initial:InspectOptions={password:"",range:"",query:"",gap:12,copies:1,unitCost:.1,duplex:false,dpi:300,offset:0,hash:"SHA-256"}
export default function PdfInspectTool({slug}:{slug:string}){
 const [file,setFile]=useState<File|null>(null),[base64,setBase64]=useState(""),[opts,setOpts]=useState(initial),[output,setOutput]=useState<InspectResult|null>(null)
 const [work,setWork]=useState(""),[percent,setPercent]=useState(0),[error,setError]=useState(""),[showPreview,setShowPreview]=useState(false),[over,setOver]=useState(false),[passwordOpen,setPasswordOpen]=useState(false)
 const input=useRef<HTMLInputElement>(null),job=useRef<AbortController|null>(null),generation=useRef(0)
 const tool=pdfInspectTools.find(t=>t.slug===slug)
 const convert=slug==="base64-to-pdf"
 useEffect(()=>()=>{generation.current++;job.current?.abort()},[])
 function reset(){generation.current++;job.current?.abort();job.current=null;setWork("");setOutput(null);setError("")}
 function select(next?:File){if(!next)return;reset();setFile(next);setShowPreview(false);setPasswordOpen(false);setOpts(initial)}
 function change<K extends keyof InspectOptions>(key:K,v:InspectOptions[K]){reset();setOpts(o=>({...o,[key]:v}))}
 async function run(){
  reset();const id=generation.current,controller=new AbortController();job.current=controller
  setPercent(0);setWork("Preparing inspection")
  try{
   const {inspectPdf,decodeBase64}=await import("../lib/pdf-inspect-engine")
   if(id!==generation.current)return
   const document=convert?decodeBase64(base64):file;if(!document)throw Error("Choose a PDF first.")
   if(convert)setFile(document)
   const r=await inspectPdf(slug,document,opts,controller.signal,(n,s)=>{if(id===generation.current){setWork(s);setPercent(n)}})
   if(id===generation.current){setOutput(r);setWork("");setPercent(100)}
  }catch(e){if(id===generation.current){const message=e instanceof Error?e.message:"The PDF could not be inspected.";setError(message);if(message.toLowerCase().includes("password"))setPasswordOpen(true);setWork("")}}
  finally{if(id===generation.current)job.current=null}
 }
 function download(){
  if(!output)return
  const url=URL.createObjectURL(output.blob),link=document.createElement("a");link.href=url;link.download=output.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 const ranged=tool&&["PDF Extraction","PDF Accessibility","PDF Printing","PDF Analysis","PDF Validation"].includes(tool.group)&&!["extract-metadata-from-pdf","extract-bookmarks-from-pdf","extract-fonts-from-pdf","extract-color-profiles","extract-pdf-form-fields","pdf-metadata-viewer","pdf-version-checker","pdf-file-size-checker","pdf-bookmark-inspector","pdf-properties-viewer","pdf-structure-analyzer","pdf-header-checker","pdf-mime-type-checker","pdf-binary-inspector","pdf-cross-reference-checker","pdf-object-inspector","pdf-stream-inspector","pdf-linearization-checker","pdf-archival-declaration","pdf-ua-declaration"].includes(slug)||["pdf-page-data-extractor","pdf-text-to-json","pdf-integrity-checker"].includes(slug)
 return <section className="pdi" aria-label="PDF inspection workspace">
  <header><FileSearch/><div><h2>{tool?.name||"Inspect PDF"}</h2><small>Local document inspection</small></div></header>
  <div className="pdi-body"><div className="pdi-input">
   {convert?<label>Base64 or PDF data URI<textarea className="pdi-base" value={base64} rows={6} onChange={e=>{reset();setBase64(e.target.value);setFile(null);setShowPreview(false)}} placeholder="JVBERi0…" spellCheck={false}/></label>:<>
   <button type="button" className="pdi-drop" data-over={over} onClick={()=>input.current?.click()} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={()=>setOver(false)} onDrop={e=>{e.preventDefault();setOver(false);select(e.dataTransfer.files[0])}}><FileUp/><strong>{file?file.name:"Choose a PDF"}</strong><small>{file?file.size.toLocaleString()+" bytes · Choose another file":"Drop a file here or browse · Up to 96 MB"}</small></button>
   <input type="file" accept=".pdf,application/pdf" ref={input} hidden aria-label="PDF to inspect" onChange={e=>{select(e.target.files?.[0]);e.target.value=""}}/></>}
   {(file||convert)&&<><div className="pdi-fields">
    {ranged&&<label>Page range<input value={opts.range} onChange={e=>change("range",e.target.value)} placeholder="All pages, or 1, 3-5"/></label>}
    {slug==="pdf-search-tool"&&<label>Search phrase<input value={opts.query} onChange={e=>change("query",e.target.value)} placeholder="Enter a phrase"/></label>}
    {slug==="extract-tables-from-pdf"&&<label>Minimum column gap (pt)<input type="number" min={0} max={500} value={opts.gap} onChange={e=>change("gap",e.target.valueAsNumber)}/></label>}
    {slug==="pdf-print-cost-calculator"&&<><label>Copies<input type="number" min={1} max={100000} value={opts.copies} onChange={e=>change("copies",e.target.valueAsNumber)}/></label><label>Cost per sheet<input type="number" min={0} step=".01" value={opts.unitCost} onChange={e=>change("unitCost",e.target.valueAsNumber)}/></label><label className="pdi-inline"><input type="checkbox" checked={opts.duplex} onChange={e=>change("duplex",e.target.checked)}/>Double-sided printing</label></>}
    {slug==="pdf-dpi-calculator"&&<label>Target DPI<input type="number" min={1} max={9600} value={opts.dpi} onChange={e=>change("dpi",e.target.valueAsNumber)}/></label>}
    {slug==="pdf-binary-inspector"&&<label>Byte offset<input type="number" min={0} value={opts.offset} onChange={e=>change("offset",e.target.valueAsNumber)}/></label>}
    {slug==="pdf-checksum-generator"&&<label>Algorithm<select aria-label="Checksum algorithm" value={opts.hash} onChange={e=>change("hash",e.target.value)}>{["SHA-256","SHA-384","SHA-512"].map(s=><option key={s}>{s}</option>)}</select></label>}
    </div>
    <details className="pdi-password" open={passwordOpen} onToggle={e=>setPasswordOpen(e.currentTarget.open)}><summary>Password-protected document <ChevronDown/></summary><label>Authorized PDF password<input type="password" autoComplete="off" value={opts.password} onChange={e=>change("password",e.target.value)}/></label></details>
    <div className="pdi-actions"><button type="button" className="pdi-primary" disabled={!!work||(convert?!base64.trim():!file)} onClick={()=>void run()}><Play/>Run tool</button>{work&&<button type="button" onClick={reset}><X/>Cancel</button>}</div></>}
  </div>
  <div className="pdi-report"><h3>Result</h3>
   {work&&<p role="status">{work}<progress aria-label="Inspection progress" value={percent} max={100}/></p>}
   {error&&<p role="alert">{error}</p>}
   {!work&&!output&&!error&&<p>Choose your input and run the tool to see the result.</p>}
   {output&&<>{output.description&&<p>{output.description}</p>}<pre tabIndex={0} aria-label="Inspection result">{output.text}</pre><button type="button" onClick={download}><ArrowDownToLine/>Download {output.filename.split(".").at(-1)?.toUpperCase()}</button></>}
  </div></div>
  {file&&<div className="pdi-reader"><button type="button" aria-expanded={showPreview} onClick={()=>setShowPreview(v=>!v)}>{showPreview?"Close":"Open"} document preview <ChevronDown/></button>{showPreview&&<Reader file={file} tool="pdf-reader"/>}</div>}
 </section>
}

