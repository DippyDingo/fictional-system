import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

/**
 * Minimal .env loader (no external dependency).
 * Values already present in the environment always win.
 */
function loadDotEnv(file = '.env') {
  try {
    const raw = fs.readFileSync(path.resolve(file), 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m || line.trim().startsWith('#')) continue;
      const [, key, value] = m;
      if (!(key in process.env)) {
        process.env[key] = value.replace(/^["']|["']$/g, '');
      }
    }
  } catch {
    /* .env is optional */
  }
}
loadDotEnv();

const env = process.env;
const list = (s) => (s ?? '').split(',').map((x) => x.trim()).filter(Boolean);
// Telegram user ids are numeric — env gives strings, ctx.from.id gives numbers
const numberList = (s) => list(s).map(Number).filter((n) => Number.isFinite(n));

export const config = {
  app: {
    name: 'Frequency 441',
    nameRu: 'Частота 441',
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '0.0.0.0',
    url: env.SITE_URL ?? 'http://localhost:3000',
    defaultLang: env.DEFAULT_LANG === 'en' ? 'en' : 'ru',
    apiToken: env.API_TOKEN ?? 'dev-token',
    isProd: env.NODE_ENV === 'production',
    // SEED_DEMO=0 → production mode: no demo shows/gallery/requests are seeded
    seedDemo: env.SEED_DEMO !== '0',
  },
  db: {
    // Serverless platforms (Vercel) have an ephemeral filesystem: only /tmp is
    // writable, so the demo DB lives there; use an external DB for persistence.
    path: env.DB_PATH ?? (env.VERCEL ? '/tmp/freq441-demo.db' : './data/app.db'),
  },
  ai: {
    apiKey: env.OPENAI_API_KEY ?? '',
    model: env.OPENAI_MODEL ?? 'gpt-4o-mini',
    // Any OpenAI-compatible endpoint: https://api.openai.com/v1 (default),
    // https://openrouter.ai/api/v1, https://api.groq.com/openai/v1, ...
    baseUrl: (env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, ''),
  },
  s3: {
    endpoint: env.S3_ENDPOINT ?? '',
    region: env.S3_REGION ?? 'ru-central1',
    bucket: env.S3_BUCKET ?? '',
    accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
    secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '',
    cdnBase: (env.S3_CDN_BASE_URL ?? '').replace(/\/$/, ''),
    localDir: env.STORAGE_DIR ?? './storage',
  },
  telegram: {
    token: env.BOT_TOKEN ?? '',
    adminIds: numberList(env.TELEGRAM_ADMIN_IDS),
  },
  radio: {
    icecastUrl: env.ICECAST_URL ?? 'http://radio:8000',
    publicStreamUrl: env.PUBLIC_STREAM_URL ?? '',
    mount: env.ICECAST_MOUNT ?? '/stream.mp3',
  },
};
