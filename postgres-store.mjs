import { neon } from '@neondatabase/serverless';

export function postgresStore(connectionString) {
  const sql=neon(connectionString);
  const options=()=>({fetchOptions:{signal:AbortSignal.timeout(8000)}});
  let sessionTable;
  function prepareSessions() {
    sessionTable ||= sql.query('CREATE TABLE IF NOT EXISTS sukhan_device_sessions (token_hash text PRIMARY KEY, profile text NOT NULL, fingerprint text NOT NULL, expiry bigint NOT NULL)',[],options())
      .catch(error=>{sessionTable=null; throw error;});
    return sessionTable;
  }
  async function read() {
    const [row]=await sql.query('SELECT state, revision FROM sukhan_private_space WHERE id = 1',[],options());
    return row;
  }
  return {
    async initialize(initial) {
      await sql.query('CREATE TABLE IF NOT EXISTS sukhan_private_space (id integer PRIMARY KEY CHECK (id = 1), state jsonb NOT NULL, revision integer NOT NULL DEFAULT 0)',[],options());
      await sql.query('INSERT INTO sukhan_private_space (id, state) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING',[JSON.stringify(initial)],options());
      return read();
    },
    async write(state,revision) {
      const [updated]=await sql.query('UPDATE sukhan_private_space SET state = $1::jsonb, revision = revision + 1 WHERE id = 1 AND revision = $2 RETURNING revision',
        [JSON.stringify(state),revision],options());
      return updated?{state,revision:updated.revision}:null;
    },
    async readSession(hash) {
      await prepareSessions();
      const [row]=await sql.query('SELECT profile AS role, fingerprint, expiry FROM sukhan_device_sessions WHERE token_hash = $1 AND expiry > $2',[hash,Date.now()],options());
      return row;
    },
    async writeSession(hash,{role,fingerprint,expiry}) {
      await prepareSessions();
      await sql.query('DELETE FROM sukhan_device_sessions WHERE expiry <= $1',[Date.now()],options());
      await sql.query('INSERT INTO sukhan_device_sessions (token_hash, profile, fingerprint, expiry) VALUES ($1,$2,$3,$4) ON CONFLICT (token_hash) DO UPDATE SET expiry = EXCLUDED.expiry',[hash,role,fingerprint,expiry],options());
    },
    async renewSession(hash,expiry) {
      await prepareSessions();
      const [row]=await sql.query('UPDATE sukhan_device_sessions SET expiry = $1 WHERE token_hash = $2 AND expiry > $3 RETURNING token_hash',[expiry,hash,Date.now()],options());
      return Boolean(row);
    },
    async deleteSession(hash) {
      await prepareSessions();
      await sql.query('DELETE FROM sukhan_device_sessions WHERE token_hash = $1',[hash],options());
    },
    read
  };
}
