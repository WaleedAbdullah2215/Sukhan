import { roomReadings } from './readings.mjs';
import { deviceSessions, sessionAge } from './device-sessions.mjs';
import { postgresStore } from './postgres-store.mjs';
import { mergeAnthology, similarSources, literaryKinds, letterCategories } from './anthology.mjs';
import { normalize } from './public/search.mjs';
import { byId, letterSelection } from './public/catalog.mjs';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const empty = () => ({ queue: [], letters: {}, rules: { mode: 'ordered', repeat: false, theme: '' } });
const modes = ['ordered', 'random', 'priority', 'theme', 'learning'];
const fields = { urdu: 1400, roman: 1400, poet: 120, meaning: 1800, romanMeaning: 1800, detail: 2600, lines: 2400, work: 600, vocabulary: 1500, theme: 60, source: 600, note: 1800, date: 10 };
const digest = value => createHash('sha256').update(value).digest();
const clean = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const profiles = ['editor', 'reader'];

function readVoiceProfile(file) {
  try {
    if (statSync(file).size>64_000) throw new Error('Voice profile is too large.');
    const {version,text,tokens}=JSON.parse(readFileSync(file,'utf8'));
    const frames=tokens?.[0]?.length;
    if (version!==1 || typeof text!=='string' || !text.trim() || text.length>700 || !Array.isArray(tokens) ||
      tokens.length!==8 || !frames || frames>500 || !tokens.every(track=>Array.isArray(track) &&
        track.length===frames && track.every(token=>Number.isInteger(token) && token>=0 && token<1024))) {
      throw new Error('Voice profile is invalid.');
    }
    return {version,text,tokens};
  } catch (error) {
    if (error.code!=='ENOENT') console.error('Could not load the optional on-device narrator profile.');
    return null;
  }
}

function dated(entry, day) {
  return entry.date === day;
}

export const bookLength=100;
const bookPages=state=>Object.values(state.letters).filter(letter=>letter.page);
function bookCandidates(state,pages) {
  const IDs=new Set(pages.map(letter=>letter.entry.anthologyId));
  const verses=new Set(pages.map(letter=>normalize(letter.entry.urdu)));
  return state.queue.filter(entry=>entry.forBook&&entry.anthologyId&&!IDs.has(entry.anthologyId)&&!verses.has(normalize(entry.urdu)));
}

export function nextSelection(state, day, seed = '') {
  if (state.letters[day]) return null;
  const pages=bookPages(state);
  const forBook=pages.length<bookLength&&(pages.length>0||state.queue.some(entry=>entry.forBook));
  const pool=forBook?bookCandidates(state,pages):state.queue.filter(entry=>!entry.forBook);
  const scheduled = pool.find(entry => dated(entry, day));
  if (scheduled) return scheduled;
  const delivered = new Set(Object.values(state.letters).map(letter => letter.entry.id));
  const available = pool.filter(entry => !entry.date && (state.rules.repeat || !delivered.has(entry.id)));
  if (state.rules.mode === 'theme') return available.find(entry => entry.theme.toLowerCase() === state.rules.theme.toLowerCase()) || null;
  if (state.rules.mode === 'learning') {
    const heard=forBook?pages.length:Object.keys(state.letters).length;
    const levels=heard<5?['Beginner','Unrated']:heard<12?['Intermediate','Beginner','Unrated']:['Advanced','Intermediate','Beginner','Unrated'];
    return levels.map(level=>available.find(entry=>(entry.difficulty||'Unrated')===level)).find(Boolean) || null;
  }
  if (state.rules.mode === 'priority') return available.find(entry => entry.priority) || available[0] || null;
  if (state.rules.mode === 'random' && available.length) return available[digest(seed + day).readUInt32BE() % available.length];
  if (state.rules.repeat) return available.find(entry => !delivered.has(entry.id)) || available[Object.keys(state.letters).length % available.length] || null;
  return available[0] || null;
}

