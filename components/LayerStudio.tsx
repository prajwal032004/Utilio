"use client"
import {useState,useEffect,useRef,useCallback,type PointerEvent as ReactPointerEvent} from "react"
import {ArrowDown,ArrowUp,Check,ChevronDown,Copy,Download,Eye,EyeOff,FlipHorizontal2,FlipVertical2,FolderOpen,ImagePlus,Layers,Redo2,Save,Shapes,Trash2,Type,Undo2} from "lucide-react"
import {blends,collage,commonLayer,hit,selectionPolygon,toLayerPoint,type SelectionShape,imageLayer,makeStroke,openProject,rasterize,readAsset,renderScene,serializeProject,stickerLayer,stickerPaths,template,textLayer,validateBudget,type Assets,type Layer,type Point,type Scene} from "../lib/layer-engine"
import "./layer-studio.css"

type Tab="Layers"|"Text"|"Draw"|"Stickers"|"Collage"|"Templates"|"Mask"
const tabs:Tab[]=["Layers","Text","Draw","Stickers","Collage","Templates","Mask"]
const toolPaths:Record<Tab,string>={
 Layers:"M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5",
 Text:"M3 5h18v4 M3 9V5 M12 5v15 M8 20h8",
 Draw:"M4 20c4 1 7-1 7-5l-3-2c-4 1-5 4-4 7z M9 13L18 3q3-2 3 1l-9 12",
 Stickers:"M3 3h18v11l-7 7H3z M14 21v-7h7 M9 6l1 3 3 1-3 1-1 3-1-3-3-1 3-1z",
 Collage:"M3 4h18v16H3z M12 4v16 M12 12h9 M4 16l3-4 4 4",
 Templates:"M2 5h15v12H2z M7 19h14V9 M4 8h6 M4 11h4 M12 12l2-3 2 3",
 Mask:"M3 4h5 M3 4v5 M21 4h-5 M21 4v5 M3 20h5 M3 20v-4 M21 20h-5 M21 20v-4 M7 12q5-10 10 0-5 10-10 0z"
}
function initialTab(tool:string):Tab {
 if(/mask|lasso|selection|clip-layer/.test(tool))return "Mask"
 if(/draw|paint|sketch/.test(tool))return "Draw"
 if(/text|typography/.test(tool))return "Text"
 if(/sticker/.test(tool))return "Stickers"
 if(/collage/.test(tool))return "Collage"
 if(/template/.test(tool))return "Templates"
 return "Layers"
}
function save(blob:Blob,name:string){
 const url=URL.createObjectURL(blob),link=document.createElement("a")
 link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
type History={past:Scene[];present:Scene;future:Scene[]}
type Gesture={start:Point;current:Scene;layer?:Layer;points?:Point[];pending?:Scene;handle?:"scale"|"rotate";selection?:SelectionShape;pointerId:number}
function clamp(value:number,min:number,max:number){return Math.max(min,Math.min(value,max))}
export default function LayerStudio({file,onApply,tool=""}:{file:File;onApply:(file:File)=>void;tool?:string}){
 const [history,setHistory]=useState<History|null>(null),[assets,setAssets]=useState<Assets>(new Map())
 const [selected,setSelected]=useState(""),[tab,setTab]=useState<Tab>(()=>initialTab(tool)),[draft,setDraft]=useState<Scene|null>(null)
 const [shape,setShape]=useState<SelectionShape>("Rectangle"),[selection,setSelection]=useState<Point[]>([])
 const [color,setColor]=useState("#dba6ff"),[weight,setWeight]=useState(10),[gap,setGap]=useState(0)
 const [busy,setBusy]=useState(""),[message,setMessage]=useState(""),[zoom,setZoom]=useState(100)
 const [docName,setDocName]=useState("Untitled")
 const board=useRef<HTMLCanvasElement>(null),gesture=useRef<Gesture|null>(null),photos=useRef<HTMLInputElement>(null),project=useRef<HTMLInputElement>(null)
 const alive=useRef(true),epoch=useRef(0),action=useRef(false),frame=useRef(0),root=useRef<HTMLElement>(null)
 const scene=history?.present,visible=draft||scene,layer=scene?.layers.find(l=>l.id===selected)
 useEffect(()=>{setSelection([])},[selected,tab,file])
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;cancelAnimationFrame(frame.current)}},[])
 useEffect(()=>{
  const id=++epoch.current
  setHistory(null);setDraft(null);gesture.current=null;setAssets(new Map());setBusy("Opening image…");setMessage("");setTab(initialTab(tool));setZoom(100)
  action.current=false
  readAsset(file).then(a=>{
   if(!alive.current||id!==epoch.current)return
   const present={width:a.image.naturalWidth,height:a.image.naturalHeight,layers:[imageLayer(a)]}
   setAssets(new Map([[a.id,a]]));setHistory({present,past:[],future:[]});setSelected(present.layers[0].id);setWeight(Math.max(1,Math.round(Math.min(present.width,present.height)*.018)));setDocName(file.name.replace(/\.[^.]+$/,""));setBusy("")
  }).catch(e=>{if(alive.current&&id===epoch.current){setBusy("");setMessage(e.message)}})
 },[file,tool])
 useEffect(()=>{
  if(board.current&&visible)try{renderScene(board.current,visible,assets,Math.min(2400,Math.max(1200,Math.round(1100*zoom/100))))}catch(e){setMessage((e as Error).message)}
 },[visible,assets,zoom])
 useEffect(()=>{
  if(!history)return
  const referenced=new Set([...history.past,history.present,...history.future].flatMap(s=>s.layers.flatMap(l=>l.type==="image"?[l.asset]:[])))
  setAssets(prev=>[...prev.keys()].some(k=>!referenced.has(k))?new Map([...prev].filter(([k])=>referenced.has(k))):prev)
 },[history])
 const commit=useCallback((next:Scene)=>{
  if(next.layers.length>120){setMessage("Use up to 120 layers per project.");return}
  setHistory(h=>h?{past:[...h.past,h.present].slice(-40),present:next,future:[]}:null)
  gesture.current=null;cancelAnimationFrame(frame.current);frame.current=0;setDraft(null);setMessage("")
 },[])
 function undo(redo=false){
  setHistory(h=>{
   if(!h)return h
   if(redo)return h.future.length?{past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1)}:h
   return h.past.length?{past:h.past.slice(0,-1),present:h.past[h.past.length-1],future:[h.present,...h.future]}:h
  })
  gesture.current=null;cancelAnimationFrame(frame.current);frame.current=0;setDraft(null);setMessage("")
 }
 function changeLayer(values:Partial<Layer>){
  if(!scene||!layer)return
  commit({...scene,layers:scene.layers.map(l=>l.id===layer.id?{...l,...values} as Layer:l)})
 }
 function insert(l:Layer){
  if(!scene)return
  commit({...scene,layers:[...scene.layers,l]});setSelected(l.id)
 }
 function remove(){
  if(!scene||!layer)return
  const layers=scene.layers.filter(l=>l!==layer)
  commit({...scene,layers});setSelected(layers.at(-1)?.id||"")
 }
 function duplicate(){if(layer)insert({...layer,id:crypto.randomUUID(),name:(layer.name+" copy").slice(0,150),x:layer.x+(scene?.width||0)*.02,y:layer.y+(scene?.height||0)*.02})}
 function moveOrder(direction:number){
  if(!scene||!layer)return
  const list=scene.layers.slice(),i=list.indexOf(layer),j=i+direction
  if(j<0||j>=list.length)return
  ;[list[i],list[j]]=[list[j],list[i]];commit({...scene,layers:list})
 }
 async function task(label:string,fn:(active:()=>boolean)=>Promise<void>){
  if(action.current)return
  const id=epoch.current,active=()=>alive.current&&id===epoch.current
  action.current=true;setBusy(label);setMessage("")
  try{await fn(active)}catch(e){if(active())setMessage(e instanceof Error?e.message:"The operation failed.")}
  finally{if(active()){action.current=false;setBusy("")}}
 }
 async function addPhotos(files:File[]){
  if(!scene||!files.length)return
  await task("Adding photos…",async active=>{
   if(scene.layers.length+files.length>120)throw Error("Use up to 120 layers per project.")
   const next=new Map(assets),added:Layer[]=[]
   for(const f of files){const a=await readAsset(f);if(!active())return;next.set(a.id,a);validateBudget(next);added.push(imageLayer(a,scene))}
   setAssets(next);commit({...scene,layers:[...scene.layers,...added]});setSelected(added[added.length-1].id)
  })
 }
 async function restore(f?:File){
  if(!f)return
  await task("Opening project…",async active=>{
   const out=await openProject(f);if(!active())return
   setAssets(out.assets);setHistory({past:[],present:out.scene,future:[]});setDraft(null);setSelected(out.scene.layers.at(-1)?.id||"");setZoom(100)
   setDocName(f.name.replace(/(?:\.utlio)?\.json$/i,""));setMessage("Project opened.")
  })
 }
 function output(apply:boolean){
  if(!scene)return
  void task("Rendering PNG…",async active=>{
   const blob=await rasterize(scene,assets);if(!active())return
   const name=docName+"-design.png"
   if(apply)onApply(new File([blob],name,{type:"image/png"}));else save(blob,name)
  })
 }
 function position(e:ReactPointerEvent):Point{
  const rect=board.current!.getBoundingClientRect()
  return [(e.clientX-rect.left)*scene!.width/rect.width,(e.clientY-rect.top)*scene!.height/rect.height]
 }
 function start(e:ReactPointerEvent<HTMLCanvasElement>){
  if(!scene||busy||gesture.current||e.button!==0)return
  const p=position(e)
  if(tab==="Mask"){
   if(!layer){setMessage("Select a layer in the stack before drawing a mask.");return}
   setSelection([]);gesture.current={start:p,current:scene,layer,points:[p],selection:shape,pointerId:e.pointerId}
  }else if(tab==="Draw")gesture.current={start:p,current:scene,points:[p],pointerId:e.pointerId}
  else{
   const target=scene.layers.slice().reverse().find(l=>hit(l,...p))
   setSelected(target?.id||"")
   if(!target)return
   gesture.current={start:p,current:scene,layer:target,pointerId:e.pointerId}
  }
  e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.focus({preventScroll:true})
 }
 function beginHandle(e:ReactPointerEvent<HTMLButtonElement>,handle:"scale"|"rotate"){
  if(!scene||!layer||busy||gesture.current||e.button!==0)return
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId)
  gesture.current={current:scene,layer,handle,start:position(e),pointerId:e.pointerId}
 }
 function move(e:ReactPointerEvent<HTMLElement>){
  const g=gesture.current
  if(!g||!scene||g.pointerId!==e.pointerId)return
  const p=position(e)
  if(g.selection&&g.points){
   if(g.selection==="Lasso"){if(g.points.length<4096)g.points.push(p)}else g.points[1]=p
   setSelection(selectionPolygon(g.selection,g.points));return
  }
  if(g.points){
   if(g.points.length<12000)g.points.push(p)
  }else if(g.layer){
   const l=g.layer,dx=p[0]-l.x,dy=p[1]-l.y,sx=g.start[0]-l.x,sy=g.start[1]-l.y
   let next:Layer
   if(g.handle==="scale"){
    const scale=clamp(Math.hypot(dx,dy)/Math.max(.01,Math.hypot(sx,sy)),.01,Math.min(100,1e6/l.w,1e6/l.h))
    next={...l,w:l.w*scale,h:l.h*scale}
   }else if(g.handle==="rotate"){
    const angle=l.angle+(Math.atan2(dy,dx)-Math.atan2(sy,sx))*180/Math.PI
    next={...l,angle:e.shiftKey?Math.round(angle/15)*15:angle}
   }else next={...l,x:l.x+p[0]-g.start[0],y:l.y+p[1]-g.start[1]}
   g.pending={...g.current,layers:g.current.layers.map(item=>item.id===l.id?next:item)}
  }
  if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;if(gesture.current!==g)return
   if(g.points)g.pending={...g.current,layers:[...g.current.layers,makeStroke(g.points,weight,color)]}
   if(g.pending)setDraft(g.pending)
  })
 }
 function end(e:ReactPointerEvent<HTMLElement>,cancelled=false){
  const g=gesture.current
  if(!g||g.pointerId!==e.pointerId)return
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)
  cancelAnimationFrame(frame.current);frame.current=0;gesture.current=null;setDraft(null)
  if(cancelled){if(g.selection)setSelection([]);return}
  if(g.selection&&g.points){
   const polygon=selectionPolygon(g.selection,g.points)
   const area=Math.abs(polygon.reduce((sum,[x,y],i)=>{const [u,v]=polygon[(i+1)%polygon.length];return sum+x*v-u*y},0))/2
   setSelection(area>.25?polygon:[]);return
  }
  if(g.points){
   const l=makeStroke(g.points,weight,color);commit({...g.current,layers:[...g.current.layers,l]});setSelected(l.id)
  }else if(g.pending)commit(g.pending)
 }
 function mask(mode:"hide"|"keep"){
  if(!layer||selection.length<3)return
  if((layer.masks?.length||0)>=60){setMessage("This layer already has 60 mask regions.");return}
  changeLayer({masks:[...(layer.masks||[]),{mode,points:selection.map(p=>toLayerPoint(layer,p))}]})
  setSelection([])
 }
 function keydown(e:React.KeyboardEvent){
  if(busy||!scene||(e.target instanceof HTMLElement&&e.target.closest("input,textarea,select,[contenteditable=true]")))return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();undo(e.shiftKey);return}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();undo(true);return}
  if(e.key==="Delete"&&layer){e.preventDefault();remove()}
  if(e.target===board.current&&layer&&e.key.startsWith("Arrow")){
   const step=e.shiftKey?10:1,d={ArrowUp:[0,-step],ArrowDown:[0,step],ArrowLeft:[-step,0],ArrowRight:[step,0]}[e.key]
   if(d){e.preventDefault();changeLayer({x:layer.x+d[0],y:layer.y+d[1]})}
  }
 }
 const order=scene?.layers.findIndex(l=>l.id===selected)??-1
 const previewLayer=visible?.layers.find(l=>l.id===selected)
 const size=Math.max(scene?.width||1,scene?.height||1)
 return <section aria-label="Layer designer" className="ls" ref={root} onKeyDown={keydown}>
  <header className="ls-head"><div><Layers size={18}/><h2>Layer designer</h2></div>
   <div><button type="button" disabled={!history?.past.length||!!busy} aria-label="Undo layer edit" title="Undo (Ctrl/⌘ Z)" onClick={()=>undo()}><Undo2/></button>
   <button type="button" disabled={!history?.future.length||!!busy} aria-label="Redo layer edit" onClick={()=>undo(true)}><Redo2/></button>
   <button disabled={!!busy} type="button" onClick={()=>project.current?.click()}><FolderOpen/>Open project</button>
   <button disabled={!scene||!!busy} type="button" onClick={()=>{if(scene)void task("Saving project…",async()=>save(serializeProject(scene,assets),docName+".utlio.json"))}}><Save/>Save project</button></div>
  </header>
  <input ref={photos} hidden type="file" multiple aria-label="Add layer photos" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=Array.from(e.target.files||[]);e.target.value="";void addPhotos(f)}}/>
  <input ref={project} hidden type="file" aria-label="Open layer project" accept=".json,.utlio.json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";void restore(f)}}/>
  {scene&&<fieldset className="ls-all" disabled={!!busy}><legend className="ls-sr">Creative workspace</legend>
   <div className="ls-tabs" role="group" aria-label="Design tools">{tabs.map(t=>{return <button type="button" key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={toolPaths[t]}/></svg>{t}</button>})}</div>
   <div className="ls-body"><div className="ls-stage">
    <div className="ls-stagebar"><span>{scene.width} × {scene.height} px</span><label>Zoom <select aria-label="Designer zoom" value={zoom} onChange={e=>setZoom(+e.target.value)}>{[50,75,100,150,200,300].map(z=><option key={z} value={z}>{z===100?"Fit":z+"%"}</option>)}</select></label></div>
    <div className="ls-viewport"><div className="ls-extent" style={{width:Math.max(100,zoom)+"%"}}><div className="ls-artboard" style={{width:Math.min(100,zoom)+"%",maxWidth:Math.min(700,Math.max(260,scene.width/scene.height*450))*zoom/100,aspectRatio:scene.width+"/"+scene.height}}>
     <canvas tabIndex={0} ref={board} aria-label="Design canvas. Select and drag layers, or use arrow keys to move the selected layer." onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={e=>end(e,true)} style={{cursor:tab==="Draw"||tab==="Mask"?"crosshair":"move"}}/>
     {tab==="Mask"&&selection.length>1&&<svg aria-hidden="true" className="ls-mask-preview" viewBox={"0 0 "+scene.width+" "+scene.height} preserveAspectRatio="none"><polygon points={selection.map(p=>p.join(",")).join(" ")} fill="#bba0f83d" stroke="#b289ff" strokeWidth="2" strokeDasharray="5 3" vectorEffect="non-scaling-stroke"/></svg>}
     {previewLayer?.visible&&tab!=="Draw"&&tab!=="Mask"&&<div className="ls-selection" style={{width:100*previewLayer.w/scene.width+"%",height:100*previewLayer.h/scene.height+"%",left:100*previewLayer.x/scene.width+"%",top:100*previewLayer.y/scene.height+"%",transform:"translate(-50%, -50%) rotate("+previewLayer.angle+"deg)"}}>{(["rotate","scale"] as const).map(handle=><button type="button" key={handle} className={"ls-handle ls-"+handle} aria-label={handle==="scale"?"Resize selected layer":"Rotate selected layer"} title={handle==="scale"?"Drag to resize proportionally":"Drag to rotate · Shift snaps to 15°"} onPointerDown={e=>beginHandle(e,handle)} onPointerMove={move} onPointerUp={end} onPointerCancel={e=>end(e,true)} onClick={e=>{if(e.detail===0)root.current?.querySelector<HTMLInputElement>(handle==="scale"?'input[aria-label="Layer width"]':'input[aria-label="Layer rotation"]')?.focus()}}>{handle==="scale"?"↘":"↻"}</button>)}</div>}
    </div></div></div>
    <div className="ls-bottom"><span>{scene.layers.length} {scene.layers.length===1?"layer":"layers"}</span><button type="button" onClick={()=>output(false)}><Download/>Download PNG</button><button type="button" className="ls-primary" onClick={()=>output(true)}><Check/>Apply design</button></div>
   </div>
   <aside className="ls-panel"><h3>{tab}</h3>
    {tab==="Layers"&&<><button type="button" onClick={()=>photos.current?.click()}><ImagePlus/>Add photos</button><button type="button" onClick={()=>insert({...commonLayer("Rectangle",scene.width/2,scene.height/2,scene.width*.35,scene.height*.22),type:"shape",color})}><Shapes/>Add rectangle</button></>}
    {tab==="Text"&&<><button type="button" onClick={()=>insert(textLayer(scene))}><Type/>Add text layer</button>
     {layer?.type==="text"&&<><label>Text content<textarea rows={3} maxLength={3000} value={layer.text} onChange={e=>changeLayer({text:e.target.value})}/></label>
      <label>Typeface<select value={layer.font} onChange={e=>changeLayer({font:e.target.value as "Sans"|"Serif"|"Mono"})}>{["Sans","Serif","Mono"].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Alignment<select value={layer.align} onChange={e=>changeLayer({align:e.target.value as "left"|"center"|"right"})}>{["left","center","right"].map(v=><option key={v}>{v}</option>)}</select></label>
      <label className="ls-inline"><input type="checkbox" checked={layer.bold} onChange={e=>changeLayer({bold:e.target.checked})}/>Bold text</label>
     </>}</>}
    {tab==="Draw"&&<><label>Brush color<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><label>Brush width (px)<input type="number" min={1} max={size} value={weight} onChange={e=>setWeight(clamp(+e.target.value,1,size))}/></label><p>Draw directly on the canvas. Each stroke becomes an editable layer.</p></>}
    {tab==="Stickers"&&<><label>Sticker color<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label><div className="ls-stickers">{(Object.keys(stickerPaths) as (keyof typeof stickerPaths)[]).map(k=><button key={k} type="button" aria-label={"Add "+k+" sticker"} title={k} onClick={()=>insert(stickerLayer(scene,k,color))}><svg viewBox="0 0 100 100" aria-hidden="true"><path fillRule="evenodd" fill="currentColor" d={stickerPaths[k]}/></svg>{k}</button>)}</div></>}
    {tab==="Mask"&&<><label>Selection shape<select value={shape} onChange={e=>{setShape(e.target.value as SelectionShape);setSelection([])}}>{["Rectangle","Ellipse","Lasso"].map(v=><option key={v}>{v}</option>)}</select></label><p>Drag on the canvas to select a region of the active layer.</p><div className="ls-row"><button type="button" disabled={!layer||selection.length<3} onClick={()=>mask("keep")}>Keep selection</button><button type="button" disabled={!layer||selection.length<3} onClick={()=>mask("hide")}>Hide selection</button></div>
    <button type="button" disabled={!selection.length} onClick={()=>setSelection([])}>Deselect</button>
    {layer&&<><button disabled={!layer.masks?.length} type="button" onClick={()=>changeLayer({masks:[]})}>Clear layer masks{layer.masks?.length?" ("+layer.masks.length+")":""}</button><label className="ls-inline"><input type="checkbox" disabled={order<1&&!layer.clipBelow} checked={!!layer.clipBelow} onChange={e=>changeLayer({clipBelow:e.target.checked})}/>Clip to layer below</label></>}
    </>}
    {tab==="Collage"&&<><button type="button" onClick={()=>photos.current?.click()}><ImagePlus/>Add photos</button><label>Gutter (px)<input type="number" min={0} max={size} value={gap} onChange={e=>setGap(clamp(+e.target.value,0,size))}/></label><div className="ls-presets">{(["Columns","Rows","Grid"] as const).map(v=><button type="button" key={v} onClick={()=>{try{commit(collage(scene,v,gap))}catch(e){setMessage((e as Error).message)}}}><svg viewBox="0 0 64 40" aria-hidden="true">{(v==="Columns"?[[2,2,28,36],[34,2,28,36]]:v==="Rows"?[[2,2,60,16],[2,22,60,16]]:[[2,2,28,16],[34,2,28,16],[2,22,28,16],[34,22,28,16]]).map(([x,y,w,h])=><rect key={x+","+y} x={x} y={y} width={w} height={h} rx="3" fill="currentColor"/>)}</svg>{v}</button>)}</div></>}
    {tab==="Templates"&&<div className="ls-templates">{(["Editorial","Postcard","Signal"] as const).map((v,i)=><button type="button" key={v} onClick={()=>{const next=template(scene,v);commit(next);setSelected(next.layers.at(-1)!.id);setTab("Text")}}><svg viewBox="0 0 80 48" aria-hidden="true"><rect width="80" height="48" rx="4" fill={["#b9a4c8","#c9ab81","#9aad7d"][i]}/><circle cx={56-i*8} cy="9" r="10" fill="#eee8cb"/><path d="M0 36L19 14L32 27L50 10L80 33V48H0Z" fill={["#59466e","#877760","#3e6450"][i]}/><path d="M0 34H80V48H0Z" fill={["#221d2d","#fff4df","#c9e36c"][i]}/><path d="M6 39h33v3H6z" fill={i?"#353539":"#fff"}/></svg>{v}</button>)}</div>}
    <div className="ls-section"><h4>Layer stack</h4><div className="ls-stack">{scene.layers.slice().reverse().map(l=><div key={l.id} data-current={selected===l.id}><button type="button" aria-pressed={selected===l.id} onClick={()=>{setSelected(l.id);if(l.type==="text")setTab("Text")}}>{l.name}</button><button type="button" aria-label={(l.visible?"Hide ":"Show ")+l.name} onClick={()=>commit({...scene,layers:scene.layers.map(it=>it.id===l.id?{...it,visible:!it.visible}:it)})}>{l.visible?<Eye/>:<EyeOff/>}</button></div>)}</div>
    {layer&&<div className="ls-row">{[[ArrowUp,"Move layer up",()=>moveOrder(1),order===scene.layers.length-1],[ArrowDown,"Move layer down",()=>moveOrder(-1),order===0],[Copy,"Duplicate layer",duplicate,false],[Trash2,"Delete layer",remove,false]].map(([I,label,fn,disabled])=>{const Icon=I as typeof Copy;return <button type="button" key={String(label)} aria-label={String(label)} disabled={!!disabled} title={String(label)} onClick={fn as ()=>void}><Icon/></button>})}</div>}</div>
    {layer&&<details className="ls-properties" open><summary>Layer properties <ChevronDown size={14}/></summary><div className="ls-propgrid">
     {(["x","y","w","h","angle"] as const).map((k,i)=><label key={k}>{["Center X","Center Y","Width","Height","Rotation °"][i]}<input aria-label={"Layer "+["center X","center Y","width","height","rotation"][i]} type="number" value={+layer[k].toFixed(2)} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isFinite(n))changeLayer({[k]:clamp(n,k==="w"||k==="h"?0.01:-1e6,1e6)})}}/></label>)}
     <label>Opacity %<input type="number" min={0} max={100} value={Math.round(layer.opacity*100)} onChange={e=>changeLayer({opacity:clamp(+e.target.value,0,100)/100})}/></label>
    </div><label>Blend mode<select value={layer.blend} onChange={e=>changeLayer({blend:e.target.value as Layer["blend"]})}>{blends.map(b=><option key={b} value={b}>{b==="source-over"?"Normal":b}</option>)}</select></label>
    {"color" in layer&&<label>Layer color<input type="color" value={layer.color} onChange={e=>changeLayer({color:e.target.value})}/></label>}
    <div className="ls-row"><button type="button" aria-pressed={layer.flipX} onClick={()=>changeLayer({flipX:!layer.flipX})}><FlipHorizontal2/>Flip X</button><button type="button" aria-pressed={layer.flipY} onClick={()=>changeLayer({flipY:!layer.flipY})}><FlipVertical2/>Flip Y</button></div></details>}
   </aside></div></fieldset>}
   <div role="status" aria-live="polite" className="ls-status">{busy||message}</div>
 </section>
}




