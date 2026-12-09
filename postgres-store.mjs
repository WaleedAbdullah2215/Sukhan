import { neon } from '@neondatabase/serverless';

export function postgresStore(connectionString) {
  const sql=neon(connectionString);
  const options=()=>({fetchOptions:{signal:AbortSignal.timeout(8000)}});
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
    read
  };
}
