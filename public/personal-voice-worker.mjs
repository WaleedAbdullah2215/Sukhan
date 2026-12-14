import { OmniVoiceEngine } from '/voice-engine/omnivoice-engine.js';
import { AudioDecoder } from '/voice-engine/audio-decoder.js';
import { Qwen2Tokenizer } from '/voice-engine/qwen2-tokenizer.js';
import { speechChunks, voiceDirectory, voiceRevision } from './personal-voice.mjs';
import { planRecital, renderSpeech } from './recital.mjs';

// Prompt layout and shifted diffusion schedule adapted from VocoLoco and OmniVoice (Apache-2.0).
const weights='https://huggingface.co/Gigsu/vocoloco-onnx/resolve/'+voiceRevision+'/';
let models;
const progress=(message,percent)=>postMessage({progress:message,percent});

async function asset(path) {
  const url=weights+path;
  const cache=await caches.open('sukhan-voice-metadata-'+voiceRevision);
  const cached=await cache.match(url);
  if (cached) return cached.json();
  const response=await fetch(url,{credentials:'omit'});
  if (!response.ok) throw new Error('The voice model files could not be reached.');
  const json=await response.clone().json();
  await cache.put(url,response);
  return json;
}

async function weightFile(directory,name,manifest) {
  const handle=await directory.getFileHandle(name+'.bin',{create:true});
  const minimum=Math.max(...Object.values(manifest.tensors).map(tensor=>tensor.offset+tensor.bytes));
  let file=await handle.getFile();
  if (file.size<minimum) {
    const label=name==='omnivoice-f16'?'Downloading Waleed’s voice…':'Downloading audio files…';
    progress(label,0);
    const response=await fetch(weights+'engine/'+name+'.bin',{credentials:'omit'});
    if (!response.ok || !response.body) throw new Error('The voice download was interrupted. Try again on Wi-Fi.');
    let received=0, shown=0;
    const meter=new TransformStream({transform(chunk,controller) {
      received+=chunk.byteLength;
      const percent=Math.min(100,Math.floor(received*100/minimum));
      if (percent!==shown) { shown=percent; progress(label,percent); }
      controller.enqueue(chunk);
    }});
    await response.body.pipeThrough(meter).pipeTo(await handle.createWritable());
    file=await handle.getFile();
    if (file.size<minimum) throw new Error('The voice download was incomplete. Try again.');
  }
  return {read:(offset,bytes)=>file.slice(offset,offset+bytes).arrayBuffer()};
}

async function loadModels() {
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
  if (!adapter?.features.has('shader-f16')) throw new Error('Waleed’s on-device voice needs a browser with compatible WebGPU.');
  const root=await navigator.storage.getDirectory();
  const folder=await root.getDirectoryHandle(voiceDirectory,{create:true});
  progress('Finding the voice files…');
  const [main,decoderInfo,tokenizerInfo]=await Promise.all([
    asset('engine/omnivoice-f16.json'),asset('engine/decoder-f32.json'),asset('tokenizer.json')
  ]);
  const mainFile=await weightFile(folder,'omnivoice-f16',main);
  const decoderFile=await weightFile(folder,'decoder-f32',decoderInfo);
  progress('Loading Waleed’s voice on this device…');
  const limits=adapter.limits;
  const device=await adapter.requestDevice({requiredFeatures:['shader-f16'],requiredLimits:{
    maxStorageBufferBindingSize:limits.maxStorageBufferBindingSize,maxBufferSize:limits.maxBufferSize,
    maxComputeWorkgroupStorageSize:limits.maxComputeWorkgroupStorageSize,maxComputeInvocationsPerWorkgroup:limits.maxComputeInvocationsPerWorkgroup
  }});
  device.lost.then(()=>{ models=undefined; });
  try {
    const engine=await OmniVoiceEngine.load(device,main,mainFile,{act:'f16',segments:8});
    const decoder=await AudioDecoder.load(device,decoderInfo,decoderFile);
    return {engine,decoder,tokenizer:new Qwen2Tokenizer(tokenizerInfo)};
  } catch (error) { device.destroy(); throw error; }
}

async function speak({text,frames:target},voice,language,{engine,decoder,tokenizer}) {
  const timed=voice.tokens[0].length;
  const reference=voice.text.replace(/([۔؟])\.$/u,'$1');
  const prefix=tokenizer.encode('<|denoise|><|lang_start|>'+language+'<|lang_end|><|instruct_start|>None<|instruct_end|><|text_start|>'+reference+' '+text+'<|text_end|>');
  const mask=engine.cfg.MASK_ID;
  const tracks=voice.tokens.length;
  const width=prefix.length+timed+target;
  const input=new Int32Array(tracks*width).fill(mask);
  for (let track=0;track<tracks;track++) {
    input.set(prefix,track*width);
    input.set(voice.tokens[track],track*width+prefix.length);
  }
  await engine.tuneFor(width,target);
  const plan=engine.plan(width,target);
  try {
    await plan.setInputs(input,prefix.length);
    const output=new Int32Array(tracks*target).fill(mask);
    const predicted=new Int32Array(output.length);
    const scores=new Float32Array(output.length);
    const steps=32;
    const shift=t=>0.1*t/(1-0.9*t);
    let remaining=output.length;
    for (let step=0;step<steps && remaining;step++) {
      const fill=step===steps-1?remaining:Math.min(remaining,Math.ceil(output.length*(shift((step+1)/steps)-shift(step/steps))));
      if (!fill) continue;
      plan.setTargets(output);
      await plan.step(predicted,scores,{guidanceScale:2,layerPenalty:5});
      const candidates=[];
      for (let i=0;i<output.length;i++) if (output[i]===mask) candidates.push(i);
      for (const i of candidates) scores[i]-=Math.log(-Math.log(Math.max(1e-7,Math.random())))*5;
      candidates.sort((a,b)=>scores[b]-scores[a]);
      for (let i=0;i<fill;i++) output[candidates[i]]=predicted[candidates[i]];
      remaining-=fill;
    }
    return await decoder.decode(output,target);
  } finally { plan.destroy(); }
}

self.onmessage=async ({data:{text,voice,language,pace}})=>{
  try {
    const normalized=speechChunks(text,language).join(' ');
    const parts=planRecital(normalized,voice,pace);
    if (!parts.length) throw new Error('Add some text to read aloud.');
    models||=await loadModels();
    const clips=[];
    for (let i=0;i<parts.length;i++) {
      progress(parts.length===1?'Reading in Waleed’s voice…':'Reading part '+(i+1)+' of '+parts.length+'…');
      clips.push(await speak(parts[i],voice,language==='en'?'en':'ur',models));
    }
    const audio=renderSpeech(clips);
    postMessage({audio},[audio]);
  } catch (error) {
    const message=error.name==='QuotaExceededError'?'There isn’t enough space to download Waleed’s voice.':error.message;
    postMessage({error:message || 'This device couldn’t generate the recording.'});
  }
};
