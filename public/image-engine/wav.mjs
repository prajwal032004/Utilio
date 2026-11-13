export function wavHeader(samples, channels, rate) {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  const str = (offset, text) => [...text].forEach((c, i) => view.setUint8(offset+i,c.charCodeAt(0)));
  const bytes = samples * channels * 2;
  str(0,'RIFF');view.setUint32(4,36+bytes,true);str(8,'WAVE');str(12,'fmt ');view.setUint32(16,16,true);
  view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,rate,true);view.setUint32(28,rate*channels*2,true);
  view.setUint16(32,channels*2,true);view.setUint16(34,16,true);str(36,'data');view.setUint32(40,bytes,true);
  return buffer;
}
export function pcm16(planes) {
  const bytes = new ArrayBuffer(planes[0].length * planes.length * 2), v = new DataView(bytes);
  for(let i=0,p=0;i<planes[0].length;i++)for(const channel of planes){
    const sample=Math.max(-1,Math.min(1,channel[i]));v.setInt16(p,Math.round(sample*(sample<0?32768:32767)),true);p+=2;
  }
  return bytes;
}
