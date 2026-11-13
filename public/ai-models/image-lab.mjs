import * as ort from '/ai-runtime/ort.wasm.min.mjs'
ort.env.wasm.wasmPaths = new URL('/ai-runtime/', self.location.origin).href
ort.env.wasm.numThreads = 1
ort.env.logLevel = 'error'
const models = {
  upscale: ['sr3', '85f36ff88cc504a24af5e0602148bc56a8aa09a58eca8c0da2756f3e8186035e'],
  style: ['mosaic', '813b98a09ba3d4e80686c449198039835203caecc1dafedaf86e39aee1e3c1d1'],
  expand: ['migan', '6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b'],
  remove: ['migan', '6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b']
}
const status = (label,progress) => self.postMessage({label,progress})
const clamp = (v,max) => Math.min(Math.max(v,0),max)
function surface(w,h) {
  const canvas = new OffscreenCanvas(w,h)
  const ctx = canvas.getContext('2d', {willReadFrequently:true})
  if (!ctx) throw Error('Image canvas is unavailable on this device.')
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  return ctx
}
async function predict(session,feeds) {
  let outputs
  try {
    outputs = await session.run(feeds)
    const output = outputs[session.outputNames[0]]
    return { data: output.data.slice(), dims: output.dims }
  } finally {
    Object.values(feeds).forEach(t => t.dispose())
    if(outputs) Object.values(outputs).forEach(t => t.dispose())
  }
}
async function upscale(image,session) {
  const w=image.width,h=image.height
  if (w*h>1500000 || Math.max(w,h)>4096) throw Error('Resize to 1.5 megapixels or less and at most 4096 px per edge before upscaling.')
  const input=surface(w,h); input.drawImage(image,0,0)
  const pixels=input.getImageData(0,0,w,h).data
  const out=surface(w*3,h*3); out.drawImage(image,0,0,w*3,h*3)
  const tile=224, pad=8, usable=tile-pad*2
  const total=Math.ceil(w/usable)*Math.ceil(h/usable)
  let count=0
  for(let y=0;y<h;y+=usable) for(let x=0;x<w;x+=usable) {
    status('Upscaling tile '+(++count)+' of '+total+'…',45+Math.round(48*(count-1)/total))
    const luma=new Float32Array(tile*tile)
    for(let j=0;j<tile;j++) for(let i=0;i<tile;i++) {
      const p=4*(clamp(y+j-pad,h-1)*w+clamp(x+i-pad,w-1))
      luma[j*tile+i]=(.299*pixels[p]+.587*pixels[p+1]+.114*pixels[p+2])/255
    }
    const result=await predict(session,{[session.inputNames[0]]:new ort.Tensor('float32',luma,[1,1,tile,tile])})
    const stride=result.dims[3]
    if(stride!==tile*3) throw Error('Unexpected super-resolution model output.')
    const tw=Math.min(usable,w-x)*3, th=Math.min(usable,h-y)*3
    const target=out.getImageData(x*3,y*3,tw,th)
    for(let j=0;j<th;j++) for(let i=0;i<tw;i++) {
      const p=4*(j*tw+i), d=target.data
      const delta=result.data[(j+pad*3)*stride+i+pad*3]*255-(.299*d[p]+.587*d[p+1]+.114*d[p+2])
      d[p]+=delta;d[p+1]+=delta;d[p+2]+=delta
    }
    out.putImageData(target,x*3,y*3)
  }
  return out
}
function planes(rgba,n,ArrayType) {
  const channels=new ArrayType(n*3)
  for(let i=0;i<n;i++) for(let k=0;k<3;k++) channels[k*n+i]=rgba[i*4+k]
  return channels
}
async function stylize(image,session,strength) {
  const factor=Math.min(1,640/Math.max(image.width,image.height))
  const w=Math.max(1,Math.round(image.width*factor)),h=Math.max(1,Math.round(image.height*factor))
  const iw=Math.max(16,Math.ceil(w/4)*4),ih=Math.max(16,Math.ceil(h/4)*4)
  const ctx=surface(iw,ih); ctx.drawImage(image,0,0,w,h)
  const data=ctx.getImageData(0,0,iw,ih), n=iw*ih
  // Replicate right and bottom boundaries before feeding the network.
  for(let y=0;y<ih;y++)for(let x=0;x<iw;x++)if(x>=w||y>=h){
    const src=(Math.min(y,h-1)*iw+Math.min(x,w-1))*4
    data.data.copyWithin((y*iw+x)*4,src,src+4)
  }
  status('Rendering mosaic textures…',55)
  const result=await predict(session,{[session.inputNames[0]]:new ort.Tensor('float32',planes(data.data,n,Float32Array),[1,3,ih,iw])})
  if(result.dims[2]!==ih||result.dims[3]!==iw) throw Error('Unexpected style model dimensions.')
  for(let i=0;i<n;i++) for(let k=0;k<3;k++) {
    const p=i*4+k
    data.data[p]=data.data[p]*(1-strength)+clamp(result.data[k*n+i],255)*strength
  }
  const out=surface(w,h); out.putImageData(data,0,0)
  return out
}
async function inpaint(image,session,strokes) {
  const {width:w,height:h}=image
  if(w*h>6000000 || Math.max(w,h)>5000) throw Error('Resize to 6 megapixels or less, with at most 5000 px per edge, before object removal.')
  const ctx=surface(w,h);ctx.drawImage(image,0,0)
  const mask=surface(w,h); mask.fillStyle='white'; mask.fillRect(0,0,w,h)
  mask.strokeStyle='black';mask.fillStyle='black';mask.lineCap='round';mask.lineJoin='round'
  let left=w,right=0,top=h,bottom=0
  for(const stroke of strokes) {
    const radius=Math.max(1,Math.min(w,h)*stroke.size/200)
    if(!stroke.points.length)continue
    mask.lineWidth=radius*2
    mask.beginPath()
    for(const [i,p] of stroke.points.entries()){
      const x=p[0]*w,y=p[1]*h
      if(!i)mask.moveTo(x,y);else mask.lineTo(x,y)
      left=Math.min(left,x-radius);right=Math.max(right,x+radius)
      top=Math.min(top,y-radius);bottom=Math.max(bottom,y+radius)
    }
    mask.stroke()
    const [x,y]=stroke.points[0]
    mask.beginPath();mask.arc(x*w,y*h,radius,0,2*Math.PI);mask.fill()
  }
  if(left>=right||top>=bottom) throw Error('Paint over the object first.')
  // Pass only the marked region plus context. Untouched source pixels stay unchanged.
  const margin=Math.max(96,Math.ceil(Math.max(right-left,bottom-top)*.6))
  const ox=Math.max(0,Math.floor(left-margin)), oy=Math.max(0,Math.floor(top-margin))
  const cw=Math.min(w,Math.ceil(right+margin))-ox, ch=Math.min(h,Math.ceil(bottom+margin))-oy
  const scale=Math.min(1,1024/Math.max(cw,ch)), sw=Math.max(1,Math.round(cw*scale)), sh=Math.max(1,Math.round(ch*scale))
  const rgb=surface(sw,sh);rgb.drawImage(ctx.canvas,ox,oy,cw,ch,0,0,sw,sh)
  const smallMask=surface(sw,sh);smallMask.drawImage(mask.canvas,ox,oy,cw,ch,0,0,sw,sh)
  const bytes=rgb.getImageData(0,0,sw,sh), maskValues=smallMask.getImageData(0,0,sw,sh).data
  const n=sw*sh, binary=new Uint8Array(n)
  for(let i=0;i<n;i++)binary[i]=maskValues[4*i]<250?0:255
  status('Reconstructing the painted region…',55)
  const result=await predict(session,{image:new ort.Tensor('uint8',planes(bytes.data,n,Uint8Array),[1,3,sh,sw]),mask:new ort.Tensor('uint8',binary,[1,1,sh,sw])})
  if(result.dims[2]!==sh||result.dims[3]!==sw)throw Error('Unexpected inpainting output.')
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)bytes.data[4*i+k]=result.data[k*n+i]
  rgb.putImageData(bytes,0,0)
  const filled=surface(cw,ch);filled.drawImage(rgb.canvas,0,0,cw,ch)
  const orig=ctx.getImageData(ox,oy,cw,ch), patch=filled.getImageData(0,0,cw,ch).data, alpha=mask.getImageData(ox,oy,cw,ch).data
  for(let i=0;i<orig.data.length;i+=4)if(alpha[i]<255){
    const mix=1-alpha[i]/255
    for(let k=0;k<3;k++)orig.data[i+k]=orig.data[i+k]*(1-mix)+patch[i+k]*mix
  }
  ctx.putImageData(orig,ox,oy)
  return ctx
}
function reflect(x,n) {
  const period=2*n
  const i=((x%period)+period)%period
  return i<n?i:period-1-i
}
function expansion(image,margin,edges) {
  if(!Number.isFinite(margin)||margin<.02||margin>.35)throw Error('Choose a margin between 2% and 35%.')
  const horizontal=Math.max(1,Math.round(image.width*margin)),vertical=Math.max(1,Math.round(image.height*margin))
  const [left,top,right,bottom]=['left','top','right','bottom'].map((edge,i)=>edges.includes(edge)?(i%2?vertical:horizontal):0)
  if(!(left||top||right||bottom))throw Error('Choose at least one edge to expand.')
  const w=image.width+left+right,h=image.height+top+bottom
  if(w*h>1500000||Math.max(w,h)>2000)throw Error('Use a smaller source or margin. Expanded output supports up to 1.5 MP and 2000 px per edge.')
  return {w,h,left,top}
}
async function expand(image,session,options) {
  const {w,h,left,top}=options
  const iw=image.width,ih=image.height, n=w*h,src=surface(iw,ih)
  src.drawImage(image,0,0)
  const before=src.getImageData(0,0,iw,ih).data
  const out=surface(w,h), pixels=out.createImageData(w,h)
  const mask=new Uint8Array(n)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sx=x-left,sy=y-top,i=y*w+x,q=4*(reflect(sy,ih)*iw+reflect(sx,iw))
    mask[i]=sx>=0&&sx<iw&&sy>=0&&sy<ih?255:0
    for(let k=0;k<4;k++)pixels.data[4*i+k]=before[q+k]
  }
  status('Extending the selected edges…',55)
  const result=await predict(session,{image:new ort.Tensor('uint8',planes(pixels.data,n,Uint8Array),[1,3,h,w]),mask:new ort.Tensor('uint8',mask,[1,1,h,w])})
  if(result.dims[2]!==h||result.dims[3]!==w)throw Error('Unexpected expansion model output.')
  const feather=Math.max(1,Math.min(5,Math.ceil(Math.min(iw,ih)*.015)))
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const i=y*w+x
    if(mask[i])continue
    const distance=Math.hypot(Math.max(left-x,0,x-(left+iw-1)),Math.max(top-y,0,y-(top+ih-1)))
    const a=Math.min(1,distance/feather)
    const blend=a*a*(3-2*a)
    for(let k=0;k<3;k++)pixels.data[4*i+k]=pixels.data[4*i+k]*(1-blend)+result.data[k*n+i]*blend
  }
  out.putImageData(pixels,0,0)
  return out
}
self.onmessage=async({data})=>{
  let image,session
  try{
    if(!models[data.mode])throw Error('Unknown image operation.')
    image=await createImageBitmap(data.file)
    if(image.width*image.height>40000000)throw Error('Use a source under 40 megapixels.')
    if(data.mode==='upscale'&&(image.width*image.height>1500000||Math.max(image.width,image.height)>4096))throw Error('Resize to 1.5 megapixels or less and at most 4096 px per edge before upscaling.')
    if(data.mode==='remove'&&(image.width*image.height>6000000||Math.max(image.width,image.height)>5000))throw Error('Resize to 6 megapixels or less, with at most 5000 px per edge, before object removal.')
    const expansionOptions=data.mode==='expand'?expansion(image,data.margin,data.edges):null
    const [name,hash]=models[data.mode]
    status('Loading model weights…',15)
    const res=await fetch('/ai-models/'+name+'.onnx')
    if(!res.ok)throw Error('Could not load model weights. Reconnect and retry.')
    const bytes=await res.arrayBuffer()
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('')
    if(digest!==hash)throw Error('Model integrity check failed. Reload this page and retry.')
    status('Starting local inference…',36)
    session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all',logSeverityLevel:3})
    const out=data.mode==='expand'?await expand(image,session,expansionOptions):data.mode==='upscale'?await upscale(image,session):data.mode==='remove'?await inpaint(image,session,data.strokes):await stylize(image,session,clamp(Number(data.strength)||0,1))
    status('Encoding PNG…',95)
    self.postMessage({blob:await out.canvas.convertToBlob({type:'image/png'}),width:out.canvas.width,height:out.canvas.height})
  }catch(e){self.postMessage({error:e.message||String(e)})}
  finally{image?.close();if(session)await session.release()}
}
