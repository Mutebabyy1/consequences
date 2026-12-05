# Consequences — one-command container for hosts that prefer Docker
# (Render can deploy straight from this file; Railway detects it too).
FROM oven/bun:1

WORKDIR /app
COPY package.json bun.lock* ./
COPY shim-sdk ./shim-sdk
RUN bun install --production

COPY . .

ENV NODE_ENV=production
# Railway/Render inject PORT at runtime; 3000 is the local default.
EXPOSE 3000
CMD ["bun", "run", "server.ts"]
