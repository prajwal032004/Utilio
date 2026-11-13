import { z } from "zod"
import { imageMetadata } from "../public/image-engine/metadata.mjs"
import { signature } from "../public/image-engine/renderer.mjs"

export const stickerPaths = {
  Spark: "M50 2C55 29 62 39 98 50C65 57 57 66 50 98C41 65 32 57 2 50C33 41 43 33 50 2Z",
  Bloom: "M50 19C64 -9 84 4 77 27C105 16 112 45 86 51C114 70 90 88 74 76C79 107 50 105 48 83C32 110 10 89 24 71C-7 77 -3 48 19 46C-3 26 20 7 37 23C37 8 48 3 50 19Z",
  Bolt: "M55 1L17 56L42 56L34 99L85 38L57 38L69 1Z",
  Orbit: "M50 12A38 38 0 1 1 49.99 12ZM50 25A25 25 0 1 0 50.01 25ZM10 84C3 75 18 56 45 36C65 21 87 11 94 18C101 26 84 45 57 65C33 82 16 91 10 84ZM17 78C21 81 39 72 54 61C77 44 90 29 89 25C87 20 67 29 49 42C28 58 15 73 17 78Z",
  Ribbon: "M5 25L88 25L76 44L94 66L11 66L22 45Z",
  Heart: "M50 87C38 78 5 55 5 31C5 4 39 1 50 22C62 2 95 3 95 31C95 55 63 79 50 87Z",
} as const
export const blends=["source-over","multiply","screen","overlay","darken","lighten","difference","exclusion","color-burn","color-dodge","hard-light","soft-light"] as const
const num=z.number().finite().min(-1000000).max(1000000)
const color=z.string().regex(/^#[a-fA-F0-9]{6}$/)
const regionSchema=z.object({points:z.array(z.tuple([num,num])).min(3).max(4096),mode:z.enum(["keep","hide"])})
export type MaskRegion=z.infer<typeof regionSchema>
const common={
  id:z.string().min(1).max(100), name:z.string().min(1).max(150),x:num,y:num,w:num.positive(),h:num.positive(),angle:num,
  opacity:z.number().min(0).max(1),blend:z.enum(blends),visible:z.boolean(),flipX:z.boolean(),flipY:z.boolean(),clipBelow:z.boolean().optional(),masks:z.array(regionSchema).max(60).optional()
}
const layerSchema=z.discriminatedUnion("type",[
  z.object({...common,type:z.literal("image"),asset:z.string().max(100)}),
  z.object({...common,type:z.literal("sticker"),shape:z.enum(["Spark","Bloom","Bolt","Orbit","Ribbon","Heart"]),color}),
  z.object({...common,type:z.literal("text"),text:z.string().max(3000),color,font:z.enum(["Sans","Serif","Mono"]),bold:z.boolean(),align:z.enum(["left","center","right"])}),
  z.object({...common,type:z.literal("stroke"),points:z.array(z.tuple([num,num])).min(1).max(12000),color,weight:num.positive()}),
  z.object({...common,type:z.literal("shape"),color})
])
const sceneSchema=z.object({width:z.number().int().positive().max(32767),height:z.number().int().positive().max(32767),layers:z.array(layerSchema).max(120)})
const assetSchema=z.object({id:z.string().min(1).max(100),name:z.string().min(1).max(150),data:z.string().regex(/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/)})
const projectSchema=z.object({format:z.literal("utlio-layer-project"),version:z.literal(1),scene:sceneSchema,assets:z.array(assetSchema).max(35)})
export type Layer=z.infer<typeof layerSchema>
export type Scene=z.infer<typeof sceneSchema>
export type Asset={id:string;name:string;data:string;image:HTMLImageElement}
export type Assets=Map<string,Asset>
export type Point=[number,number]
export function commonLayer(name:string,x:number,y:number,w:number,h:number){
 return {id:crypto.randomUUID(),name,x,y,w,h,angle:0,opacity:1,blend:"source-over" as const,visible:true,flipX:false,flipY:false}
}
export function imageLayer(asset:Asset,scene?:Scene): Layer {
 const {naturalWidth:w,naturalHeight:h}=asset.image
 const fit=scene?Math.min(scene.width*.85/w,scene.height*.85/h,1):1
 return {...commonLayer(asset.name,scene?scene.width/2:w/2,scene?scene.height/2:h/2,w*fit,h*fit),type:"image",asset:asset.id}
}
export function textLayer(s:Scene,text="Your text"):Layer {
 return {...commonLayer("Text",s.width/2,s.height/2,s.width*.72,Math.max(1,s.height*.13)),type:"text",text,font:"Sans",align:"center",bold:true,color:"#ffffff"}
}
export function stickerLayer(s:Scene,shape:keyof typeof stickerPaths,color:string):Layer {
 const size=Math.min(s.width,s.height)*.32
 return {...commonLayer(shape,s.width/2,s.height/2,size,size),type:"sticker",shape,color}
}
export function renderScene(canvas:HTMLCanvasElement,scene:Scene,assets:Assets,maxEdge=Infinity){
 const factor=Math.min(1,maxEdge/Math.max(scene.width,scene.height)),w=Math.max(1,Math.round(scene.width*factor)),h=Math.max(1,Math.round(scene.height*factor))
 if(canvas.width!==w)canvas.width=w
 if(canvas.height!==h)canvas.height=h
 const ctx=canvas.getContext("2d")
 if(!ctx)throw Error("Canvas rendering is unavailable.")
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);ctx.scale(w/scene.width,h/scene.height)
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high"
 const makeBuffer=()=>{
  const buffer=document.createElement("canvas");buffer.width=w;buffer.height=h
  const context=buffer.getContext("2d");if(!context)throw Error("Clipping canvas is unavailable.")
  context.imageSmoothingQuality="high";return {buffer,context}
 }
 let a:ReturnType<typeof makeBuffer>|undefined,b:ReturnType<typeof makeBuffer>|undefined
 try{
  for(let i=0;i<scene.layers.length;i++){
   const layer=scene.layers[i],needsAlpha=!!scene.layers[i+1]?.clipBelow
   if(!layer.clipBelow&&!needsAlpha){paintLayer(ctx,layer,assets);continue}
   a??=makeBuffer()
   const layerCtx=a.context
   layerCtx.setTransform(1,0,0,1,0,0);layerCtx.clearRect(0,0,w,h);layerCtx.scale(w/scene.width,h/scene.height)
   paintLayer(layerCtx,{...layer,blend:"source-over"},assets)
   if(layer.clipBelow){
    layerCtx.setTransform(1,0,0,1,0,0)
    if(!b||i===0)layerCtx.clearRect(0,0,w,h)
    else{layerCtx.globalCompositeOperation="destination-in";layerCtx.drawImage(b.buffer,0,0);layerCtx.globalCompositeOperation="source-over"}
   }
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation=layer.blend;ctx.drawImage(a.buffer,0,0);ctx.restore()
   if(needsAlpha){const old=b;b=a;a=old}
  }
 }finally{if(a){a.buffer.width=1;a.buffer.height=1}if(b){b.buffer.width=1;b.buffer.height=1}}
}
function paintLayer(ctx:CanvasRenderingContext2D,l:Layer,assets:Assets){
  if(!l.visible||!l.opacity)return
  ctx.save()
  ctx.translate(l.x,l.y);ctx.rotate(l.angle*Math.PI/180);ctx.scale(l.flipX?-1:1,l.flipY?-1:1);ctx.translate(-l.w/2,-l.h/2)
  ctx.globalAlpha=l.opacity;ctx.globalCompositeOperation=l.blend
  for(const region of l.masks||[]){
   const path=new Path2D()
   if(region.mode==="hide")path.rect(-1,-1,l.w+2,l.h+2)
   region.points.forEach(([x,y],i)=>{if(i===0)path.moveTo(x*l.w,y*l.h);else path.lineTo(x*l.w,y*l.h)})
   path.closePath();ctx.clip(path,"evenodd")
  }
  if(l.type==="image"){
   const asset=assets.get(l.asset)
   if(!asset)throw Error("A project image is missing.")
   const im=asset.image, scale=Math.max(l.w/im.naturalWidth,l.h/im.naturalHeight)
   const sw=l.w/scale,sh=l.h/scale
   ctx.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,0,0,l.w,l.h)
  }else if(l.type==="sticker"){
   ctx.scale(l.w/100,l.h/100);ctx.fillStyle=l.color;ctx.fill(new Path2D(stickerPaths[l.shape]),"evenodd")
  }else if(l.type==="shape"){ctx.fillStyle=l.color;ctx.fillRect(0,0,l.w,l.h)}
  else if(l.type==="text"){
   const lines=l.text.split(/\r?\n/);const lineH=l.h/lines.length
   const family=l.font==="Serif"?"Georgia,serif":l.font==="Mono"?"Consolas,monospace":"Arial,sans-serif"
   ctx.font=(l.bold?"bold ":"")+lineH*.8+"px "+family
   ctx.textAlign=l.align;ctx.textBaseline="middle";ctx.fillStyle=l.color
   lines.forEach((line,i)=>ctx.fillText(line,l.align==="left"?0:l.align==="center"?l.w/2:l.w,lineH*(i+.5),l.w))
  }else{
   ctx.fillStyle=l.color;ctx.strokeStyle=l.color;ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=l.weight*Math.min(l.w,l.h)
   ctx.beginPath();const first=l.points[0];ctx.moveTo(first[0]*l.w,first[1]*l.h)
   if(l.points.length===1){ctx.arc(first[0]*l.w,first[1]*l.h,ctx.lineWidth/2,0,Math.PI*2);ctx.fill()}
   else{for(const [x,y] of l.points.slice(1))ctx.lineTo(x*l.w,y*l.h);ctx.stroke()}
  }
  ctx.restore()
}
export function toLayerPoint(l:Layer,[x,y]:Point):Point{
 const a=-l.angle*Math.PI/180,dx=x-l.x,dy=y-l.y
 return [.5+(dx*Math.cos(a)-dy*Math.sin(a))*(l.flipX?-1:1)/l.w,.5+(dx*Math.sin(a)+dy*Math.cos(a))*(l.flipY?-1:1)/l.h]
}
export type SelectionShape="Rectangle"|"Ellipse"|"Lasso"
export function selectionPolygon(shape:SelectionShape,points:Point[]):Point[]{
 if(shape==="Lasso")return points.slice()
 const [x,y]=points[0],[u,v]=points.at(-1)!
 if(shape==="Rectangle")return [[x,y],[u,y],[u,v],[x,v]]
 const cx=(x+u)/2,cy=(y+v)/2,rx=Math.abs(u-x)/2,ry=Math.abs(v-y)/2
 return Array.from({length:72},(_,i)=>[cx+rx*Math.cos(i*2*Math.PI/72),cy+ry*Math.sin(i*2*Math.PI/72)])
}
export function makeStroke(points:Point[],weight:number,color:string):Layer {
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
 for(const [x,y] of points){minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(maxY,y)}
 const w=maxX-minX+weight,h=maxY-minY+weight,x=minX-weight/2,y=minY-weight/2
 return {...commonLayer("Brush stroke",x+w/2,y+h/2,w,h),type:"stroke",color,weight:weight/Math.min(w,h),points:points.map(([px,py])=>[(px-x)/w,(py-y)/h])}
}
export function hit(l:Layer,x:number,y:number){
 const a=-l.angle*Math.PI/180,dx=x-l.x,dy=y-l.y
 return l.visible&&Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<=l.w/2&&Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<=l.h/2
}
export function collage(s:Scene,layout:"Columns"|"Rows"|"Grid",gap:number):Scene{
 const images=s.layers.filter(l=>l.type==="image"&&l.visible)
 if(images.length<2)throw Error("Add a second photo before arranging a collage.")
 const cols=layout==="Columns"?images.length:layout==="Rows"?1:Math.ceil(Math.sqrt(images.length)),rows=Math.ceil(images.length/cols)
 const g=Math.min(gap,s.width/(cols*4),s.height/(rows*4)),w=(s.width-(cols+1)*g)/cols,h=(s.height-(rows+1)*g)/rows
 const placements=new Map(images.map((l,i)=>[l.id,{x:g+(i%cols)*(w+g)+w/2,y:g+Math.floor(i/cols)*(h+g)+h/2,w,h,angle:0}]))
 return {...s,layers:s.layers.map(l=>({...l,...placements.get(l.id)}))}
}
export function template(s:Scene,style:"Editorial"|"Postcard"|"Signal"):Scene{
 const {width:w,height:h}=s
 const band=style==="Editorial"?0.28:style==="Postcard"?.21:.34
 const panel:Layer={...commonLayer("Caption panel",w/2,h*(1-band/2),w,h*band),type:"shape",color:style==="Editorial"?"#18151f":style==="Postcard"?"#fff4df":"#c9e36c"}
 const title=textLayer(s,style==="Editorial"?"FIELD NOTES":style==="Postcard"?"A postcard from here":"In focus")
 Object.assign(title,{x:w*.49,y:h*(1-band/2),w:w*.80,h:h*band*.53,font:style==="Postcard"?"Serif":"Sans",color:style==="Editorial"?"#ffffff":"#252429",align:"left"})
 return {...s,layers:[...s.layers,panel,title]}
}
export function validateBudget(assets:Assets) {
 if(assets.size>35||[...assets.values()].reduce((sum,a)=>sum+a.image.naturalWidth*a.image.naturalHeight,0)>80_000_000)throw Error("Use up to 35 photos and 80 megapixels total per project.")
}
async function decodeAsset(data:string,name:string,id=crypto.randomUUID() as string):Promise<Asset>{
 const image=new Image();image.src=data;await image.decode()
 if(image.naturalWidth*image.naturalHeight>48_000_000||Math.max(image.naturalHeight,image.naturalWidth)>32767)throw Error("Use images up to 48 megapixels and 32,767 pixels per side.")
 return {id,name:name.slice(0,150),data,image}
}
export async function readAsset(file:File):Promise<Asset>{
 if(file.size>64*1048576)throw Error("Each photo must be smaller than 64 MB.")
 const bytes=new Uint8Array(await file.slice(0,262144).arrayBuffer())
 const mime=signature(bytes)
 if(!mime)throw Error("Choose a JPEG, PNG or WebP photo.")
 const meta=imageMetadata(bytes)
 if(Number(meta.width)*Number(meta.height)>48e6)throw Error("Use images up to 48 megapixels.")
 const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error("Could not read the image."));reader.readAsDataURL(new Blob([file],{type:mime}))})
 return decodeAsset(data,file.name)
}
export async function openProject(file:File):Promise<{assets:Assets;scene:Scene}>{
 if(file.size>128*1048576)throw Error("Project exceeds 128 MB.")
 const parsed=projectSchema.safeParse(JSON.parse(await file.text()))
 if(!parsed.success)throw Error("Choose a valid UTLIO layer project, version 1.")
 const {scene,assets:rows}=parsed.data
 if(scene.width*scene.height>48e6||new Set(scene.layers.map(l=>l.id)).size!==scene.layers.length)throw Error("Invalid project dimensions or layer identifiers.")
 const assets:Assets=new Map()
 for(const row of rows){
  if(assets.has(row.id))throw Error("Duplicate project photo identifier.")
  const bytes=Uint8Array.from(atob(row.data.slice(row.data.indexOf(",")+1,row.data.indexOf(",")+1+Math.min(349524, row.data.length-row.data.indexOf(",")-1))),c=>c.charCodeAt(0))
  if(!signature(bytes))throw Error("Unsupported project photo.")
  const meta=imageMetadata(bytes)
  if(Number(meta.width)*Number(meta.height)>48e6)throw Error("Project photo exceeds 48 megapixels.")
  assets.set(row.id,await decodeAsset(row.data,row.name,row.id));validateBudget(assets)
 }
 if(scene.layers.some(l=>l.type==="image"&&!assets.has(l.asset)))throw Error("Project refers to a missing photo.")
 return {assets,scene}
}
export function serializeProject(scene:Scene,assets:Assets){
 const used=new Set(scene.layers.flatMap(l=>l.type==="image"?[l.asset]:[]))
 const project=new Blob([JSON.stringify({format:"utlio-layer-project",version:1,scene,assets:[...assets.values()].filter(a=>used.has(a.id)).map(({id,name,data})=>({id,name,data}))})],{type:"application/json"})
 if(project.size>128*1048576)throw Error("Project exceeds 128 MB. Remove unused layers or use smaller source photos.")
 return project
}
export async function rasterize(scene:Scene,assets:Assets):Promise<Blob>{
 const c=document.createElement("canvas")
 try{renderScene(c,scene,assets);return await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("PNG export failed.")),"image/png"))}
 finally{c.width=1;c.height=1}
}


