import { addEdition } from './edition.mjs';
import { additionalPoems, selectedWords } from './selections.mjs';

const dictionary = name => 'https://www.rekhtadictionary.com/meaning-of-' + name;
const word = (id, urdu, title, origin, meaning, romanMeaning, detail, deep, synonyms, antonyms, example, tags, aliases = [], alternatives = [], related = [], pronunciation = title) => ({
  id, type: 'word', urdu, title, roman: title, origin, meaning, romanMeaning, detail, deep, synonyms, antonyms, example, tags, aliases, alternatives, related, pronunciation,
  source: dictionary(id)
});
export const words = [
  word('hijr','ہجر','Hijr','Arabic','Separation or parting, especially from someone beloved.','Kisi apne ya mehboob se judai.','Hijr names the state of being apart. In a ghazal, it often includes the longing and unease that accompany absence.','The night of separation can seem to suspend time. In a mystical reading, absence can also express a feeling of distance from the divine.',['Judai','Firaaq'],['Vasl'],['ہجر کی رات طویل تھی۔','The night of separation felt long.'],['Hijr','Tanhaai'],['hijar','hijir','separation'],['Estrangement or distance, depending on context.'],['vasl','ishq'],'hijr (one syllable, with a short i)'),
  word('gavaaraa','گوارا','Gawara','Persian','Acceptable, bearable, or pleasant.','Jo qabool ya bardasht kiya ja sake.','Gawara karna means to accept or put up with something. Gawara hona can point to what one finds agreeable.','The word can suggest a tension between an outward act of acceptance and the pain it conceals. In descriptions of water it can mean pleasant to drink.',['Qabil-e-qabool','Bardasht ke laiq'],['Nagawara'],['یہ بات مجھے گوارا نہیں۔','I cannot accept this.'],['Ishq'],['gavaara','gawra','gawaara','gvara'],['Palatable, especially of a drink.'],['ishq'],'ga-WAA-raa'),
  word('khasaara','خسارہ','Khasara','Arabic','A loss, deficit, or disadvantage.','Nuqsaan ya ghaata.','In everyday Urdu, khasara often describes a financial loss. Poets can use it to take an account of emotional cost.','The vocabulary of profit and loss can make a private disappointment sound like an unsettled ledger.',['Nuqsaan','Ghaata'],['Munafa','Faida'],['اس سودے میں خسارہ ہوا۔','This transaction resulted in a loss.'],['Zindagi','Falsafa'],['khasarah','khusara','khasara'],['A shortfall in an account.'],['hijr'],'kha-SAA-raa'),
  word('vasl','وصل','Vasl','Arabic','Meeting, reunion, or union.','Mehboob se mulaqat ya milan.','Often paired with hijr, vasl names the moment of meeting the beloved.','The brevity of union can throw the length of separation into sharper relief. In some mystical contexts it evokes closeness to the divine.',['Milan','Mulaqat'],['Hijr','Firaaq'],['وصل کی گھڑی آ گئی۔','The moment of reunion arrived.'],['Vasl','Ishq'],['wasl','vasal','visal'],['Joining or connection.'],['hijr','ishq'],'vasl (one syllable)'),
  word('ishq','عشق','Ishq','Arabic','Intense, consuming love.','Gehri aur shiddat wali mohabbat.','Ishq is often a force that asks the lover to give up ease, status, or certainty.','In Sufi writing, ishq can refer to the longing for God. The ghazal often leaves the identity of the beloved open.',['Mohabbat','Ulfat'],['Nafrat'],['عشق نے اس کی زندگی بدل دی۔','Love changed their life.'],['Ishq','Roohaniyat'],['eshq','ishk','love'],['Devotion to a person, pursuit, or the divine.'],['hijr','vasl']),
  word('tanhaai','تنہائی','Tanhaai','Persian-derived','Solitude or loneliness.','Akelaapan ya khalwat.','Tanhaai can be the quiet of being alone or the pain of feeling alone, according to context.','A solitary speaker may hear memory more acutely when the world falls quiet.',['Akelaapan','Khalwat'],['Rafaqat'],['تنہائی میں اسے پرانی باتیں یاد آئیں۔','In solitude, old memories returned.'],['Tanhaai','Yaadein'],['tanhai','tanhaee','loneliness'],[],['hijr']),
  word('khudi','خودی','Khudi','Persian-derived','Selfhood or the sense of self.','Apni zaat ka shaoor.','For Iqbal, khudi refers to the development of a purposeful, morally responsible self.','In other contexts, khudi can carry the less favorable sense of self-regard. Context matters when comparing Iqbal with mystical writing on effacement.',['Shaoor-e-zaat'],[],['اپنی خودی کو پہچانو۔','Know your own selfhood.'],['Khudi','Falsafa','Roohaniyat'],['khudee','selfhood'],['Self-regard or ego in some contexts.'],['ishq']),
  word('khvaahish','خواہش','Khwahish','Persian','A wish, desire, or longing.','Kisi cheez ki tamanna.','A wish can be a small preference or a longing around which a whole life is arranged.','In Ghalib’s famous opening couplet, fulfilled desires are still too few, a paradox that makes desire feel inexhaustible.',['Tamanna','Aarzoo'],[],['مجھے سفر کی خواہش ہے۔','I wish to travel.'],['Ishq','Zindagi'],['khwahish','khwaish','khwahishe','desire'],[],['ishq','hijr']),
  word('gul','گل','Gul','Persian','A flower, often a rose in poetry.','Phool, aksar gulaab.','In the classical garden, the rose often stands for the beloved and is paired with the nightingale.','Mir makes the rose the only inhabitant of the garden that seems unaware of the lover’s distress.',['Phool','Gulab'],[],['باغ میں گل کھلا۔','A flower bloomed in the garden.'],['Ishq'],['rose','flower'],[],['ishq']),
  word('naadaan','نادان','Nadaan','Persian','Naive, inexperienced, or unknowing.','Jo abhi samajh ya tajurba na rakhta ho.','Calling the heart nadaan can be a way to address it fondly while questioning its judgment.','When the speaker talks to the heart as a separate person, the poem makes room for two voices within one self.',['Bhole','Na-tajurbekaar'],['Daana'],['وہ ابھی نادان ہے۔','They are still inexperienced.'],['Falsafa'],['nadan','naadan'],[],['ishq']),
  word('aaiina','آئینہ','Aaina','Persian','A mirror or reflection.','Aaina jis mein aks nazar aaye.','The mirror can reveal a face, a truth, or the condition of the heart.','In Persianate poetry the polished mirror can symbolize a receptive heart. The image also invites questions about what is visible and what stays concealed.',['Darpan'],[],['اس نے آئینے میں اپنا عکس دیکھا۔','They saw their reflection in the mirror.'],['Khudi','Falsafa'],['aina','aaena','mirror'],[],['khudi']),
  {...word('sar-e-aaina','سرِ آئینہ','Sar-e-aaina','Persian construction','At the mirror or upon its face, depending on the line.','Aaine ke saamne ya us ki satah par, siyaaq ke mutabiq.','The sense depends on the verb and surrounding verse. The phrase can call attention to the visible image or the act of facing a mirror.','The face of the mirror can stand for what is on display. Read the line around it before choosing a figurative meaning.',[],[],['شاعر نے سرِ آئینہ ایک سوال اٹھایا۔','At the mirror, the poet raised a question.'],['Khudi','Falsafa'],['sar e aina','sare aaina'],[],['aaiina']), source:dictionary('aaina')},
  {...word('pas-e-aaina','پسِ آئینہ','Pas-e-aaina','Persian construction','Behind the mirror, or beyond the reflection.','Aaine ke peechhe, ya aks ke paar.','Pas means behind in this construction. The expression can describe something hidden beyond what the eye can see.','The mirror can stand for appearances, so looking beyond it can suggest a search for the person or truth those appearances conceal.',[],[],['اس نے پسِ آئینہ کی دنیا کا تصور کیا۔','They imagined a world behind the mirror.'],['Falsafa','Khudi'],['pas e aina','pase aaina'],[],['aaiina']), source:dictionary('aaina')}
];
const archive = 'https://www.rekhta.org/';
const poet = (id, title, urdu, dates, bio, style, tags, books, slug = id, aliases = []) => ({
  id, type: 'poet', title, urdu, roman: title, dates, meaning: bio, detail: style, tags, books, aliases, source: archive+'poets/'+slug
});
export const poets = [
  poet('mirza-ghalib','Mirza Ghalib','مرزا غالب','1797–1869','Born in Agra, Mirza Asadullah Khan Ghalib spent much of his life in Delhi. He wrote in both Urdu and Persian, and his Urdu letters also became a landmark of literary prose.','His ghazals use paradox, self-questioning and irony to return to familiar images from unexpected angles.',['Ishq','Falsafa','Zindagi'],['Diwan-e-Ghalib','Urdu-e-Mualla'],'mirza-ghalib',['ghalib','غالب','asadullah khan']),
  poet('meer-taqi-meer','Mir Taqi Mir','میر تقی میر','1723–1810','Born in Agra, Mir lived and wrote in Delhi before moving to Lucknow. He helped establish the Urdu ghazal as a major literary form.','Mir often gives sorrow a direct speaking voice, pairing intimate diction with garden imagery and precise observation.',['Hijr','Ishq','Tanhaai'],['Kulliyat-e-Mir','Zikr-e-Mir'],'meer-taqi-meer',['mir','meer','mir taqi','meer taqi mir']),
  poet('allama-iqbal','Allama Iqbal','علامہ اقبال','1877–1938','Born in Sialkot, Muhammad Iqbal wrote poetry in Urdu and Persian and studied philosophy in Europe.','His verse explores selfhood, ethical action and spiritual renewal.',['Khudi','Roohaniyat','Falsafa'],['Bang-e-Dara','Bal-e-Jibril','Asrar-e-Khudi'],'allama-iqbal',['iqbal','اقبال']),
  poet('faiz-ahmad-faiz','Faiz Ahmed Faiz','فیض احمد فیض','1911–1984','Born in Sialkot, Faiz was a poet, editor and an influential figure in the Progressive Writers’ movement.','He brings the idiom of love poetry into contact with exile, political violence and collective hope.',['Ishq','Hijr','Zindagi'],['Naqsh-e-Faryadi','Dast-e-Saba'],'faiz-ahmad-faiz',['faiz','faiz ahmad faiz']),
  poet('jaun-elia','Jaun Elia','جون ایلیا','1931–2002','Born in Amroha, Jaun Elia moved to Pakistan and became known for poetry, translation and scholarship.','His ghazals use colloquial directness, irony and philosophical skepticism to convey estrangement.',['Falsafa','Tanhaai','Hijr'],['Shayad','Yaani']),
  poet('ahmad-faraz','Ahmad Faraz','احمد فراز','1931–2008','Born in Kohat, Ahmad Faraz wrote lyrically accessible ghazals and verse of political dissent.','His poetry often moves from the intimacy of address to questions of dignity and resistance.',['Ishq','Hijr'],['Tanha Tanha','Dard-e-Aashob'],'ahmad-faraz',['ahmed faraz','faraz']),
  poet('parveen-shakir','Parveen Shakir','پروین شاکر','1952–1994','Born in Karachi, Parveen Shakir rose to prominence with her first collection, Khushbu.','Her ghazals and nazms gave women’s experience a distinct speaking voice through everyday scenes, scent and memory.',['Ishq','Yaadein','Tanhaai'],['Khushbu','Sad Barg','Khud Kalami']),
  poet('nasir-kazmi','Nasir Kazmi','ناصر کاظمی','1925–1972','Born in Ambala, Nasir Kazmi moved to Lahore after Partition. He was a major voice in the modern Urdu ghazal.','Images of empty streets, birds and changing light often carry the weight of migration and remembrance.',['Yaadein','Tanhaai','Waqt'],['Barg-e-Nai','Diwan']),
  poet('momin-khan-momin','Momin Khan Momin','مومن خاں مومن','1800–1852','Momin was a Delhi poet, physician and contemporary of Ghalib.','His ghazals make precise use of implication, ambiguity and the language of intimacy.',['Ishq','Hijr','Tanhaai'],['Diwan-e-Momin'],'momin-khan-momin',['momin khan','momin']),
  poet('rahat-indori','Rahat Indori','راحت اندوری','1950–2020','Born in Indore, Rahat Indori taught Urdu and wrote both poetry and film lyrics.','His verse often uses direct address, sharp reversals and forceful speech rhythms suited to the mushaira.',['Ishq','Zindagi'],['Mere Baad','Dhoop Bahut Hai'])
];
export const poems = [
  {
    id:'khwahishen', type:'shair', title:'Hazaaron khwahishen aisi',
    urdu:'ہزاروں خواہشیں ایسی کہ ہر خواہش پہ دم نکلے\nبہت نکلے مرے ارمان لیکن پھر بھی کم نکلے',
    roman:'Hazaaron khwahishen aisi ke har khwahish pe dam nikle\nBahut nikle mere armaan lekin phir bhi kam nikle',
    poet:'mirza-ghalib', collection:'Diwan-e-Ghalib', tags:['Ishq','Falsafa','Zindagi'],
    meaning:'Thousands of wishes, each enough to take my breath away. Many of my desires came true, yet they still felt too few.',
    romanMeaning:'Hazaaron khwahishen hain aur har ek itni shiddat wali hai ke jaan nikal jaye. Kai armaan poore hue, magar phir bhi kam lage.',
    detail:'The opening line gives every desire the intensity of a life-and-death matter. The second admits that many wishes have been fulfilled, then measures their number against a longing that keeps growing.',
    deep:'The repeated nikle shifts from escaping breath to desires realized. Bahut and kam can both be true because the yardstick changes between the fulfilment of particular desires and the appetite that survives them.',
    terms:{'خواہش':'khvaahish','خواہشیں':'khvaahish'}, aliases:['hazaron khwahishein','hazaro khwahishen','har khwahish par dam nikle','bahut nikle mere arman'],
    source:archive+'couplets/hazaaron-khvaahishen-aisii-ki-har-khvaahish-par-dam-nikle-mirza-ghalib-couplets',
    work:archive+'ghazals/hazaaron-khvaahishen-aisii-ki-har-khvaahish-pe-dam-nikle-mirza-ghalib-ghazals'
  },
  {
    id:'dil-e-nadan', type:'shair', title:'Dil-e-nadaan',
    urdu:'دلِ ناداں تجھے ہوا کیا ہے\nآخر اس درد کی دوا کیا ہے',
    roman:'Dil-e-nadaan tujhe hua kya hai\nAakhir is dard ki dawa kya hai',
    poet:'mirza-ghalib', collection:'Diwan-e-Ghalib', tags:['Ishq','Falsafa'],
    meaning:'Naive heart, what has happened to you? What remedy could there be for this pain?',
    romanMeaning:'Ae bhole dil, tujhe kya hua hai? Is takleef ka aakhir ilaaj kya hai?',
    detail:'The speaker questions their own heart as if it were another person. The next line asks what might cure the pain, even though the cause has not been named.',
    deep:'The speaker is both the patient and the person trying to diagnose the pain. That division gives the couplet its intimacy and makes the unanswered question feel like a form of self-knowledge.',
    terms:{'ناداں':'naadaan'}, aliases:['dil e nadan tujhe hua kia hai','dile nadan','akhir is dard ki dawa kya hai'],
    source:'https://www.columbiaurdupoetrygroup.com/poems/ghalib-dil-e-n-d-tujhe-hu-ky-hai/',
    work:archive+'ghazals/ghazals-in-films/dil-e-naadaan-tujhe-huaa-kyaa-hai-mirza-ghalib-ghazals'
  },
  {
    id:'patta-patta', type:'shair', title:'Patta patta boota boota',
    urdu:'پتا پتا بوٹا بوٹا حال ہمارا جانے ہے\nجانے نہ جانے گل ہی نہ جانے باغ تو سارا جانے ہے',
    roman:'Patta patta boota boota haal hamara jaane hai\nJaane na jaane gul hi na jaane, baagh to saara jaane hai',
    poet:'meer-taqi-meer', collection:'Kulliyat-e-Mir', tags:['Ishq','Hijr','Tanhaai'],
    meaning:'Every leaf and every shrub knows how I feel. The rose alone may not know, though the whole garden does.',
    romanMeaning:'Baagh ka har patta aur har pauda mera haal jaanta hai. Bas gul, yani mehboob, anjaan hai.',
    detail:'The first line gives the whole garden the ability to notice. The second isolates the rose, the one presence whose attention matters most to the speaker.',
    deep:'Mir leaves open whether the beloved is unaware or chooses indifference. The contrast between a knowing garden and its unknowing rose makes the lover’s isolation public.',
    terms:{'گل':'gul'}, aliases:['patta patta buta buta','pata pata','gul hi na jane'],
    source:'https://ebooks.pk/poetry/mir-taqi-mir/patta-patta-buta-buta-haal-hamara-jaane-hai',
    work:'https://maanasa.org/poems/patta-patta-boota'
  },
  {
    id:'ishq-ne-ghalib',type:'shair',title:'Ishq ne Ghalib nikamma kar diya',
    urdu:'عشق نے غالبؔ نکما کر دیا\nورنہ ہم بھی آدمی تھے کام کے',
    roman:'Ishq ne Ghalib nikamma kar diya\nWarna hum bhi aadmi the kaam ke',
    poet:'mirza-ghalib',tags:['Ishq','Zindagi'],terms:{'عشق':'ishq'},
    meaning:'Love has made me good for nothing, Ghalib. I used to be someone people could count on.',
    romanMeaning:'Ishq ne mujhe nikamma bana diya, Ghalib. Warna main bhi kisi kaam ka tha.',
    detail:'Addressing himself by his pen name, Ghalib jokes that love has made him useless. The second line leaves him just enough pride to defend the person he used to be.',
    source:archive+'couplets/ishq-ne-gaalib-nikammaa-kar-diyaa-mirza-ghalib-couplets'
  },
  {
    id:'sitaron-se-aage',type:'shair',title:'Sitaron se aage jahan aur bhi hain',
    urdu:'ستاروں سے آگے جہاں اور بھی ہیں\nابھی عشق کے امتحاں اور بھی ہیں',
    roman:'Sitaron se aage jahan aur bhi hain\nAbhi ishq ke imtihan aur bhi hain',
    poet:'allama-iqbal',collection:'Bal-e-Jibril',tags:['Ishq','Zindagi','Khudi'],terms:{'عشق':'ishq'},
    meaning:'Beyond the stars lie other worlds. Love still has more trials ahead.',
    romanMeaning:'Sitaron ke aage aur bhi duniyaen hain. Ishq ke aur imtihan abhi baqi hain.',
    detail:'Iqbal uses the distance beyond the stars to describe how much remains to be discovered. In the second line, devotion asks the seeker to keep going beyond what they already know.',
    source:archive+'couplets/sitaaron-se-aage-jahaan-aur-bhii-hain-allama-iqbal-couplets'
  }
];
export const references = [{
  id:'gawara-ghazal',type:'ghazal', title:'Teri har baat mohabbat mein gawara kar ke', urdu:'تیری ہر بات محبت میں گوارا کر کے',
  roman:'Teri har baat mohabbat mein gawara kar ke', poet:'rahat-indori', tags:['Ishq','Hijr'],
  meaning:'The opening considers the cost of making everything the beloved says bearable in the name of love.',
  romanMeaning:'Shair mohabbat mein har baat bardasht karne ki qeemat par sochta hai.',
  detail:'Gawara karna means to put up with or accept something. This makes acceptance an active choice in the opening line.',
  deep:'Read the full ghazal at the source to follow how the refrain returns to the choices the speaker makes.',
  terms:{'گوارا':'gavaaraa'}, aliases:['teri har bat mohabbat me gavara kr k','teri har baat mohabbat mein'],
  source:archive+'ghazals/terii-har-baat-mohabbat-men-gavaaraa-kar-ke-rahat-indori-ghazals',
  work:archive+'ghazals/terii-har-baat-mohabbat-men-gavaaraa-kar-ke-rahat-indori-ghazals'
}];
export const topics = [
  ['Ishq','عشق','Love'],['Hijr','ہجر','Separation'],['Vasl','وصل','Union'],['Tanhaai','تنہائی','Loneliness'],['Falsafa','فلسفہ','Philosophy'],
  ['Zindagi','زندگی','Life'],['Waqt','وقت','Time'],['Khudi','خودی','Selfhood'],['Yaadein','یادیں','Memories'],['Roohaniyat','روحانیت','Spirituality'],
  ['Intezaar','انتظار','Waiting'],['Watan','وطن','Homeland'],['Shikwa','شکوہ','Complaint']
];
words.push(...selectedWords);
poems.push(...additionalPoems.filter(entry=>entry.type==='shair'));
references.push(...additionalPoems.filter(entry=>entry.type!=='shair'));
addEdition(words,poems,poets);
for (const entry of [...poems,...references]) entry.form ||= 'ghazal';
export const catalog = [...words,...poems,...references,...poets];
poets[0].portrait={path:'/assets/ghalib.webp',credit:'Archival portrait of Ghalib, 1868',source:'https://commons.wikimedia.org/wiki/File:A_print_of_what_apparently_the_only_photo_taken_of_Galib.jpg'};
export const byId = Object.fromEntries(catalog.map(entry => [entry.id,entry]));

export function letterSelection(entry) {
  const vocabulary = [...new Set(Object.values(entry.terms || {}))].map(id=>byId[id])
    .filter(Boolean).map(word=>word.title+' — '+word.meaning).join('\n');
  return {urdu:entry.urdu,roman:entry.roman,poet:byId[entry.poet]?.title || '',meaning:entry.archive?'Vocabulary · '+entry.meaning:entry.meaning,
    romanMeaning:entry.romanMeaning,detail:entry.detail,vocabulary,theme:entry.tags?.[0] || '',source:entry.source || '',work:entry.work || ''};
}