export function createPrivateSpace(config, { json, body, rate, requireText, narrate, serveRoomFilm, RequestError }) {
  const credentials = Object.fromEntries(profiles.map(role => {
    const prefix = 'SUKHAN_' + role.toUpperCase();
    const key = config[prefix + '_KEY'];
    return [role, { key: key?.length >= 24 ? digest(key) : null, name: clean(config[prefix + '_NAME'], 60) || (role === 'editor' ? 'Editor' : 'Reader') }];
  }));
  const enabled = profiles.every(role => credentials[role].key) && !timingSafeEqual(credentials.editor.key, credentials.reader.key);
  if (!enabled) return null;
  const voiceProfile=readVoiceProfile(config.SUKHAN_DEVICE_VOICE_FILE || '/etc/secrets/sukhan-voice.json');
  const database=config.DATABASE_URL?postgresStore(config.DATABASE_URL):null;
  let revision;
  let operations=Promise.resolve();
  function serialize(task) {
    const result=operations.then(task);
    operations=result.catch(()=>{});
    return result;
  }
  const file = resolve(config.SUKHAN_PRIVATE_FILE || '.sukhan-private/space.json');
  const readings=roomReadings({database,directory:file+'.readings',RequestError});
  const calendar = new Intl.DateTimeFormat('en-CA', { timeZone: config.SUKHAN_TIME_ZONE || 'Asia/Dubai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
  function clock() {
    const parts = Object.fromEntries(calendar.formatToParts(new Date()).map(({ type, value }) => [type, value]));
    return {day:[parts.year, parts.month, parts.day].join('-'), time:parts.hour+':'+parts.minute};
  }
  const today=()=>clock().day;

  let state;
  try { state = JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = empty();
  }
  const sessions=deviceSessions({database,file:file+'.sessions'});
  const cookieName = 'sukhan_private';
  async function save(next) {
    if (database) {
      const row=await database.write(next,revision);
      if (!row) {
        ({state,revision}=await database.read());
        throw new RequestError(409,'This room changed in another session. Refresh and retry.');
      }
      ({state,revision}=row);
      return;
    }
    saveFile(next);
  }
  function saveFile(next) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const tmp = file + '.' + randomUUID() + '.tmp';
    writeFileSync(tmp, JSON.stringify(next), { mode: 0o600, flag: 'wx' });
    renameSync(tmp, file);
    state = next;
  }
  async function connect() {
    if (database && revision===undefined) ({state,revision}=await database.initialize(state));
  }
  if (config.SUKHAN_ANTHOLOGY_FILE) {
    const anthology=mergeAnthology(state.anthology || {},JSON.parse(readFileSync(resolve(config.SUKHAN_ANTHOLOGY_FILE),'utf8')));
    if (Object.keys(anthology).length!==Object.keys(state.anthology || {}).length) {
      if (database) state={...state,anthology};
      else saveFile({...state,anthology});
    }
  }
  function setCookie(res, token, age) {
    res.setHeader('Set-Cookie', cookieName + '=' + token + '; Path=/api/private; HttpOnly; SameSite=Strict; Max-Age=' + age +
      (config.SUKHAN_COOKIE_INSECURE === '1' ? '' : '; Secure'));
  }
  async function publish(day) {
    const entry = nextSelection(state, day);
    if (!entry) return;
    const page=entry.forBook?bookPages(state).length+1:null;
    await save({ ...state, letters: { ...state.letters, [day]: { day, entry: { ...entry }, page, reaction: false, kept: false, replies: [] } } });
  }
  function validateEntry(input, previous) {
    if (!input || typeof input !== 'object') throw new RequestError(400, 'Provide a poetry entry.');
    const entry = Object.fromEntries(Object.entries(fields).map(([key, limit]) => [key, clean(input[key], limit)]));
    if (!entry.urdu || !entry.meaning) throw new RequestError(400, 'Add the original verse and a short meaning.');
    if ([entry.source,entry.work].some(url=>url&&!/^https:\/\/[^\s]+$/u.test(url))) throw new RequestError(400, 'Use an HTTPS source link.');
    if (entry.date && (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date) || entry.date < today() && entry.date !== previous?.date ||
      !Number.isFinite(Date.parse(entry.date)) || new Date(entry.date).toISOString().slice(0,10) !== entry.date)) throw new RequestError(400, 'Choose a valid date from today onward.');
    const anthologyId=typeof input.anthologyId==='string'&&Object.hasOwn(state.anthology || {},input.anthologyId)?input.anthologyId:previous?.anthologyId || '';
    if (input.forBook===true&&!anthologyId) throw new RequestError(400,'Choose an original entry from your anthology for the 100-day book.');
    return { ...entry, anthologyId, forBook:input.forBook===true, id:previous?.id || randomUUID(), priority: input.priority === true,
      category:letterCategories.includes(input.category)?input.category:letterCategories[0],
      difficulty:['Beginner','Intermediate','Advanced'].includes(input.difficulty)?input.difficulty:'Unrated' };
  }
  function workspace(role, day) {
    return {
      role, name: credentials[role].name, colleague: credentials[role === 'editor' ? 'reader' : 'editor'].name, day,
      deviceVoice:Boolean(voiceProfile),
      letters: Object.values(state.letters).sort((a,b) => b.day.localeCompare(a.day) || (b.sentAt || '').localeCompare(a.sentAt || '')).map(({memory,...letter})=>({
        ...letter, ...(role==='reader'?{memory}:{}),
        ...(role==='reader'?{entry:Object.fromEntries(Object.entries(letter.entry).filter(([key])=>key!=='anthologyId'))}:{})
      })),
      book:{length:bookLength, ...(role==='editor'?{available:bookCandidates(state,bookPages(state)).length}:{})},
      garden:state.garden || [],
      ...(role === 'editor' ? { queue: state.queue, rules: state.rules, anthology:similarSources(state.anthology || {}), exhausted: !state.letters[day] && !nextSelection(state, day) } : {})
    };
  }
  function deliverWhenDue() {
    return serialize(async()=>{
      if (database && revision===undefined) return;
      const {day,time}=clock();
      if (state.rules.time && time>=state.rules.time) await publish(day);
    });
  }
  async function handle(req, res, pathname) {
    if (req.headers['sec-fetch-site'] === 'cross-site') throw new RequestError(403, 'Open the private room in Sukhan.');
    const action = pathname.slice('/api/private/'.length);
    const now=Date.now();
    const token=req.headers.cookie?.match(/(?:^|;\s*)sukhan_private=([a-f0-9]{64})(?:;|$)/)?.[1];
    const session=action==='signin'?null:await sessions.find(token);
    const role=session&&profiles.includes(session.role)&&session.fingerprint===credentials[session.role].key.toString('hex')?session.role:null;
    if (role&&action!=='signout'&&session.expiry-now<300 * 86400 * 1000) {
      if (await sessions.renew(token,now+sessionAge*1000)) setCookie(res,token,sessionAge);
    }
    if (action === 'workspace' && req.method === 'GET') {
      if (!role) throw new RequestError(401, 'Enter your access key to open the private room.');
      return serialize(async()=>{
        await connect();
        const day=today();
        if (role==='reader' && clock().time >= (state.rules.time || '00:00')) await publish(day);
        return json(res,200,workspace(role,day));
      });
    }
    if (['love-letter.mp4','love-letter.webp'].includes(action) && ['GET','HEAD'].includes(req.method)) {
      if (!role) throw new RequestError(401,'Sign in to watch this story.');
      return serveRoomFilm(req,res,action);
    }
    if (action === 'voice-profile' && req.method === 'GET') {
      if (!role) throw new RequestError(401,'Enter your access key to read in Waleed’s voice.');
      if (!voiceProfile) throw new RequestError(404,'A personal voice hasn’t been set up.');
      return json(res,200,voiceProfile);
    }
    if (req.method !== 'POST') throw new RequestError(405, 'Method unavailable.');
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new RequestError(415, 'Send JSON.');
    if (!role || action === 'signin') rate(req);
    const input = await body(req, action==='reading' && role==='editor' ? 1_930_000 : action === 'seed-anthology' ? 4_000_000 : action === 'import' ? 350_000 : 24_000);
    if (!input || typeof input !== 'object') throw new RequestError(400, 'Send a valid request.');
    if (action === 'signin') {
      const key = digest(clean(input.key, 256));
      const match = profiles.filter(item => timingSafeEqual(key, credentials[item].key));
      if (!match.length) throw new RequestError(401, 'That access key didn’t match.');
      if (token) await sessions.remove(token);
      const nextToken = randomBytes(32).toString('hex');
      await sessions.add(nextToken, { role: match[0], fingerprint:credentials[match[0]].key.toString('hex'), expiry: now + sessionAge * 1000 });
      setCookie(res, nextToken, sessionAge);
      return json(res, 200, { signedIn: true });
    }
    if (action === 'signout') {
      await sessions.remove(token);
      setCookie(res, '', 0);
      return json(res, 200, { signedIn: false });
    }
    if (!role) throw new RequestError(401, 'Enter your access key to open the private room.');
    if (action==='reading') return json(res,200,await serialize(()=>readings(role,input)));
    if (action === 'listen') {
      rate(req);
      const language=input.language==='en'?'en':'ur';
      return json(res,200,await narrate(requireText(input.text,1400),{privateLetter:input.privateLetter===true,allowPersonal:true,language}));
    }
    return serialize(async()=>{
      await connect();
      return change(res,role,action,input);
    });
  }
  async function change(res,role,action,input) {
    const day = today();
    if (role === 'editor' && action === 'send-couplet') {
      const poem = Object.hasOwn(byId,input.id) ? byId[input.id] : null;
      if (poem?.type!=='shair' && !(poem?.archive && poem.type==='ghazal')) throw new RequestError(400,'Choose a sourced shair to send.');
      const id = 'sent-'+day+'-'+poem.id;
      if (!Object.hasOwn(state.letters,id)) {
        const entry = validateEntry({...letterSelection(poem),category:'Especially for you'});
        await save({...state,letters:{...state.letters,[id]:{id,day,entry,sentAt:new Date().toISOString(),page:null,reaction:false,kept:false,replies:[]}}});
      }
      return json(res,200,workspace(role,day));
    }
    if (role === 'editor' && action === 'seed-anthology') {
      let anthology;
      try { anthology=mergeAnthology(state.anthology || {},input.collection); }
      catch (error) { throw new RequestError(400,error.message); }
      await save({...state,anthology});
      return json(res,200,workspace(role,day));
    }
    if (role === 'editor' && action === 'annotate') {
      const item=state.anthology?.[input.id];
      if (!item) throw new RequestError(404,'This source is unavailable.');
      await save({...state,anthology:{...state.anthology,[item.id]:{...item,
        kind:literaryKinds.includes(input.kind)?input.kind:item.kind, personal:input.personal===true,
        favorite:input.favorite===true,annotation:clean(input.annotation,2400),group:clean(input.group,120),
        difficulty:['Beginner','Intermediate','Advanced'].includes(input.difficulty)?input.difficulty:'Unrated'
      }}});
      return json(res,200,workspace(role,day));
    }
    if (role === 'reader' && action === 'learn') {
      const letter=Object.hasOwn(state.letters,input.day)?state.letters[input.day]:null;
      const word=typeof input.word==='string' && letter?.entry.vocabulary.split('\n').find(line=>line===input.word);
      if (!word) throw new RequestError(400,'Choose a word from a delivered letter.');
      const garden=state.garden || [];
      if (!garden.includes(word)) await save({...state,garden:[...garden,word]});
      return json(res,200,workspace(role,day));
    }
    if (role === 'editor' && ['entry', 'import', 'rules', 'remove', 'move', 'publish'].includes(action)) {
      const next = structuredClone(state);
      if (action === 'entry' || action === 'import') {
        const entries = action === 'entry' ? [input] : input.entries;
        if (!Array.isArray(entries) || !entries.length || entries.length > 80) throw new RequestError(400, 'Import between 1 and 80 entries.');
        for (const draft of entries) {
          const index = action === 'entry' && draft.id ? next.queue.findIndex(entry => entry.id === draft.id) : -1;
          if (action === 'entry' && draft.id && index < 0) throw new RequestError(404, 'This selection was removed.');
          const entry = validateEntry(draft, next.queue[index]);
          if (entry.forBook && (bookPages(state).some(letter=>letter.entry.anthologyId===entry.anthologyId||normalize(letter.entry.urdu)===normalize(entry.urdu)) ||
            next.queue.some(other=>other.id!==entry.id&&other.forBook&&other.anthologyId===entry.anthologyId))) throw new RequestError(409,'This source is already in the book or its queue.');
          if (next.queue.some(other => other.id !== entry.id && normalize(other.urdu) === normalize(entry.urdu))) throw new RequestError(409, 'This verse is already in the collection.');
          if (entry.date && next.letters[entry.date] && entry.date !== next.queue[index]?.date) throw new RequestError(409, 'A letter for that date has already been delivered.');
          if (entry.date && next.queue.some(other => other.id !== entry.id && other.date === entry.date)) throw new RequestError(409, 'That day already has a scheduled selection.');
          if (index < 0) next.queue.push(entry);
          else next.queue[index] = entry;
        }
        if (next.queue.length > 500) throw new RequestError(409, 'The collection holds up to 500 selections.');
      } else if (action === 'rules') {
        if (!modes.includes(input.mode) || input.mode === 'theme' && !clean(input.theme, 60)) throw new RequestError(400, 'Choose a delivery mode and enter a theme if needed.');
        next.rules = { mode: input.mode, repeat: input.repeat === true, theme: clean(input.theme, 60),
          time:/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.time)?input.time:'00:00' };
      } else if (action === 'publish') {
        await publish(day);
        if (!state.letters[day]) throw new RequestError(409, 'Add an eligible selection for today.');
        return json(res, 200, workspace(role, day));
      } else {
        const index = next.queue.findIndex(entry => entry.id === input.id);
        if (index < 0) throw new RequestError(404, 'This selection was removed.');
        if (action === 'remove') next.queue.splice(index, 1);
        else if (index > 0) [next.queue[index - 1], next.queue[index]] = [next.queue[index], next.queue[index - 1]];
      }
      await save(next);
    } else if (['reaction', 'reply', 'keep', 'memory'].includes(action)) {
      if (!Object.hasOwn(state.letters,input.day)) throw new RequestError(404, 'This letter is unavailable.');
      const next = structuredClone(state);
      const letter = next.letters[input.day];
      if (action === 'reaction' && role === 'reader') letter.reaction = input.reaction === true;
      else if (action === 'keep' && role === 'reader') letter.kept = input.kept === true;
      else if (action === 'memory' && role === 'reader' && letter.page) letter.memory=clean(input.text, 1800);
      else if (action === 'reply') {
        const text = clean(input.text, 1800);
        if (!text || letter.replies.length >= 100) throw new RequestError(400, 'Enter a reply or start a new letter if this conversation is full.');
        letter.replies.push({ role, text, at: new Date().toISOString() });
      } else throw new RequestError(403, 'Only the reader can react to a letter.');
      await save(next);
    } else throw new RequestError(403, 'This action is unavailable for your profile.');
    return json(res, 200, workspace(role, day));
  }
  return Object.assign(handle,{deliverWhenDue,hasPersonalVoice:Boolean(voiceProfile)});
}
