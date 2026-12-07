import path from 'node:path';

import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

export const AUTH_DIR = path.resolve(__dirname, '../../.auth');
/** Access token + JWT of the shared test user, written by tests/global.setup.ts. */
export const SESSION_FILE = path.join(AUTH_DIR, 'session.json');
/** Signed-in browser storage state for the UI project. */
export const STORAGE_STATE_FILE = path.join(AUTH_DIR, 'storage-state.json');

export const env = {
  baseUrl: process.env.GF_BASE_URL ?? 'http://localhost:3333',
  dbUrl:
    process.env.GF_DB_URL ??
    'postgresql://ghostfolio:local-postgres-pass@localhost:5432/ghostfolio-db',
  accessToken: process.env.GF_ACCESS_TOKEN || undefined
};
