export const voiceRevision='2c301ff95a826f76ec9ff3d93233318f91362bf5';
export const voiceDirectory='sukhan-voice-'+voiceRevision;
const weights=[
  ['omnivoice-f16.bin',1_225_531_648],
  ['decoder-f32.bin',89_344_256]
];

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
