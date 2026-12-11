import { normalize } from './search.mjs';

export const defaults = {theme:'system',language:'english',interface:'english',depth:'quick',urduSize:'1',urduSpacing:'2.25',readingView:'all',roman:true,history:true,personal:false,online:false};
export const storageKey = role => role ? 'sukhan-v1-'+role : 'sukhan-v1';
export function load(storage,role) {
  const profileDefaults={...defaults,depth:role==='editor'?'deep':'quick'};
  const initial={settings:profileDefaults,history:{},saved:{},collections:{},daily:{},journal:{},reading:[],practice:null};
  try {
    const value=JSON.parse(storage.getItem(storageKey(role)) || '{}');
    return {...initial,...value,settings:{...profileDefaults,...value.settings},history:value.history || {},saved:value.saved || {},
      collections:value.collections || {},daily:value.daily || {},journal:value.journal || {},reading:Array.isArray(value.reading)?value.reading:[]};
  } catch { return initial; }
}
export function persist(storage,state,role) {
  storage.setItem(storageKey(role),JSON.stringify(state));
}
export function record(state,query,entry,date=new Date()) {
  if (!state.settings.history) return;
  const existing=Object.keys(state.history).find(item=>state.history[item].entry.id===entry.id);
  const key=existing || normalize(query);
  const previous=state.history[key];
  state.history[key]={query,queries:[...new Set([query,...(previous?.queries || [])])].slice(0,12),type:entry.type,entry,date:date.toISOString(),note:previous?.note || '',tags:previous?.tags || []};
}
export function removeSaved(state,id) {
  delete state.saved[id];
  if (state.reading) state.reading=state.reading.filter(item=>item!==id);
  for (const collection of Object.values(state.collections)) collection.ids=collection.ids.filter(item=>item!==id);
}
export function saveEntry(state,entry) {
  if (state.saved[entry.id]) return;
  const recent=Object.values(state.history).find(row=>row.entry.id===entry.id);
  state.saved[entry.id]={entry,date:new Date().toISOString(),note:recent?.note || '',tags:[...(recent?.tags || [])]};
}
