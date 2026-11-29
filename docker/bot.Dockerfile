# Frequency 441 Telegram bot (grammY, long polling)
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
RUN mkdir -p /data /app/storage

CMD ["node", "src/bot/index.js"]
