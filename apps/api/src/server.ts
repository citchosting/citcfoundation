import { loadConfig } from '@citcf/config';
import { createApp } from './app.js';
import { disconnectPrisma } from './db.js';

const config = loadConfig();
const app = createApp();

const server = app.listen(config.APP_PORT, '0.0.0.0', () => {
  console.log(`CITC Foundation API listening on http://0.0.0.0:${config.APP_PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
