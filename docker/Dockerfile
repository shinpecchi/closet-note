# 開発用のコンテナ。手元のPCには Node.js を入れずに、この中だけで動かす
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY worker/package.json worker/package-lock.json ./worker/
RUN npm ci && npm ci --prefix worker
COPY . .
EXPOSE 5173 8787
CMD ["npm", "run", "dev"]
