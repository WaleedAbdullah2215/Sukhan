import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const sessionAge=365 * 86400;
const hash=value=>createHash('sha256').update(value).digest('hex');

export function deviceSessions({database,file}) {
  let local={};
  if (!database) {
    try {local=JSON.parse(readFileSync(file,'utf8'));}
    catch (error) {if (error.code!=='ENOENT') throw error;}
  }
  function persist(next) {
    mkdirSync(dirname(file),{recursive:true,mode:0o700});
    const tmp=file+'.'+randomUUID()+'.tmp';
    writeFileSync(tmp,JSON.stringify(next),{mode:0o600,flag:'wx'});
    renameSync(tmp,file);
    local=next;
  }
  return {
    async find(token) {
      if (!token) return null;
      const record=database?await database.readSession(hash(token)):local[hash(token)];
      return record?.expiry>Date.now()?record:null;
    },
    async add(token,record) {
      if (database) return database.writeSession(hash(token),record);
      const active=Object.entries(local).filter(([,item])=>item.expiry>Date.now());
      persist({...Object.fromEntries(active.slice(-127)),[hash(token)]:record});
    },
    async renew(token,expiry) {
      const id=hash(token);
      if (database) return database.renewSession(id,expiry);
      if (!local[id]) return false;
      persist({...local,[id]:{...local[id],expiry}});
      return true;
    },
    async remove(token) {
      if (!token) return;
      if (database) return database.deleteSession(hash(token));
      const id=hash(token);
      if (!local[id]) return;
      const next={...local};
      delete next[id];
      persist(next);
    }
  };
}
