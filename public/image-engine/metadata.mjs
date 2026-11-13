/** Read bounded container headers without decoding pixel data or GPS tags. */
export function imageMetadata(bytes) {
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const info={};
  if(bytes.length<12)return info;
  const text=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
  if(text(1,3)==='PNG' && bytes.length>=29){
    info.width=d.getUint32(16);info.height=d.getUint32(20);
    info['Bit depth']=bytes[24]+' bits per channel';
    const color={0:'Grayscale',2:'RGB',3:'Indexed',4:'Grayscale + alpha',6:'RGBA'};
    if(color[bytes[25]])info['Color model']=color[bytes[25]];
    for(let i=8;i+12<=bytes.length;){
      const len=d.getUint32(i),tag=text(i+4,4);if(i+12+len>bytes.length)break;
      if(tag==='pHYs' && len===9 && bytes[i+16]===1)info['Pixel density']=Math.round(d.getUint32(i+8)*.0254)+' × '+Math.round(d.getUint32(i+12)*.0254)+' dpi';
      if(tag==='IDAT')break;i+=len+12;
    }
  } else if(text(0,4)==='RIFF'&&text(8,4)==='WEBP'){
    const chunk=text(12,4);
    if(chunk==='VP8X' && bytes.length>=30){const uint24=i=>bytes[i]|bytes[i+1]<<8|bytes[i+2]<<16;info.width=1+uint24(24);info.height=1+uint24(27);info['Alpha channel']=bytes[20]&16?'Present':'Absent';}
    else if(chunk==='VP8L' && bytes.length>=25 && bytes[20]===47){const bits=d.getUint32(21,true);info.width=(bits&0x3fff)+1;info.height=((bits>>>14)&0x3fff)+1;}
    else if(chunk==='VP8 '&& bytes.length>=30){info.width=d.getUint16(26,true)&0x3fff;info.height=d.getUint16(28,true)&0x3fff;}
  } else if(d.getUint16(0)===0xffd8){
    for(let i=2;i+4<=bytes.length;){
      if(bytes[i]!==255)break;const marker=bytes[i+1];if(marker===0xda||marker===0xd9)break;
      if(marker===255){i++;continue;}
      const len=d.getUint16(i+2),end=i+2+len;if(len<2||end>bytes.length)break;
      const base=i+10;
      if(marker===0xe1 && text(i+4,6)==='Exif\x00\x00' && base+8<=end){
        const little=text(base,2)==='II';
        if((little||text(base,2)==='MM') && d.getUint16(base+2,little)===42){
          const ifd=base+d.getUint32(base+4,little);
          if(ifd>=base && ifd+2<=end){
            const count=d.getUint16(ifd,little);
            for(let j=0;j<Math.min(count,256);j++){
              const entry=ifd+2+j*12;if(entry+12>end)break;
              const tag=d.getUint16(entry,little),type=d.getUint16(entry+2,little),length=d.getUint32(entry+4,little);
              const name={271:'Camera make',272:'Camera model',305:'Software',306:'Capture date'}[tag];
              if(name && type===2 && length>0 && length<=256){
                const value=length<=4?entry+8:base+d.getUint32(entry+8,little);
                if(value>=base&&value+length<=end)info[name]=text(value,length).replace(/[\x00-\x1f\x7f]/g,'').trim();
              }
              if(tag===274&&type===3&&length===1)info['EXIF orientation']=String(d.getUint16(entry+8,little));
            }
          }
        }
      }
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&len>=8){info.width=d.getUint16(i+7);info.height=d.getUint16(i+5);info['Bit depth']=bytes[i+4]+' bits per channel';}
      i=end;
    }
  }
  return info;
}
