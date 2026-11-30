import 'dotenv/config';
import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import * as schema from './schema.js';

const { Pool } = pg;

const databaseUrl = process.env.DATABASE_URL;

const hasSslModeInUrl = (url = '') => /[?&]sslmode=/.test(url);

const resolveSslConfig = (url) => {
  if (!url) return undefined;
  if (process.env.DATABASE_SSL === 'true') return { rejectUnauthorized: false };
  if (hasSslModeInUrl(url)) return undefined;
  if (process.env.NODE_ENV === 'production' && !url.includes('localhost')) {
    return { rejectUnauthorized: false };
  }
  return undefined;
};

export const pool = databaseUrl
  ? new Pool({
      connectionString: databaseUrl,
      ssl: resolveSslConfig(databaseUrl),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
    })
  : null;

if (pool) {
  pool.on('error', (err) => {
    console.error('[Database] Unexpected PostgreSQL pool error:', err);
  });
}

export const db = pool ? drizzle(pool, { schema }) : null;

export const isDatabaseConfigured = () => Boolean(db);

export const requireDb = () => {
  if (!db) {
    const err = new Error('DATABASE_URL is not configured');
    err.status = 503;
    err.code = 'DATABASE_UNCONFIGURED';
    throw err;
  }
  return db;
};

export const checkDatabaseConnection = async () => {
  if (!db) return 'unconfigured';
  try {
    await db.execute(sql`SELECT 1`);
    return 'connected';
  } catch (err) {
    console.error('[Database] Connection check failed:', err.message);
    return 'error';
  }
};

export default db;
