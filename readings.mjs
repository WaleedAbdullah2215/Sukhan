import { mkdir, readFile, writeFile, readdir, rename, unlink, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

// The key is a SHA-256 digest of the exact passage. The audio lives separately
// from the room JSON so opening a letter never downloads the whole audio library.
const libraryLimit=64_000_000;
const isKey=id=>typeof id==='string' && /^[a-f0-9]{64}$/.test(id);
function validate(audio,RequestError) {
  if(typeof audio!=='string' || audio.length>1920060 || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio))
    throw new RequestError(400,'Choose a recording up to 30 seconds long.');
  const b=Buffer.from(audio,'base64');
  if (b.length<4844 || b.length>1440044 || b.length%2 || b.toString('ascii',0,4)!=='RIFF' ||
      b.toString('ascii',8,16)!=='WAVEfmt ' || b.readUInt32LE(4)!==b.length-8 || b.readUInt32LE(16)!==16 ||
      b.readUInt16LE(20)!==1 || b.readUInt16LE(22)!==1 || b.readUInt32LE(24)!==24000 ||
      b.readUInt32LE(28)!==48000 || b.readUInt16LE(32)!==2 || b.readUInt16LE(34)!==16 ||
      b.toString('ascii',36,40)!=='data' || b.readUInt32LE(40)!==b.length-44)
    throw new RequestError(400,'The audio could not be saved. Record another take.');
  return b;
}
export function roomReadings({database,directory,RequestError}) {
  return async (role,{id,operation='get',audio,generated=false})=>{
    if (!isKey(id)) throw new RequestError(400,'Choose a reading.');
    const path=join(directory,id);
    if(operation==='get') {
      if(database) return database.readRecording(id);
      try {
        // Local files keep one origin byte before the WAV, so replacements
        // atomically change both the playback label and the recording.
        const stored=await readFile(path);
        return {generated:stored[0]===1,audio:stored.subarray(1).toString('base64')};
      }
      catch(error) { if(error.code==='ENOENT') return {audio:null}; throw error; }
    }
    if(role!=='editor') throw new RequestError(403,'Only the editor can change recordings.');
    if(operation==='delete') {
      if(database) await database.deleteRecording(id);
      else await unlink(path).catch(error=>{if(error.code!=='ENOENT')throw error;});
      return {removed:true};
    }
    if(operation!=='save') throw new RequestError(400,'Unknown recording action.');
    if(typeof generated!=='boolean') throw new RequestError(400,'Choose a recording type.');
    const bytes=validate(audio,RequestError);
    const full=()=>new RequestError(413,'The recording library is full. Remove an older take to make space.');
    if(database) {
      if(!await database.writeRecording(id,audio,libraryLimit,generated)) throw full();
    } else {
      await mkdir(directory,{recursive:true,mode:0o700});
      const entries=await readdir(directory);
      let used=bytes.length;
      for(const key of entries) if(isKey(key)&&key!==id) used+=(await stat(join(directory,key))).size-1;
      if(used>libraryLimit) throw full();
      const temp=path+'.'+randomUUID();
      await writeFile(temp,Buffer.concat([Buffer.of(Number(generated)),bytes]),{flag:'wx',mode:0o600});
      await rename(temp,path);
    }
    return {saved:true};
  };
}
