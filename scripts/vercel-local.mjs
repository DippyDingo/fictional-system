/**
 * Local emulation of the Vercel serverless function:
 * wraps api/index.js in a plain http server, so the exact code that runs on
 * Vercel (buildApp + Fastify routing) can be smoke-tested locally.
 * Usage: DB_PATH=/tmp/fresh.db node scripts/vercel-local.mjs [port]
 */
import http from 'node:http';
import handler from '../api/index.js';

const port = Number(process.argv[2] ?? 3100);

const server = http.createServer((req, res) => {
  Promise.resolve(handler(req, res)).catch((err) => {
    res.statusCode = 500;
    res.end(`handler error: ${err.message}`);
  });
});

server.listen(port, '0.0.0.0', () => console.log(`vercel-emulation on http://0.0.0.0:${port}`));
