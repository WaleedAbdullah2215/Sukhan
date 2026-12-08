import { normalize } from './search.mjs';

export const defaults = {theme:'system',language:'english',depth:'quick',urduSize:'1',roman:true,history:true,personal:false,online:false};
const key='sukhan-v1';
export function load(storage) {
  try {
    const value=JSON.parse(storage.getItem(key) || '{}');
    return {...value, settings:{...defaults,...value.settings}, history:value.history || {}, saved:value.saved || {}, collections:value.collections || {}};
  } catch { return {settings:{...defaults},history:{},saved:{},collections:{}}; }
}
export function persist(storage,state) {
  storage.setItem(key,JSON.stringify(state));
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
  for (const collection of Object.values(state.collections)) collection.ids=collection.ids.filter(item=>item!==id);
}
export function saveEntry(state,entry) {
  if (state.saved[entry.id]) return;
  const recent=Object.values(state.history).find(row=>row.entry.id===entry.id);
  state.saved[entry.id]={entry,date:new Date().toISOString(),note:recent?.note || '',tags:[...(recent?.tags || [])]};
}
