// Storage. With DATABASE_URL it is PostgreSQL; without it, the same SQL runs on an embedded Postgres kept in ./data.
import fs from 'node:fs';
import path from 'node:path';
import { MIGRATIONS } from './migrations.js';

// runs the steps this city has not had yet, each one whole or not at all
async function migrate(db) {
  await db.tx(async (t) => {
    if (db.kind === 'postgres') await t.q('SELECT pg_advisory_xact_lock(727001)');
    await t.run('CREATE TABLE IF NOT EXISTS migrations (id int PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())');
    const had = new Set((await t.q('SELECT id FROM migrations')).map((r) => r.id));
    for (let k = 0; k < MIGRATIONS.length; k++) if (!had.has(k + 1)) { await t.run(MIGRATIONS[k]); await t.q('INSERT INTO migrations (id) VALUES ($1)', [k + 1]); }
  });
}

export async function openDb({ url = process.env.DATABASE_URL, dir = process.env.DATA_DIR || path.resolve('data'), memory = false } = {}) {
  let db;
  if (url) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(20, Number); // bigint: amounts here stay far below 2^53
    const pool = new pg.Pool({ connectionString: url, max: 10 });
    pool.on('error', (e) => console.error('database connection lost:', e.message));
    const wrap = (c) => ({ q: async (sql, args) => (await c.query(sql, args)).rows, run: (sql) => c.query(sql) });
    db = {
      kind: 'postgres', ...wrap(pool),
      async tx(fn) {
        const c = await pool.connect();
        try { await c.query('BEGIN'); const t = { ...wrap(c), moved: [] }, r = await fn(t); await c.query('COMMIT'); if (t.moved.length) db.onMoved?.(t.moved); return r; } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
      },
      close: () => pool.end(),
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (!memory) fs.mkdirSync(dir, { recursive: true });
    const lite = await PGlite.create(memory ? 'memory://' : path.join(dir, 'city'), { parsers: { 20: Number } });
    const wrap = (c) => ({ q: async (sql, args) => (await c.query(sql, args)).rows, run: (sql) => c.exec(sql) });
    db = { kind: 'embedded', ...wrap(lite), async tx(fn) { let t; const r = await lite.transaction((k) => fn((t = { ...wrap(k), moved: [] }))); if (t.moved.length) db.onMoved?.(t.moved); return r; }, close: () => lite.close() };
  }
  await migrate(db);
  return db;
}
