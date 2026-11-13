'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowDown,ArrowUp,ChevronLeft,ChevronRight,Columns2,Download,Expand,Grid2X2,Hand,Maximize,Minus,Moon,Plus,Presentation,Printer,RotateCw,Search,TextCursorInput,X} from 'lucide-react'
import {devicePrefs} from '../lib/device';
import {PdfCanvas} from './pdf-canvas'
import {ReaderPassword,useReaderDocument,usePdfSearch} from './reader-hooks'
import {ReaderPage} from './reader-page'
import {printReaderDocument} from './reader-print'
import './document-reader.css'
function Thumb({doc,num,active,onOpen}:{doc:NonNullable<ReturnType<typeof useReaderDocument>['doc']>;num:number;active:boolean;onOpen:()=>void}){
  const entry=useRef({id:String(num),source:'reader',index:num-1,rotation:0})
  return <button className="dr-thumb" aria-label={'Open page '+num} aria-current={active?'page':undefined} onClick={onOpen}><PdfCanvas doc={doc} entry={entry.current} width={80} height={84} thumb/><span>{num}</span></button>
}
export default function DocumentReader({file,tool='pdf-viewer'}:{file:File;tool?:string}){
  const main=useReaderDocument(file)
  const [other,setOther]=useState<File|null>(null),second=useReaderDocument(other)
  const [num,setNum]=useState(1),[right,setRight]=useState(1),[linked,setLinked]=useState(true)
  const [zoom,setZoom]=useState(1),[fit,setFit]=useState<'page'|'width'>(()=>devicePrefs().pdfFit),[pan,setPan]=useState(false),[rotation,setRotation]=useState(0)
  const [query,setQuery]=useState(''),[search,setSearch]=useState(tool==='search-pdf'),[hit,setHit]=useState(0)
  const {matches,scan,truncated}=usePdfSearch(main.doc,query)
  const [compare,setCompare]=useState(tool==='compare-pdf'),[dark,setDark]=useState(tool==='pdf-dark-mode'),[present,setPresent]=useState(false)
  const [thumbs,setThumbs]=useState(tool!=='present-pdf'),[grid,setGrid]=useState(tool==='pdf-thumbnails'),[start,setStart]=useState(0)
  const [feedback,setFeedback]=useState(''),[printing,setPrinting]=useState(''),[fullscreen,setFullscreen]=useState(false)
  const shell=useRef<HTMLElement>(null),searchbox=useRef<HTMLInputElement>(null),rail=useRef<HTMLDivElement>(null),compareInput=useRef<HTMLInputElement>(null)
  const printingTask=useRef<AbortController|null>(null)
  const [mobile,setMobile]=useState(false),[gridCols,setGridCols]=useState(4)
  const [sourceUrl,setSourceUrl]=useState('')
  useEffect(()=>{const url=URL.createObjectURL(file);setSourceUrl(url);setNum(1);setRight(1);setQuery('');setOther(null);setStart(0);return()=>{URL.revokeObjectURL(url);printingTask.current?.abort()}},[file])
  useEffect(()=>{const m=matchMedia('(max-width:650px)');const update=()=>setMobile(m.matches);update();m.addEventListener('change',update);return()=>m.removeEventListener('change',update)},[])
  useEffect(()=>{const on=()=>{setFullscreen(document.fullscreenElement===shell.current);if(!document.fullscreenElement)setPresent(false)};document.addEventListener('fullscreenchange',on);return()=>document.removeEventListener('fullscreenchange',on)},[])
  useEffect(()=>{if(search)searchbox.current?.focus()},[search,main.doc])
  useEffect(()=>{setHit(0);if(matches[0])setNum(matches[0].page)},[matches])
  useEffect(()=>{if(linked&&second.doc)setRight(Math.min(num,second.doc.numPages))},[num,second.doc,linked])
  useEffect(()=>{
    const el=rail.current
    if(!el)return
    const ro=new ResizeObserver(()=>setGridCols(Math.max(1,Math.floor((el.clientWidth-10)/96))))
    ro.observe(el);return()=>ro.disconnect()
  },[grid,thumbs,main.doc])
  const total=main.doc?.numPages||1
  const columns=grid?gridCols:1,horizontal=mobile&&!grid
  const step=horizontal?96:112
  const first=Math.min(start,Math.max(0,Math.ceil(total/columns)-1))*columns,last=Math.min(total,first+Math.max(24,columns*7))
  useEffect(()=>{
    const el=rail.current
    if(!el)return
    const offset=Math.floor((num-1)/columns)*step,scroll=horizontal?el.scrollLeft:el.scrollTop,size=horizontal?el.clientWidth:el.clientHeight
    if(offset<scroll||offset+step>scroll+size){if(horizontal)el.scrollLeft=offset;else el.scrollTop=offset}
  },[num,columns,horizontal,step])
  const pageTo=(n:number)=>setNum(Math.max(1,Math.min(total,n)))
  const matchTo=(delta:number)=>{if(!matches.length)return;const i=(hit+delta+matches.length)%matches.length;setHit(i);pageTo(matches[i].page)}
  async function expand(presentation=false){
    const el=shell.current
    if(!el)return
    try{
      if(document.fullscreenElement===el&&!presentation){await document.exitFullscreen();return}
      if(document.fullscreenElement!==el)await el.requestFullscreen()
      setPresent(presentation);setFeedback('')
      if(presentation){setZoom(1);setFit('page');setGrid(false)}
      el.focus()
    }catch{setFeedback('Fullscreen is unavailable in this browser window.');setPresent(false)}
  }
  async function print(){
    if(!main.doc||printingTask.current)return
    const popup=window.open('','_blank')
    if(!popup){setFeedback('Allow the print window to open, then try again.');return}
    const task=new AbortController();printingTask.current=task;setPrinting('Preparing pages…');setFeedback('')
    try{await printReaderDocument(main.doc,popup,n=>setPrinting('Preparing page '+n+' / '+total),task.signal)}
    catch(e){setFeedback((e as Error).message)}
    finally{printingTask.current=null;setPrinting('')}
  }
  const thumbList=main.doc&&(thumbs||grid)&&!present&&<div className={'dr-rail'+(grid?' dr-grid':'')} aria-label="Page thumbnails" ref={rail} style={grid?{gridTemplateColumns:'repeat('+columns+',minmax(0,1fr))'}:undefined}
    onScroll={e=>setStart(Math.max(0,Math.floor((horizontal?e.currentTarget.scrollLeft:e.currentTarget.scrollTop)/step)-2))}>
    {!!first&&<i aria-hidden="true" style={grid?{gridColumn:'1/-1',height:Math.floor(first/columns)*step-8}:{flex:'0 0 '+(first*step-8)+'px'}}/>}
    {Array.from({length:last-first},(_,i)=>first+i+1).map(n=><Thumb key={n} doc={main.doc!} num={n} active={n===num} onOpen={()=>{pageTo(n);setGrid(false)}}/>)}
    {last<total&&<i aria-hidden="true" style={grid?{gridColumn:'1/-1',height:Math.ceil((total-last)/columns)*step-8}:{flex:'0 0 '+((total-last)*step-8)+'px'}}/>}
  </div>
  return <section ref={shell} tabIndex={-1} aria-label="Document reader" className={'dr'+(dark?' dr-dark':'')+(present?' dr-present':'')} onKeyDown={e=>{
    const target=e.target as HTMLElement
    if((e.ctrlKey||e.metaKey)&&e.key==='f'){e.preventDefault();setSearch(true);searchbox.current?.focus();return}
    if(target.closest('input,textarea,select,button,a'))return
    if(e.key==='ArrowRight'||e.key==='PageDown'||(present&&e.key===' ')){e.preventDefault();pageTo(num+1)}
    if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();pageTo(num-1)}
    if(e.key==='Home'){e.preventDefault();pageTo(1)}if(e.key==='End'){e.preventDefault();pageTo(total)}
  }}>
    <div className="dr-title"><strong>{file.name}</strong><span>{main.doc?total+' pages · ':''}{(file.size/1048576).toFixed(2)} MB</span></div>
    {main.locked?<ReaderPassword label="Primary PDF" message={main.locked} unlock={main.unlock}/>:main.error?<p role="alert">{main.error}</p>:!main.doc?<p role="status">Opening document…</p>:<>
      {!present&&<div className="dr-toolbar" aria-label="Viewer controls">
        <button aria-label="Toggle page thumbnails" aria-pressed={thumbs} onClick={()=>{setThumbs(!thumbs);setGrid(false)}}><Grid2X2/> Pages</button>
        <button aria-label="View thumbnail grid" aria-pressed={grid} onClick={()=>{setStart(0);setGrid(!grid)}}><Grid2X2/> Grid</button>
        <button aria-label="Find in document" aria-pressed={search} onClick={()=>{setSearch(!search);if(search)setQuery('')}}><Search/> Find</button>
        <button aria-label="Compare documents" aria-pressed={compare} onClick={()=>{setCompare(!compare);setGrid(false)}}><Columns2/> Compare</button>
        <button aria-label="Toggle dark reading mode" aria-pressed={dark} onClick={()=>setDark(!dark)}><Moon/></button>
        <button aria-label="Toggle fullscreen" aria-pressed={fullscreen} onClick={()=>void expand()}><Expand/>{tool==='fullscreen-pdf'?'Fullscreen':''}</button>
        <button aria-label="Start presentation" onClick={()=>void expand(true)}><Presentation/>{tool==='present-pdf'?'Present':''}</button>
        <button aria-label="Print document" disabled={!!printing} onClick={()=>void print()}><Printer/>{tool==='print-pdf'?'Print':''}</button>
        <a download={file.name} href={sourceUrl} aria-label="Download original PDF"><Download/></a>
      </div>}
      {search&&!present&&<div className="dr-search"><Search size={16}/><input ref={searchbox} type="search" aria-label="Search document text" placeholder="Find text in this PDF" value={query} onChange={e=>{setQuery(e.target.value);setGrid(false)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();matchTo(e.shiftKey?-1:1)}}}/>
        <span role="status">{scan||(query?(matches.length?hit+1+' / '+matches.length+(truncated?'+':''):'No matches'):'')}</span><button disabled={!matches.length} onClick={()=>matchTo(-1)} aria-label="Previous match"><ArrowUp/></button><button disabled={!matches.length} onClick={()=>matchTo(1)} aria-label="Next match"><ArrowDown/></button></div>}
      {compare&&!present&&<div className="dr-compare"><input ref={compareInput} type="file" aria-label="Compare with PDF" accept=".pdf,application/pdf" onChange={e=>{setOther(e.target.files?.[0]||null);setRight(1)}}/><label><input type="checkbox" checked={linked} onChange={e=>setLinked(e.target.checked)}/> Link pages</label>{other&&<span>{other.name}</span>}</div>}
      <div className={'dr-body'+(grid?' gridonly':'')}>{thumbList}{!grid&&<div className={'dr-panes'+(compare&&!present?' split':'')}>
        <ReaderPage doc={main.doc} num={Math.min(num,total)} zoom={zoom} fit={fit} pan={pan} rotation={rotation} hit={matches[hit]?.page===num?matches[hit]:undefined}/>
        {compare&&!present&&<div className="dr-secondary">{!other?<button onClick={()=>compareInput.current?.click()}><Columns2/> Choose comparison PDF</button>:second.locked?<ReaderPassword label="Comparison PDF" message={second.locked} unlock={second.unlock}/>:second.error?<p role="alert">{second.error}</p>:second.doc?<><ReaderPage doc={second.doc} num={Math.min(right,second.doc.numPages)} zoom={zoom} fit={fit} pan={pan} rotation={rotation}/><label>Comparison page <input disabled={linked} type="number" aria-label="Comparison page" min={1} max={second.doc.numPages} value={right} onChange={e=>setRight(Math.max(1,Math.min(second.doc!.numPages,Number(e.target.value))))}/> / {second.doc.numPages}</label></>:<p role="status">Opening comparison…</p>}</div>}
      </div>}</div>
      <div className="dr-footer">
        <button aria-label="Previous page" disabled={num<=1} onClick={()=>pageTo(num-1)}><ChevronLeft/></button>
        <form onSubmit={e=>{e.preventDefault();pageTo(Number((e.currentTarget.elements.namedItem('p') as HTMLInputElement).value)||1)}}><input key={num} aria-label="Page number" type="number" name="p" min={1} max={total} defaultValue={num}/><span> / {total}</span></form>
        <button aria-label="Next page" disabled={num>=total} onClick={()=>pageTo(num+1)}><ChevronRight/></button>
        {!present&&<><button aria-label="Zoom out" disabled={zoom<=.25} onClick={()=>setZoom(Math.max(.25,zoom/1.25))}><Minus/></button><span>{Math.round(zoom*100)}%</span><button aria-label="Zoom in" disabled={zoom>=5} onClick={()=>setZoom(Math.min(5,zoom*1.25))}><Plus/></button>
        <button aria-label="Fit page" aria-pressed={fit==='page'&&zoom===1} onClick={()=>{setFit('page');setZoom(1)}}><Maximize/></button><button onClick={()=>{setFit('width');setZoom(1)}} aria-pressed={fit==='width'&&zoom===1}>Fit width</button><button aria-label="Rotate view" onClick={()=>setRotation((rotation+90)%360)}><RotateCw/></button>
        <button aria-label="Pan page" aria-pressed={pan} onClick={()=>setPan(!pan)}>{pan?<Hand/>:<TextCursorInput/>} {pan?'Panning':'Select text'}</button></>}
        {present&&<button onClick={()=>void document.exitFullscreen()}><X/> Exit presentation</button>}
      </div>
      {printing&&<p role="status">{printing} <button onClick={()=>printingTask.current?.abort()}>Cancel print</button></p>}
      {feedback&&<p role="alert">{feedback}</p>}
    </>}
  </section>
}
