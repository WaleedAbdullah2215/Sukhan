"""Build Sukhan's offline selection from Divan and Kaikki. See SOURCES.md."""
import collections, hashlib, json, re, sqlite3, sys, unicodedata
from pathlib import Path
from urllib.parse import unquote
here=Path(__file__).parent
out=here.parent.parent/'public'
folder=Path(sys.argv[1])
db=sqlite3.connect('file:'+str(folder/'divan.db')+'?mode=ro',uri=True)
edited=json.loads((folder/'edited.json').read_text())
def norm(s):
    return re.sub('[ـً-ٰٟؔ\u200c\u200d]','',s).replace('ي','ی').replace('ك','ک').replace('ۀ','ہ').replace('ۂ','ہ')
def key(s):
    return hashlib.sha256(s.encode()).hexdigest()[:12]
def roman(s):
    s=s.lower().replace('xv','khw').replace('ḵẖ','kh').replace('k͟h','kh').replace('c','ch')
    s=s.translate(str.maketrans({'ā':'aa','ū':'oo','ī':'ee','ś':'sh','š':'sh','x':'kh','ġ':'gh','ž':'zh','č':'ch','ğ':'gh','õ':'on','ẽ':'en','̃':'n','ṉ':'n','ñ':'n','ʿ':"'",'’':"'"}))
    return re.sub('[^a-z \x27-]','',unicodedata.normalize('NFKD',s)).strip()
pron={}
entries={}
for raw in (folder/'urdu.jsonl').open():
    row=json.loads(raw)
    w=row['word']
    if not re.fullmatch('[ء-یںھہۂے]+',w) or norm(w)!=w:continue
    rom=next((roman(f['form']) for f in row.get('forms',[]) if 'romanization' in f.get('tags',[])),None)
    if not rom or len(rom)<2:continue
    if ' ' not in rom: pron.setdefault(w,rom)
    if row['pos'] not in ('noun','adj','verb','adv') or w in edited['words'] or w in entries:continue
    glosses=[]
    for s in row['senses']:
        if s.get('form_of') or s.get('alt_of') or set(s.get('tags',[])) & {'derogatory','vulgar','offensive','slur','obscene','nonstandard','archaic','rare','abbreviation','obsolete'}:continue
        for gloss in s.get('glosses',[]):
            if not re.search('inflection|plural of|spelling|form of|feminine of|singular of|given name|^alternative|^variant|^synonym of|abbreviation|[^a-zA-Z ,;().’\x27/-]',gloss,re.I) and 2<len(gloss)<93 and not gloss.endswith(':'):
                glosses.append(gloss)
    if not glosses:continue
    origin=re.search(r'(?:from|via) (?:Classical |Old |New |Middle |Late )?(Persian|Arabic|Sanskrit|Turkish|Portuguese|English|Prakrit|Hindi|Punjabi|French|Chagatai|Pashto|Sauraseni)',row.get('etymology_text',''))
    entries[w]=[w,rom,row['pos'],origin[1] if origin else '',*list(dict.fromkeys(glosses))[:3]]
for line in (here/'readings.txt').read_text().splitlines():
    for item in line.split():
        w,reading=item.split('=')
        pron[w]=reading
        if w in entries:entries[w][1]=reading
