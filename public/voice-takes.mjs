export async function readingKey(text) {
  const passage=text.normalize('NFC').replace(/\s+/gu,' ').trim();
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(passage));
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
