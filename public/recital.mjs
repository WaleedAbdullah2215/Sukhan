// Model input only. The reader's verse and search index keep their original spelling.
const vowels=new Map(Object.entries({
  ہجر:'ہِجْر',وصل:'وَصْل',عشق:'عِشْق',انتظار:'اِنْتِظار',خودی:'خُودی',
  خواہش:'خَواہِش',خواب:'خَواب',گوارا:'گَوارا',خسارہ:'خَسارہ',تنہائی:'تَنْہائی',
  غزل:'غَزَل',نظم:'نَظْم',
  سخن:'سُخَن',شاعر:'شاعِر',محبت:'مُحَبَّت',شاعری:'شاعِری',مصرع:'مِصْرَع',
  درد:'دَرْد',وفا:'وَفا',زلف:'زُلْف',خشت:'خِشْت',وصال:'وِصال',تقدیر:'تَقْدیر',
  ارمان:'اَرمان',حسرت:'حَسْرَت',زندگی:'زِنْدَگی',کہانی:'کَہانی'
}));
export function spokenUrdu(text) {
  const clean=text.normalize('NFC').replace(/[ـؔ\u200c\u200d\u200e\u200f]/gu,'')
    .replace(/ك/g,'ک').replace(/ي/g,'ی').replace(/[“”«»]/gu,'');
  if (clean.trim()==='شعر') return 'شِعْر';
  if (clean.trim()==='گل') return 'گُل';
  return clean.replace(/دِلِ ناداں|دلِ ناداں/gu,'دِلِ ناداں')
    .replace(/ایک شعر(?=\s|$|[۔،؟])/gu,'ایک شِعْر')
    .replace(/[\p{L}\p{M}]+/gu,word=>vowels.get(word)??word);
}

// OmniVoice uses 25 acoustic frames/s. Match the duration weights for the
// scripts used by Sukhan. Combining vowel marks never add spoken time.
function speechWeight(text) {
  let sum=0;
  for(const ch of text) {
    if(/[\p{M}\p{Cf}ـ]/u.test(ch)) continue;
    if(/\s/u.test(ch)) sum+=.2;
    else if(/[\p{P}\p{S}]/u.test(ch)) sum+=.5;
    else if(/\p{N}/u.test(ch)) sum+=3.5;
    else sum+=/\p{Script=Arabic}/u.test(ch)?1.5:1;
  }
  return sum;
}
export function framesFor(text,reference,frames,pace=1) {
  const duration=speechWeight(text)*frames/Math.max(1,speechWeight(reference));
  const adjusted=duration<50?50*Math.cbrt(duration/50):duration;
  return Math.max(18,Math.round(adjusted/pace));
}
export function planRecital(text,voice,pace=1) {
  const reference=voice.text.trim().replace(/([۔؟])\.$/u,'$1');
  const duration=line=>framesFor(line,reference,voice.tokens[0].length,pace);
  const parts=[];
  const push=line=>{if(line) parts.push({text:line,frames:duration(line)});};
  let line='';
  for(const sentence of text.split(/(?<=[۔؟.!?])\s+/u)){
    // Keep a short couplet together, but break before a complete line would
    // overrun the decoder budget. Prefer Urdu commas over mid-phrase cuts.
    if(line && duration(line+' '+sentence)>342){ push(line); line=''; }
    for(const phrase of sentence.split(/(?<=[،,؛;])\s+/u)){
      if(line && duration(line+' '+phrase)>342){ push(line); line=''; }
      for(const word of phrase.split(/\s+/u).filter(Boolean)){
        if(duration(word)>342) throw new Error('One word is too long to read. Add spaces and try again.');
        if(line && duration(line+' '+word)>342){push(line);line='';}
        line+=(line?' ':'')+word;
      }
    }
  }
  push(line);
  return parts;
}

export const rate=24000;
// Raise quiet recordings toward a consistent level, leaving headroom for peaks.
// Never cross the chosen peak limit or amplify a quiet room more than fourfold.
export function speechGain(clip) {
  let peak=0,energy=0;
  for(const value of clip) {peak=Math.max(peak,Math.abs(value));energy+=value*value;}
  if(!Number.isFinite(energy)||peak<.0003) throw new Error('The reading was silent or incomplete. Try another take.');
  return Math.min(4,.91/peak,.105/Math.sqrt(energy/clip.length));
}
export function renderSpeech(clips) {
  const padding=rate*.08,pause=rate*.25;
  const result=new Float32Array(clips.reduce((n,clip)=>n+clip.length,2*padding+pause*(clips.length-1)));
  let start=padding;
  for(const clip of clips) {
    // A 12 ms fade prevents clicks at joins.
    const gain=speechGain(clip);
    for(let i=0;i<clip.length;i++) {
      const envelope=Math.min(1,i/288,(clip.length-1-i)/288);
      result[start+i]=clip[i]*gain*envelope;
    }
    start+=clip.length+pause;
  }
  return pcmWav(result);
}

export function pcmWav(samples) {
  const bytes=new ArrayBuffer(44+samples.length*2);
  const view=new DataView(bytes);
  for (const [offset,mark] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']]) {
    for(let i=0;i<4;i++) view.setUint8(offset+i,mark.charCodeAt(i));
  }
  view.setUint32(4,bytes.byteLength-8,true);
  view.setUint32(16,16,true);
  view.setUint16(20,1,true);
  view.setUint16(22,1,true);
  view.setUint32(24,rate,true);
  view.setUint32(28,rate*2,true);
  view.setUint16(32,2,true);
  view.setUint16(34,16,true);
  view.setUint32(40,samples.length*2,true);
  samples.forEach((value,i)=>view.setInt16(44+i*2,Math.round(Math.min(1,Math.max(-1,value))*32767),true));
  return bytes;
}
