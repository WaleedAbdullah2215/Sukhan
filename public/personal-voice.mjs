export const voiceRevision='2c301ff95a826f76ec9ff3d93233318f91362bf5';
export const voiceDirectory='sukhan-voice-'+voiceRevision;
const weights=[
  ['omnivoice-f16.bin',1_225_531_648],
  ['decoder-f32.bin',89_344_256]
];

export function speechChunks(text,language) {
  const lines=text.trim().split(/\s*\n\s*/u).filter(Boolean);
  const separator=language==='ur'?'۔':'.';
  const combined=lines.map((line,index)=>index<lines.length-1&&!/[۔؟.!?،,؛;]$/u.test(line)?line+separator:line).join(' ');
  const parts=[];
  let part='';
  for (const word of combined.split(/\s+/u).filter(Boolean)) {
    if (part && part.length+word.length+1>132) { parts.push(part); part=''; }
    part+=(part?' ':'')+word;
  }
  if (part) parts.push(part);
  return parts;
}

export async function voiceDownloadsRemaining() {
  try {
    const root=await navigator.storage.getDirectory();
    const folder=await root.getDirectoryHandle(voiceDirectory);
    const missing=await Promise.all(weights.map(async ([name,bytes])=>{
      try {
        const handle=await folder.getFileHandle(name);
        return (await handle.getFile()).size>=bytes?0:bytes;
      } catch (error) {
        if (error.name!=='NotFoundError') throw error;
        return bytes;
      }
    }));
    return missing.reduce((sum,bytes)=>sum+bytes,0);
  } catch (error) {
    if (error.name!=='NotFoundError') throw error;
    return weights.reduce((sum,[,bytes])=>sum+bytes,0);
  }
}
