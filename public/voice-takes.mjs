import { pcmWav, rate, speechGain } from './recital.mjs';

export async function readingKey(text) {
  const passage=text.normalize('NFC').replace(/\s+/gu,' ').trim();
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(passage));
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}

// Convert a phone recording locally into the same mono WAV we preview and play.
// This path never calls transcription or the generative voice service.
export async function prepareTake(blob) {
  if(!blob?.size || blob.size>8_000_000) throw new Error('Choose an audio file under 8 MB.');
  const ctx=new OfflineAudioContext(1,1,rate);
  const data=await ctx.decodeAudioData(await blob.arrayBuffer()).catch(()=>null);
  if(!data || data.duration<.1 || data.duration>30) throw new Error('Choose a playable clip up to 30 seconds long.');
  const mono=new Float32Array(data.length);
  for(let i=0;i<data.numberOfChannels;i++){
    const channel=data.getChannelData(i);
    for(let j=0;j<mono.length;j++)mono[j]+=channel[j]/data.numberOfChannels;
  }
  if(!mono.some(sample=>Math.abs(sample)>.002)) throw new Error('That recording was silent. Try again closer to the microphone.');
  const gain=speechGain(mono);
  for(let i=0;i<mono.length;i++) mono[i]*=gain;
  return pcmWav(mono);
}

export async function encodeTake(bytes) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(new Error('Could not read the recording.'));
    reader.readAsDataURL(new Blob([bytes],{type:'audio/wav'}));
  });
}
