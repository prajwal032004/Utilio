'use client'
import ImageWave from './ImageWave';
import { useEffect, useRef, useState } from 'react'
import { Brush, Check, Download, Expand, Frame, LoaderCircle, Palette, Play, Undo2, X } from 'lucide-react'
import './ai-image-lab.css'

type Mode = 'upscale'|'remove'|'style'|'expand'
type Stroke = {size:number;points:[number,number][]}
const details = {
  upscale: {label:'Upscale',icon:Expand,action:'Upscale 3×',info:'ESPCN · 240 KB model · Up to 1.5 MP input',slug:'ai-upscale-image'},
  expand: {label:'Expand canvas',icon:Frame,action:'Generate edges',info:'MI-GAN · 28 MB model · Up to 1.5 MP output',slug:'ai-expand-image'},
  remove: {label:'Remove object',icon:Brush,action:'Fill selection',info:'MI-GAN · 28 MB model · Up to 6 MP input',slug:'ai-remove-object'},
  style: {label:'Style transfer',icon:Palette,action:'Apply mosaic style',info:'Mosaic · 6.7 MB model · Up to 640 px output',slug:'ai-style-transfer'}
}
function MaskEditor({src,strokes,setStrokes,size,disabled}:{src:string;strokes:Stroke[];setStrokes:(value:Stroke[])=>void;size:number;disabled:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null)
  const drawing=useRef<Stroke|null>(null)
  const [dimensions,setDimensions]=useState({w:512,h:512})
  const [cursor,setCursor]=useState<[number,number]>([.5,.5])
  function redraw(pending:Stroke|null = drawing.current){
    const c=canvas.current,ctx=c?.getContext('2d')
    if(!ctx||!c)return
    ctx.clearRect(0,0,c.width,c.height);ctx.strokeStyle='#a94cff';ctx.fillStyle='#a94cff';ctx.lineCap='round';ctx.lineJoin='round'
    for(const s of pending?[...strokes,pending]:strokes){
      if(!s.points.length)continue
      const r=Math.max(1,Math.min(c.width,c.height)*s.size/200)
      ctx.lineWidth=2*r;ctx.beginPath()
      s.points.forEach(([x,y],i)=>i?ctx.lineTo(x*c.width,y*c.height):ctx.moveTo(x*c.width,y*c.height))
      ctx.stroke();ctx.beginPath();ctx.arc(s.points[0][0]*c.width,s.points[0][1]*c.height,r,0,Math.PI*2);ctx.fill()
    }
  }
  useEffect(()=>{redraw()},[strokes,dimensions]) // Paint only mask strokes, leaving the source intact.
  function point(e:React.PointerEvent<HTMLCanvasElement>):[number,number] {
    const r=e.currentTarget.getBoundingClientRect()
    return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))]
  }
  function end(){const done=drawing.current;if(done){drawing.current=null;setStrokes([...strokes,done])}}
  return <><p className="ail-hint">Paint over the object and its shadow. Use the arrow keys and Space to mark an area with the keyboard.</p>
    <div className="ail-mask-wrap"><div className="ail-mask-box"><img src={src} alt="Image to retouch" onLoad={e=>{const img=e.currentTarget,f=Math.min(1,800/Math.max(img.naturalWidth,img.naturalHeight));setDimensions({w:Math.max(1,Math.round(img.naturalWidth*f)),h:Math.max(1,Math.round(img.naturalHeight*f))})}}/>
    <canvas width={dimensions.w} height={dimensions.h} ref={canvas} tabIndex={disabled?-1:0} aria-label="Object removal mask. Use arrow keys to position brush and Space to paint." onPointerDown={e=>{if(disabled||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);drawing.current={size,points:[point(e)]};redraw()}} onPointerMove={e=>{if(drawing.current){drawing.current.points.push(point(e));redraw()}}} onPointerUp={end} onPointerCancel={end}
      onKeyDown={e=>{if(disabled)return;if(e.key===' '){e.preventDefault();setStrokes([...strokes,{size,points:[cursor]}]);return}const moves:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]};const d=moves[e.key];if(d){e.preventDefault();setCursor([Math.min(1,Math.max(0,cursor[0]+d[0]*(e.shiftKey?.1:.02))),Math.min(1,Math.max(0,cursor[1]+d[1]*(e.shiftKey?.1:.02)))])}}}/>
    <i className="ail-cursor" style={{left:cursor[0]*100+'%',top:cursor[1]*100+'%',width:Math.min(dimensions.w,dimensions.h)*size/dimensions.w+'%',aspectRatio:1}}/>
    </div></div></>
}
export default function AiImageLab({file,onApply,tool}:{file:File;onApply:(result:File)=>void;tool?:string}) {
  const initial=Object.entries(details).find(([,d])=>d.slug===tool)?.[0] as Mode|undefined
  const [mode,setMode]=useState<Mode>(initial||'upscale')
  const [src,setSrc]=useState('')
  const [strokes,setStrokes]=useState<Stroke[]>([])
  const [size,setSize]=useState(12)
  const [margin,setMargin]=useState(15)
  const [edges,setEdges]=useState(['left','right','top','bottom'])
  const [strength,setStrength]=useState(85)
  const [status,setStatus]=useState(''),[progress,setProgress]=useState(0)
  const [error,setError]=useState('')
  const [result,setResult]=useState<{file:File;url:string;w:number;h:number}|null>(null)
  const [showOriginal,setShowOriginal]=useState(false)
  const running=useRef<Worker|null>(null)
  useEffect(()=>{
    const url=URL.createObjectURL(file)
    setSrc(url);setStrokes([]);setStatus('');setError('');setResult(null);setShowOriginal(false)
    return ()=>{URL.revokeObjectURL(url);running.current?.terminate();running.current=null}
  },[file])
  useEffect(()=>()=>{if(result)URL.revokeObjectURL(result.url)},[result])
  function invalidate(){setResult(null);setError('');setShowOriginal(false)}
  function run(){
    if(running.current)return
    invalidate()
    if(typeof WebAssembly==='undefined'||typeof OffscreenCanvas==='undefined'||!window.crypto.subtle){setError('Local inference requires WebAssembly, OffscreenCanvas, and an HTTPS or localhost connection.');return}
    let worker:Worker
    try{worker=new Worker('/ai-models/image-lab.mjs',{type:'module'})}catch{setError('The browser could not start the image worker.');return}
    running.current=worker;setProgress(0);setStatus('Preparing image…')
    const finish=()=>{worker.terminate();if(running.current===worker)running.current=null;setStatus('')}
    worker.onerror=()=>{finish();setError('The local model could not start. Check that its files are available, then retry.')}
    worker.onmessage=({data})=>{
      if(data.label){setStatus(data.label);if(Number.isFinite(data.progress))setProgress(data.progress);return}
      finish()
      if(data.error){setError(data.error);return}
      if(!(data.blob instanceof Blob)){setError('The model produced no image.');return}
      const output=new File([data.blob],file.name.replace(/\.[^.]+$/,'')+'-'+mode+'.png',{type:'image/png'})
      setResult({file:output,url:URL.createObjectURL(output),w:data.width,h:data.height})
    }
    worker.postMessage({file,mode,strength:strength/100,strokes,edges,margin:margin/100})
  }
  return <section className="ail" aria-label="AI image lab">
    <h3>AI image lab</h3>
    <div className="ail-tools" aria-label="Image model">{(Object.keys(details)as Mode[]).map(m=>{const Icon=details[m].icon;return <button key={m} type="button" disabled={!!status} aria-pressed={m===mode} onClick={()=>{setMode(m);invalidate()}}><Icon size={15}/>{details[m].label}</button>})}</div>
    <p className="ail-hint">{details[mode].info}. Runs on your device.</p>
    {mode==='remove'&&src&&!status&&<><MaskEditor src={src} size={size} strokes={strokes} disabled={!!status} setStrokes={s=>{setStrokes(s);invalidate()}}/><div className="ail-controls"><label>Brush width <input aria-label="Brush width" type="range" min={1} max={50} value={size} onChange={e=>setSize(+e.target.value)}/> {size}%</label><button type="button" disabled={!strokes.length||!!status} onClick={()=>{setStrokes(strokes.slice(0,-1));invalidate()}}><Undo2 size={14}/> Undo stroke</button></div></>}
    {mode==='expand'&&<><fieldset className="ail-edges" disabled={!!status}><legend>Extend edges</legend>{['left','right','top','bottom'].map(edge=><label key={edge}><input type="checkbox" checked={edges.includes(edge)} onChange={()=>{invalidate();setEdges(edges.includes(edge)?edges.filter(v=>v!==edge):[...edges,edge])}}/>{edge}</label>)}</fieldset>
    <label className="ail-range">Margin per edge <input type="range" min={2} max={35} value={margin} disabled={!!status} onChange={e=>{setMargin(+e.target.value);invalidate()}}/> {margin}%</label><p className="ail-hint">AI predicts the area beyond the frame from nearby colours and textures. The original image stays at its full resolution.</p></>}
    {mode==='style'&&<label className="ail-range">Style strength <input type="range" value={strength} min={1} max={100} disabled={!!status} onChange={e=>{setStrength(+e.target.value);invalidate()}}/> {strength}%</label>}
    <div className="ail-controls"><button className="ail-run" type="button" disabled={!!status||(mode==='remove'&&!strokes.length)||(mode==='expand'&&!edges.length)} onClick={run}>{!status&&<Play size={15}/>} {details[mode].action}</button>
    {status&&<button type="button" onClick={()=>{running.current?.terminate();running.current=null;setStatus('')}}><X size={14}/> Cancel</button>}</div>
    {status&&<><ImageWave src={src} label={status} progress={progress}/><p role="status" className="ail-hint">{status}</p></>}{error&&<p role="alert">{error}</p>}
    {result&&<div className="ail-result"><img src={showOriginal?src:result.url} alt={showOriginal?'Original image':'AI processed result'}/><p>{showOriginal?'Original':result.w+' × '+result.h+' · PNG'}</p><div className="ail-controls"><button type="button" aria-pressed={showOriginal} onClick={()=>setShowOriginal(!showOriginal)}>{showOriginal?'Show result':'Show original'}</button><button type="button" onClick={()=>onApply(result.file)}><Check size={15}/> Use in studio</button><a download={result.file.name} href={result.url}><Download size={15}/> Download PNG</a></div></div>}
  </section>
}
