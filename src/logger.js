import pino from 'pino';
import { config } from './config.js';

/** Structured logging: pino (+ pino-pretty in development). */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? (config.app.isProd ? 'info' : 'debug'),
  transport: config.app.isProd
    ? undefined
    : { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } },
});
