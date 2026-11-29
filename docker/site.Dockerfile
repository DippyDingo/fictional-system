# Frequency 441 website (Fastify SSR + API)
FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
RUN mkdir -p /data /app/storage

EXPOSE 3000
CMD ["node", "src/site/index.js"]
