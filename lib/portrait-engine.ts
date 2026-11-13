export type Landmark={x:number;y:number}
export type BeautySettings={skin:number;teeth:number;eyes:number;lips:number;blush:number;lipColor:string;cheekColor:string}
export const beautyDefaults:BeautySettings={skin:0,teeth:0,eyes:0,lips:0,blush:0,lipColor:"#b84c66",cheekColor:"#e77885"}
export type Adjustment="skin"|"teeth"|"eyes"|"lips"|"blush"
export const beautyControls: {key:Adjustment;title:string;icon:string}[]=[
 {key:"skin",title:"Skin smoothing",icon:"M5 9q1-6 7-6t7 6q0 8-7 12-7-4-7-12z M8 12q4 4 8 0 M9 8h1 M14 8h1"},
 {key:"teeth",title:"Teeth whitening",icon:"M4 7q3-5 8-2 5-3 8 2 0 5-3 11-2 4-3-2l-2-4-2 4q-1 6-3 2-3-6-3-11z"},
 {key:"eyes",title:"Eye brightening",icon:"M2 12q10-14 20 0-10 14-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0z"},
 {key:"lips",title:"Lipstick",icon:"M2 12q4-1 8-6l2 2 2-2q4 5 8 6-10 13-20 0z M3 12q4-2 9 0 5-2 9 0"},
 {key:"blush",title:"Blush",icon:"M3 13q2-5 7-2 M14 11q5-3 7 2 M4 15l2-2 M6 17l3-3 M15 14l3 3 M18 13l2 2 M8 19q4 3 8 0"}
]
export function initialBeauty(slug:string):BeautySettings {
 const match=slug.includes("teeth")?"teeth":slug.includes("eye")?"eyes":slug.includes("lip")?"lips":slug.includes("blush")?"blush":"skin"
 return {...beautyDefaults,[match]:match==="skin"?40:55}
}
// Ordered MediaPipe Face Mesh contours. Landmarks use normalized image coordinates.
const oval=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
const leftEye=[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246]
const rightEye=[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]
const lips=[61,40,37,0,267,270,291,321,314,17,84,91]
const opening=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]
const brow1=[70,63,105,66,107,55,65,52,53,46],brow2=[336,296,334,293,300,276,283,282,295,285]
function canvas(w:number,h:number){const c=document.createElement("canvas");c.width=w;c.height=h;return c}
function context(c:HTMLCanvasElement){const ctx=c.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Canvas is unavailable.");return ctx}
function trace(ctx:CanvasRenderingContext2D,p:Landmark[],indices:number[],sx:number,sy:number,ox:number,oy:number){
 ctx.beginPath();indices.forEach((index,i)=>{const x=p[index].x*sx-ox,y=p[index].y*sy-oy;if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.closePath();ctx.fill()
}
function rgb(hex:string){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function mix(a:number,b:number,t:number){return a+(b-a)*t}
function range(n:number){return Math.max(0,Math.min(1,n))}
export function renderBeauty(out:HTMLCanvasElement,image:HTMLImageElement,faces:Landmark[][],s:BeautySettings,maxEdge=Infinity){
 const factor=Math.min(1,maxEdge/Math.max(image.naturalWidth,image.naturalHeight)),w=Math.max(1,Math.round(image.naturalWidth*factor)),h=Math.max(1,Math.round(image.naturalHeight*factor))
 if(out.width!==w)out.width=w;if(out.height!==h)out.height=h
 const target=context(out);target.clearRect(0,0,w,h);target.drawImage(image,0,0,w,h)
 if(!faces.length||!beautyControls.some(c=>s[c.key]>0))return
 for(const face of faces){
  const px=oval.map(i=>face[i].x*w),py=oval.map(i=>face[i].y*h)
  const left=Math.max(0,Math.floor(Math.min(...px))-2),right=Math.min(w,Math.ceil(Math.max(...px))+2)
  const top=Math.max(0,Math.floor(Math.min(...py))-2),bottom=Math.min(h,Math.ceil(Math.max(...py))+2)
  const fw=right-left,fh=bottom-top;if(fw<2||fh<2)continue
  const mask=canvas(fw,fh),ctx=context(mask),blur=canvas(fw,fh),blurctx=context(blur)
  const src=target.getImageData(left,top,fw,fh),outPixels=src.data
  try{
   for(const {key} of beautyControls){
    const amount=s[key]/100;if(!amount)continue
    ctx.clearRect(0,0,fw,fh);ctx.fillStyle="white";ctx.globalCompositeOperation="source-over"
    const draw=(indices:number[])=>trace(ctx,face,indices,w,h,left,top)
    if(key==="skin"){
     draw(oval);ctx.globalCompositeOperation="destination-out";[leftEye,rightEye,lips,brow1,brow2].forEach(draw)
    }else if(key==="eyes"){draw(leftEye);draw(rightEye)}
    else if(key==="teeth")draw(opening)
    else if(key==="lips"){draw(lips);ctx.globalCompositeOperation="destination-out";draw(opening)}
    else{
     for(const idx of [50,280]){
      const x=face[idx].x*w-left,y=face[idx].y*h-top,r=Math.max(1,fw*.14),g=ctx.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,"#fff");g.addColorStop(1,"#fff0");ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
     }
    }
    ctx.globalCompositeOperation="source-over"
    const weights=ctx.getImageData(0,0,fw,fh).data
    let smoothed:Uint8ClampedArray|undefined
    if(key==="skin"){
     // Downsample then interpolate a low-frequency image. Edge weighting retains detail.
     const scale=Math.max(1,fw*.024),sw=Math.max(2,Math.round(fw/scale)),sh=Math.max(2,Math.round(fh/scale))
     const low=canvas(sw,sh);const lc=context(low);lc.imageSmoothingQuality="high";lc.drawImage(out,left,top,fw,fh,0,0,sw,sh);blurctx.imageSmoothingQuality="high";blurctx.drawImage(low,0,0,fw,fh);low.width=low.height=1
     smoothed=blurctx.getImageData(0,0,fw,fh).data
    }
    const tint=rgb(key==="blush"?s.cheekColor:s.lipColor)
    for(let i=0;i<outPixels.length;i+=4){
     let a=amount*weights[i+3]/255;if(!a||outPixels[i+3]===0)continue
     const r=outPixels[i],g=outPixels[i+1],b=outPixels[i+2],lum=.2126*r+.7152*g+.0722*b
     if(key==="skin"&&smoothed){
      const delta=Math.abs(r-smoothed[i])+Math.abs(g-smoothed[i+1])+Math.abs(b-smoothed[i+2]);a*=.89*Math.exp(-delta/102)
      for(let j=0;j<3;j++)outPixels[i+j]=mix(outPixels[i+j],smoothed[i+j],a)
     }else if(key==="teeth"||key==="eyes"){
      // Gate on luminance and chroma to preserve pupils, irises, gums and lip tissue.
      const chroma=Math.max(r,g,b)-Math.min(r,g,b)
      a*=range((lum-(key==="teeth"?52:45))/70)*range((125-chroma)/75)
      const lift=key==="eyes"?.32:.50
      for(let j=0;j<3;j++)outPixels[i+j]=mix(outPixels[i+j],mix(lum,255,lift),a)
     }else{
      a*=key==="blush"?.46:.74
      const m=.4+.68*lum/255
      for(let j=0;j<3;j++)outPixels[i+j]=mix(outPixels[i+j],tint[j]*m,a)
     }
    }
   }
   target.putImageData(src,left,top)
  }finally{blur.width=blur.height=mask.width=mask.height=1}
 }
}
export async function detectPortrait(image:HTMLImageElement,signal:AbortSignal,report:(percent:number,label:string)=>void):Promise<{faces:Landmark[][];engine:string}>{
 const ratio=Math.min(1,1500/Math.max(image.naturalWidth,image.naturalHeight))
 const input=canvas(Math.max(1,Math.round(image.naturalWidth*ratio)),Math.max(1,Math.round(image.naturalHeight*ratio)))
 context(input).drawImage(image,0,0,input.width,input.height)
 try{
  if(typeof Worker!=="undefined"&&typeof createImageBitmap==="function"&&typeof OffscreenCanvas!=="undefined"){
   try{
    const bitmap=await createImageBitmap(input);if(signal.aborted){bitmap.close();signal.throwIfAborted()}
    const faces=await new Promise<Landmark[][]>((resolve,reject)=>{
     const worker=new Worker("/portrait-engine/landmarks.js")
     const stop=()=>{worker.terminate();clearTimeout(timer);signal.removeEventListener("abort",abort)}
     const abort=()=>{stop();reject(new DOMException("Canceled","AbortError"))}
     const timer=setTimeout(()=>{stop();reject(Error("The portrait worker timed out."))},60000)
     signal.addEventListener("abort",abort,{once:true})
     worker.onmessage=({data})=>{if(typeof data.progress==="number"){report(data.progress,data.label);return}stop();if(data.error)reject(Error(data.error));else resolve(data.faces)}
     worker.onerror=()=>{stop();reject(Error("The portrait worker could not initialize."))}
     worker.postMessage({bitmap},[bitmap])
    })
    return {faces,engine:"Web Worker"}
   }catch(e){signal.throwIfAborted()}
  }
  const url="/portrait-engine/main.mjs"
  const {mainDetect}=await import(/* webpackIgnore: true */ url)
  signal.throwIfAborted()
  const faces=await mainDetect(input,report,signal);signal.throwIfAborted()
  return {faces,engine:"WebAssembly"}
 }finally{input.width=input.height=1}
}

