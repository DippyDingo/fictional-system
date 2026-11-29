import { buildApp } from '../src/site/app.js';

/**
 * Vercel serverless entry (Node.js runtime).
 * vercel.json rewrites every non-static path to this function; the original
 * path arrives in `x-matched-path`, so we restore req.url before handing the
 * request to Fastify's router.
 */

let appPromise = null;
function getApp() {
  appPromise ??= buildApp();
  return appPromise;
}

export default async function handler(req, res) {
  const app = await getApp();
  await app.ready();

  const matched = req.headers['x-matched-path'];
  if (matched && typeof matched === 'string' && matched !== req.url) {
    if (matched.includes('?')) {
      req.url = matched;
    } else if (req.url.includes('?')) {
      req.url = matched + req.url.slice(req.url.indexOf('?'));
    } else {
      req.url = matched;
    }
  }

  if (typeof app.routing === 'function') {
    app.routing(req, res);
  } else {
    app.server.emit('request', req, res);
  }
}
