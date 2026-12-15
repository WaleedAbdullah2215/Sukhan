import { authors, lexicon, couplets } from './edition-data.mjs';

// These are browsing hints based on the words in each text, not literary verdicts.
const motifs={
  Ishq:'عشق محبت دل چاہت عاشق معشوق یار محبوب وفا زلف نظر پیار حسن ناز نازک',
  Hijr:'ہجر ہجراں فراق جدائی جدا دور فرقت غم رخصت بچھڑ',
  Vasl:'وصل وصال ملا ملاقات ملے آغوش دیدار ملنا بوسہ ملن پاس',
  Tanhaai:'تنہا تنہائی اکیلے اکیلا ویران خلوت خاموش خاموشی صحرا دشت سناٹا',
  Falsafa:'عقل دنیا جہاں عالم خیال فکر حقیقت ہستی عدم وجود راز فلسفہ سوال',
  Waqt:'وقت عمر گھڑی زمانہ زمانے گزرا کل آج روز صبح شام دن رات شب سحر',
  Khudi:'خودی خود اپنے اپنا اپنے میری ارادہ ہمت',
  Yaadein:'یاد یادیں یادوں خواب بھول بھولا بھولے بھولی نامہ قصہ خط',
  Roohaniyat:'خدا اللہ دعا عبادت مولا رب روح سجدہ کعبہ مسجد ایمان شیخ واعظ',
  Intezaar:'انتظار منتظر آس وعدہ راہ امید آرزو صبر قرار آئے آنے',
  Watan:'وطن دیس ملک گھر شہر سفر ہجرت غریب پردیس چمن قفس',
  Shikwa:'ستم شکوہ گلہ شکایت کیوں ظلم ظالم جفا رنج فریاد بےوفا شکوا',
  Zindagi:'جینا زندگی حیات سانس جان دم موت زیست جیتے'
};
const themes=new Map();
for(const [theme,keys] of Object.entries(motifs)) for(const word of keys.split(' ')){
  if(!themes.has(word)) themes.set(word,new Set());
  themes.get(word).add(theme);
}
const plain=word=>word.replace(/[ـً-ٰٟؔ\u200c\u200d]/gu,'').replace(/[ۂۀ]/g,'ہ').replace(/ي/g,'ی').replace(/ك/g,'ک');
const parts={noun:'Noun',adj:'Adjective',adv:'Adverb',verb:'Verb'};
const capital=s=>s[0].toUpperCase()+s.slice(1);
export function addEdition(words,poems,poets) {
  const dictionary=new Map(words.map(w=>[w.urdu,w]));
  for(const [urdu,reading,pos,origin,meaning,...alternatives] of lexicon){
    if(dictionary.has(urdu)) continue;
    const id='lughat-'+Array.from(urdu,c=>c.charCodeAt(0).toString(36)).join('-');
    const title=capital(reading);
    const entry={type:'word',id,urdu,roman:title,title,meaning:capital(meaning),origin,part:parts[pos],
      pronunciation:reading,alternatives,archive:true,tags:Array.from(themes.get(urdu)||[]),
      source:'https://en.wiktionary.org/wiki/'+encodeURIComponent(urdu)+'#Urdu'};
    dictionary.set(urdu,entry);
    words.push(entry);
  }
  const totals=new Map();
  for(const [key,poet,urdu,roman,work] of couplets){
    const terms={},tags=new Set(),glosses=new Set();
    for(const word of urdu.split(/[\s،؟۔!]+/u)){
      const term=plain(word);
      themes.get(term)?.forEach(theme=>tags.add(theme));
      const entry=dictionary.get(term);
      if(!entry)continue;
      terms[word]=entry.id;
      if(glosses.size<4)glosses.add(entry.title+' — '+entry.meaning);
    }
    const url='https://ur.wikisource.org/wiki/'+encodeURIComponent(work);
    const meaning=Array.from(glosses).join(' · ');
    if(!meaning)continue;
    poems.push({id:'divan-'+key,poet,urdu,roman,title:capital(roman.split('\n')[0]),terms,
      type:'ghazal',form:'ghazal',excerpt:true,archive:true,source:url,work:url,meaning,tags:[...tags]});
    if(!totals.has(poet))totals.set(poet,new Map());
    const counts=totals.get(poet);
    for(const tag of tags)counts.set(tag,(counts.get(tag)||0)+1);
  }
  for(const [id,title,urdu,dates,source] of authors){
    if(poets.some(p=>p.id===id) || !totals.has(id))continue;
    const tags=[...totals.get(id)].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([tag])=>tag);
    poets.push({id,title,urdu,dates,source:encodeURI(source),tags,archive:true,type:'poet',roman:title});
  }
}