freq=collections.Counter()
missing=collections.Counter()
sources={}
verses=[]
seen={re.sub(r'\W','',norm(p)) for p in edited['poems']}
for item in (here/'poets.txt').read_text().splitlines():
    ur,en,*ids=item.split('|')
    pid=ids[0] if ids else en.lower().replace(' ','-')
    row=db.execute("select page,birth_year,death_year,url from poets where name=?",(ur,)).fetchone()
    page,b,d,url=row
    assert int(d)<1956
    sources[pid]=[pid,en,ur,b+'–'+d,unquote(url)]
    for text,link in db.execute("select text_ur,url from works where poet_page=? and kind='poetry' and license like 'PD-%' and section like '%غزل%' order by title",(page,)):
        if not link.startswith('https://ur.wikisource.org/wiki/'):continue
        for passage in text.strip().split('\n\n'):
            lines=[' '.join(line.split()) for line in passage.strip().splitlines()]
            if len(lines)!=2 or not all(13<=len(line)<=68 for line in lines):continue
            original='\n'.join(lines)
            if re.search(r'[^؀-ۿ \n!؟،۔]',original):continue
            simple=re.sub(r'\W','',norm(original))
            if simple in seen:continue
            seen.add(simple)
            tokens=norm(original).translate(str.maketrans('،؟۔!','    ')).split()
            freq.update(tokens)
            unknown=set(tokens)-pron.keys()
            if unknown:
                missing.update(unknown)
                continue
            verses.append([pid,original,unquote(link),tokens])
for line in (here/'senses.txt').read_text().splitlines():
    w,r,g=line.split('|')
    entries[w]=[w,r,'noun','',g]
for w in 'نہ نہیں جو ہم بھی پر کچھ اور کوئی بے گیا کیوں جب ایک سب تری سو اگر جی دیا کب بہت مگر کون بہ وہی بس ابھی کل جوں مت سن تا بنا سنا جن ہنس جل کیسے غالب بعد اتنا اپنا ان ار جا ہی آئیں سرے ماہانہ'.split():
    entries.pop(w,None)
# Choose literary senses and exclude entries with ambiguous dictionary labels.
bad=r'sexual|sex organ|erotic|penis|vagina|prostitut|intercourse|fuck|slur|bastard|idiot|stupid|asshole|piss|anus|testicle|shit|damn|porn|vulgar|genital|insult|fart|bitch|urine|faeces|feces|sperm|toilet|urina|drug|semen|condom|anatomy|species|medical|surgery|disease|tumour|cancer|chemistry|computer|software|internet|website|grammar|vowel|alphabet|consonant|pronoun|Indian state|currency|letter of|taxon|prefix|suffix|particle|masculine|feminine|first-person|third-person|name for|proper noun|named after|abbreviat|spellin|literal translation|diminutive|dialectal|synonym|transliteration|variant of|an archaic|infinitive|transitive|^see |plural|honorific|affix|slang'
entries={k:v for k,v in entries.items() if len(k)>1 and not re.search(bad,' '.join(v[4:]),re.I) and (freq[k]>0 or (v[3] and len(v[4])<45)) and re.fullmatch("[a-zA-Z']{2,18}",v[1])}
chosen=sorted(entries,key=lambda w:(-freq[w],-len(entries[w]),key(w)))[:2150]
print('chosen',len(chosen),'literary',sum(freq[w]>0 for w in chosen))
def sound(word):
    plain=norm(word)
    r=pron[plain]
    if word.endswith(('ِ','ۂ','ٔ')):r+='-e'
    return r
works=[]
inventory=set(chosen)
for pid,original,link,tokens in verses:
    if not inventory.intersection(tokens):continue
    if re.search('[ڑھ][ؔ]?[ی]?ؔ.*ؔ',original):continue
    latin=re.sub('[^،؟۔!\\s]+',lambda m:sound(m[0]),original).translate(str.maketrans('،؟۔',',?.'))
    works.append([key(original),pid,original,latin,link.split('/wiki/')[-1]])
works.sort()
print(len(works),len(set(x[1] for x in works)))
data={'authors':[v for k,v in sources.items() if any(p[1]==k for p in works)], 'lexicon':[entries[w] for w in chosen], 'couplets':works}
with (out/'edition-data.mjs').open('w') as f:
    f.write('// Divan and Wiktionary contributors · CC BY-SA 4.0 · see SOURCES.md\n')
    for name,rows in data.items():
        f.write('export const '+name+'=[\n')
        for row in rows:f.write(json.dumps(row,ensure_ascii=False,separators=(',',':'))+',\n')
        f.write('];\n')
