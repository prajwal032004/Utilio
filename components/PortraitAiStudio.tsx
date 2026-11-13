"use client"
import {useEffect,useRef,useState} from "react"
import {ArrowDownToLine,Check,RotateCcw,ScanFace,X} from "lucide-react"
import ImageWave from "./ImageWave"
import {beautyControls,beautyDefaults,detectPortrait,initialBeauty,renderBeauty,type BeautySettings,type Landmark} from "../lib/portrait-engine"
import {imageMetadata} from "../public/image-engine/metadata.mjs"
import {signature} from "../public/image-engine/renderer.mjs"
import "./portrait-studio.css"

type Photo={image:HTMLImageElement;url:string}
type Props={file:File;onApply:(file:File)=>void;tool?:string}
export default function PortraitAiStudio({file,onApply,tool=""}:Props){
 const [progress,setProgress]=useState(0)
 const [source,setSource]=useState<Photo|null>(null),[faces,setFaces]=useState<Landmark[][]>([]),[which,setWhich]=useState(-1)
 const [settings,setSettings]=useState<BeautySettings>(()=>initialBeauty(tool)),[phase,setPhase]=useState("Opening photo…"),[error,setError]=useState("")
 const [engine,setEngine]=useState(""),[retry,setRetry]=useState(0),[compare,setCompare]=useState(0),[exporting,setExporting]=useState(false)
 const preview=useRef<HTMLCanvasElement>(null),cancel=useRef<AbortController|null>(null),generation=useRef(0),saving=useRef(false)
 useEffect(()=>{
  const id=++generation.current,controller=new AbortController(),signal=controller.signal;cancel.current=controller
  let url=""
  const report=(percent:number,label:string)=>{if(id===generation.current&&!signal.aborted){setProgress(percent);setPhase(label)}}
  setProgress(0)
  setSource(null);setFaces([]);setWhich(-1);setPhase("Opening photo…");setEngine("");setError("");setExporting(false);saving.current=false;setCompare(0);setSettings(initialBeauty(tool))
  async function run(){
   if(file.size>64*1048576)throw Error("Choose a photo smaller than 64 MB.")
   const bytes=new Uint8Array(await file.slice(0,262144).arrayBuffer());if(!signature(bytes))throw Error("Choose a JPEG, PNG or WebP portrait.")
   const metadata=imageMetadata(bytes);if(Number(metadata.width)*Number(metadata.height)>24e6)throw Error("Use a portrait up to 24 megapixels.")
   signal.throwIfAborted();report(8,"Decoding portrait");url=URL.createObjectURL(file);const image=new Image();image.src=url;await image.decode();signal.throwIfAborted()
   if(image.naturalWidth*image.naturalHeight>24e6)throw Error("Use a portrait up to 24 megapixels.")
   setSource({url,image});report(20,"Preparing portrait")
   const detected=await detectPortrait(image,signal,report);signal.throwIfAborted()
   const valid=detected.faces.filter(f=>f.length>=468)
   setEngine(detected.engine);setFaces(valid);report(92,"Rendering portrait preview")
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));signal.throwIfAborted()
   if(preview.current)renderBeauty(preview.current,image,valid,initialBeauty(tool),1400)
   report(100,"Portrait ready");setPhase("")
   if(!valid.length)setError("No face detected. Try a larger, well-lit, forward-facing portrait.")
  }
  run().catch(e=>{if(id!==generation.current||signal.aborted)return;setError(e instanceof Error?e.message:"Local face detection failed.");setPhase("")})
  return ()=>{generation.current++;controller.abort();if(url)URL.revokeObjectURL(url)}
 },[file,tool,retry])
 useEffect(()=>{
  if(!preview.current||!source||phase)return
  const frame=requestAnimationFrame(()=>{if(preview.current)try{renderBeauty(preview.current,source.image,which<0?faces:faces.slice(which,which+1),settings,1400)}catch(e){setError((e as Error).message)}})
  return ()=>cancelAnimationFrame(frame)
 },[settings,source,faces,which,phase])
 const ready=source&&faces.length>0&&!phase
 async function exportPhoto(apply:boolean){
  if(!ready||saving.current)return
  const id=generation.current;saving.current=true;setExporting(true);setError("")
  const c=document.createElement("canvas")
  try{
   await new Promise(r=>setTimeout(r,10));if(id!==generation.current)return
   renderBeauty(c,source.image,which<0?faces:faces.slice(which,which+1),settings)
   const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("Could not export the portrait.")),"image/png"))
   if(id!==generation.current)return
   const name=file.name.replace(/\.[^.]*$/,"")+"-portrait.png"
   if(apply)onApply(new File([blob],name,{type:"image/png"}))
   else{const href=URL.createObjectURL(blob),link=document.createElement("a");link.href=href;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(href),2000)}
  }catch(e){if(id===generation.current)setError((e as Error).message)}
  finally{c.width=c.height=1;if(id===generation.current){saving.current=false;setExporting(false)}}
 }
 return <section className="pai" aria-label="AI portrait studio"><header><span><ScanFace size={20}/><h2>Portrait studio</h2></span>{engine&&<small>{engine} · {faces.length} {faces.length===1?"face":"faces"} detected</small>}</header>
  <div className="pai-body"><div className="pai-stage">
  {!source&&phase&&<div className="pai-wave-placeholder"><ImageWave progress={progress} label={phase}/></div>}
  {source&&<div className="pai-window" style={{aspectRatio:source.image.naturalWidth+"/"+source.image.naturalHeight,maxWidth:Math.max(90,Math.min(760,460*source.image.naturalWidth/source.image.naturalHeight))}}>
   <canvas ref={preview} aria-label="Adjusted portrait preview" style={{visibility:phase?"hidden":"visible"}}/>{phase?<div className="pai-wave"><ImageWave src={source.url} progress={progress} label={phase}/></div>:<>{compare>0&&<img alt="Original portrait comparison" src={source.url} style={{clipPath:"inset(0 "+(100-compare)+"% 0 0)"}}/>}{compare>0&&compare<100&&<i aria-hidden="true" style={{left:compare+"%"}}/>}</>}
   </div>}
   {phase&&<p role="status">{phase} <button type="button" onClick={()=>{cancel.current?.abort();setPhase("");setError("Detection canceled.")}}><X/>Cancel</button></p>}
   {source&&!phase&&<label className="pai-compare">Before / after<input type="range" min={0} max={100} value={compare} aria-label="Original image comparison" onChange={e=>setCompare(+e.target.value)}/>{compare}% original</label>}
  </div>
  <fieldset disabled={!ready||exporting}><legend>Face adjustments</legend>
   {faces.length>1&&<label>Face<select aria-label="Face" value={which} onChange={e=>setWhich(+e.target.value)}><option value={-1}>All faces</option>{faces.map((_,i)=><option key={i} value={i}>Face {i+1}</option>)}</select></label>}
   {beautyControls.map(c=><div className="pai-control" key={c.key}><label><span><svg aria-hidden="true" viewBox="0 0 24 24"><path d={c.icon}/></svg>{c.title} <b>{settings[c.key]}%</b></span><input aria-label={c.title} type="range" min={0} max={100} value={settings[c.key]} onChange={e=>setSettings({...settings,[c.key]:+e.target.value})}/></label>
    {(c.key==="lips"||c.key==="blush")&&<label className="pai-color">{c.key==="lips"?"Lip":"Cheek"} color<input type="color" value={c.key==="lips"?settings.lipColor:settings.cheekColor} onChange={e=>setSettings({...settings,[c.key==="lips"?"lipColor":"cheekColor"]:e.target.value})}/></label>}</div>)}
   <button type="button" onClick={()=>setSettings({...beautyDefaults})}><RotateCcw/>Reset adjustments</button>
  </fieldset></div>
  {error&&<p className="pai-message" role="status">{error} {!phase&&<button type="button" onClick={()=>setRetry(r=>r+1)}>Retry detection</button>}</p>}
  <footer><small>{exporting?"Rendering full-resolution PNG…":"Face landmarks stay in this tab."}</small><button type="button" disabled={!ready||exporting} onClick={()=>void exportPhoto(false)}><ArrowDownToLine/>Download PNG</button><button type="button" className="pai-primary" disabled={!ready||exporting} onClick={()=>void exportPhoto(true)}><Check/>Apply portrait</button></footer>
 </section>
}



