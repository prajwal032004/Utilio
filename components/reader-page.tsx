'use client'
import {useEffect,useRef,useState} from 'react'
import type {PDFDocumentProxy, RenderTask,TextLayer} from 'pdfjs-dist'
export type ReaderHit={start:number;end:number}
export function ReaderPage({doc,num,zoom,fit,pan,rotation,hit}:{doc:PDFDocumentProxy;num:number;zoom:number;fit:'width'|'page';pan:boolean;rotation:number;hit?:ReaderHit}){
  const box=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null)
  const [bounds,setBounds]=useState({w:500,h:500}),[status,setStatus]=useState(''),[ready,setReady]=useState(0)
  const origin=useRef<{x:number;y:number;l:number;t:number}|null>(null)
  useEffect(()=>{const el=box.current;if(!el)return;const resize=()=>setBounds({w:Math.max(64,el.clientWidth-32),h:Math.max(64,el.clientHeight-32)});const ro=new ResizeObserver(resize);ro.observe(el);resize();return()=>ro.disconnect()},[])
  useEffect(()=>{
    let dead=false,render:RenderTask|undefined,layer:TextLayer|undefined
    const target=paper.current;if(!target)return
    async function draw(){
      setStatus('Rendering page…')
      const [page,lib]=await Promise.all([doc.getPage(num),import('pdfjs-dist')])
      if(dead)return
      const turn=(page.rotate+rotation+360)%360
      const vp=page.getViewport({scale:1,rotation:turn})
      const scale=zoom*Math.min(bounds.w/vp.width,fit==='page'?bounds.h/vp.height:Infinity)
      const viewport=page.getViewport({scale,rotation:turn})
      const {width:w,height:h}=viewport
      const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(7000000/(w*h)),8192/Math.max(w,h))
      const frame=document.createElement('div');frame.className='dr-sheet';frame.style.width=w+'px';frame.style.height=h+'px';frame.style.setProperty('--total-scale-factor',String(scale*page.userUnit));frame.style.setProperty('--scale-factor',String(scale));frame.style.setProperty('--scale-round-x','1px');frame.style.setProperty('--scale-round-y','1px')
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));canvas.style.width=w+'px';canvas.style.height=h+'px';canvas.setAttribute('aria-hidden','true')
      const text=document.createElement('div');text.className='dr-text textLayer';text.setAttribute('aria-label','Selectable page text')
      frame.append(canvas,text)
      const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable.')
      render=page.render({canvas,canvasContext:ctx,viewport,transform:[dpr,0,0,dpr,0,0]})
      await render.promise
      if(dead)return
      target!.replaceChildren(frame);setStatus('')
      layer=new lib.TextLayer({textContentSource:page.streamTextContent(),container:text,viewport})
      await layer.render()
      if(!dead)setReady(v=>v+1)
    }
    void draw().catch(e=>{if(!dead)setStatus(e.message||'Could not draw this page.')})
    return()=>{dead=true;render?.cancel();layer?.cancel()}
  },[doc,num,bounds,zoom,fit,rotation])
  useEffect(()=>{
    const blocks=paper.current?.querySelectorAll<HTMLSpanElement>('.dr-text span[role=presentation]')
    if(!blocks)return
    let offset=0,first:HTMLElement|undefined
    for(const span of blocks){
      const text=span.textContent??''
      const length=text.length
      const matches=!!hit&&offset<hit.end&&offset+length>hit.start
      if(matches&&hit){
        const start=Math.max(0,hit.start-offset),end=Math.min(length,hit.end-offset)
        const mark=document.createElement('mark');mark.className='dr-found';mark.textContent=text.slice(start,end)
        span.replaceChildren(document.createTextNode(text.slice(0,start)),mark,document.createTextNode(text.slice(end)))
        if(!first)first=mark
      }else if(span.querySelector('mark'))span.textContent=text
      offset+=length+1
    }
    if(first){const stage=box.current;if(!stage)return;const a=stage.getBoundingClientRect(),b=first.getBoundingClientRect();if(b.top<a.top||b.bottom>a.bottom)stage.scrollTop+=b.top-a.top-a.height/2;if(b.left<a.left||b.right>a.right)stage.scrollLeft+=b.left-a.left-a.width/2}
  },[hit,ready])
  return <div className={'dr-stage'+(pan?' dr-panning':'')} ref={box} tabIndex={0} aria-label={'Document page '+num}
    onPointerDown={e=>{if(!pan||e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);origin.current={x:e.clientX,y:e.clientY,l:e.currentTarget.scrollLeft,t:e.currentTarget.scrollTop}}}
    onPointerMove={e=>{if(origin.current){e.currentTarget.scrollLeft=origin.current.l+origin.current.x-e.clientX;e.currentTarget.scrollTop=origin.current.t+origin.current.y-e.clientY}}}
    onLostPointerCapture={()=>{origin.current=null}}>
    <div ref={paper}/>{status&&<small role="status" className="dr-loading">{status}</small>}
  </div>
}
