import fs from 'node:fs';
import path from 'node:path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { config } from './config.js';
import { logger } from './logger.js';

/**
 * S3 storage (Beget Cloud / any S3-compatible endpoint).
 * - Uploads photo/audio from the website and the Telegram bot.
 * - Public delivery goes through the CDN base URL when configured.
 * - Without credentials the module transparently falls back to a local
 *   ./storage directory, so the whole stack works in development.
 */

let client = null;

export function s3Enabled() {
  return Boolean(config.s3.endpoint && config.s3.bucket && config.s3.accessKeyId);
}

function getClient() {
  if (!client) {
    client = new S3Client({
      region: config.s3.region,
      endpoint: config.s3.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.s3.accessKeyId,
        secretAccessKey: config.s3.secretAccessKey,
      },
    });
  }
  return client;
}

/** Store bytes under a key; returns the key (or null if body is empty). */
export async function putObject(key, body, contentType = 'application/octet-stream') {
  if (!body || !body.length) return null;
  if (s3Enabled()) {
    await getClient().send(new PutObjectCommand({
      Bucket: config.s3.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }));
    logger.info({ key, bytes: body.length, storage: 's3' }, 'object uploaded');
  } else {
    const file = path.join(config.s3.localDir, key);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body);
    logger.info({ key, bytes: body.length, storage: 'local' }, 'object uploaded');
  }
  return key;
}

/** Public URL of a stored object: CDN in production, local media route in dev.
 *  Keys that already start with "/" are treated as static site assets. */
export function publicUrl(key) {
  if (!key) return '';
  if (key.startsWith('/')) return key;
  if (s3Enabled()) {
    const base = config.s3.cdnBase || `${config.s3.endpoint}/${config.s3.bucket}`;
    return `${base}/${key}`;
  }
  return `/media/${key}`;
}

export function localPath(key) {
  const file = path.resolve(config.s3.localDir, key);
  if (!file.startsWith(path.resolve(config.s3.localDir))) return null; // traversal guard
  return file;
}
