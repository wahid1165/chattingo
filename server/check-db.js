import 'dotenv/config';
import { createStore } from './db.js';

const url = process.env.DATABASE_URL || '';
if (!url) {
  console.log('[check-db] DATABASE_URL is blank in server/.env (currently using in-memory mode).');
  console.log('[check-db] Paste your Neon PostgreSQL connection string into server/.env and run again.');
  process.exit(0);
}

try {
  const store = await createStore(url);
  const data = await store.getBootstrap();
  console.log(
    `[check-db] Connected to ${store.mode}! Loaded ${Object.keys(data.users).length} users, ${data.servers.length} servers, ${data.channels.length} channels.`
  );
  process.exit(0);
} catch (err) {
  console.error('[check-db] Connection failed:', err.message);
  process.exit(1);
}
