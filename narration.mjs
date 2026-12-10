import { createHash } from 'node:crypto';

export function createNarration(config,{geminiBase,geminiKey,RequestError}) {
  const personalUrl=config.SUKHAN_NARRATOR_URL?.trim();
  const personalToken=config.SUKHAN_NARRATOR_TOKEN?.trim();
  const cache=new Map();
  const pending=new Map();
  let requests=0;

  async function generate(text,personal,language) {
    if (requests>=3) throw new RequestError(429,'Read-aloud is busy. Try again shortly.');
    ++requests;
    try {
      if (!personal && !geminiKey) throw new RequestError(503,'Online read-aloud is unavailable.');
      const response=await fetch(personal?personalUrl:geminiBase+'/interactions',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(22000),
        headers:{'Content-Type':'application/json',...(personal?{Authorization:'Bearer '+personalToken}:{'x-goog-api-key':geminiKey})},
        body:JSON.stringify(personal?{text,language}:{model:'gemini-3.8-flash-lite-tts',store:false,
          input:[{type:'user_input',content:[{type:'text',text,annotations:[{type:'speech_metadata',style:language==='en'?
            'Read verbatim in natural English. Speak gently and clearly.':
            'Read verbatim in natural Pakistani Urdu. Recite gently with a brief pause between lines.'}]}]}],
          response_format:{type:'audio',mime_type:'audio/wav'},generation_config:{speech_config:[{voice:'Orus'}]}})
      }).catch(()=>null);
      if (!response?.ok) {
        await response?.body?.cancel().catch(()=>{});
        if (response?.status===429) throw new RequestError(429,'Read-aloud reached its free usage limit. Try again later.');
        throw new RequestError(502,'Read-aloud couldn’t prepare this recording. Try again shortly.');
      }

      const raw=await response.arrayBuffer();
      if (raw.byteLength>4_500_000) throw new RequestError(502,'The recording was too large. Try a shorter excerpt.');
      let audio;
      if (personal) audio=Buffer.from(raw);
      else {
        const output=JSON.parse(Buffer.from(raw).toString('utf8'));
        const sound=output.steps?.filter(step=>step.type==='model_output').flatMap(step=>step.content || []).find(part=>part.type==='audio');
        if (typeof sound?.data==='string') audio=Buffer.from(sound.data,'base64');
      }
      if (!audio || audio.length<=44 || audio.toString('ascii',0,4)!=='RIFF' || audio.toString('ascii',8,12)!=='WAVE') {
        throw new RequestError(502,'Read-aloud did not return playable audio.');
      }
      return {audio:audio.toString('base64'),personal};
    } finally { --requests; }
  }

  return async (text,{privateLetter=false,allowPersonal=false,language='ur'}={}) => {
    const personal=allowPersonal && Boolean(personalUrl && personalToken);
    if (privateLetter) return generate(text,personal,language);
    const key=createHash('sha256').update(JSON.stringify([personal,language,text])).digest('hex');
    const cached=cache.get(key);
    if (cached?.until>Date.now()) return cached.result;
    if (pending.has(key)) return pending.get(key);
    const request=generate(text,personal,language);
    pending.set(key,request);
    try {
      const result=await request;
      cache.set(key,{result,until:Date.now()+3600_000});
      if (cache.size>12) cache.delete(cache.keys().next().value);
      return result;
    } finally { pending.delete(key); }
  };
}
