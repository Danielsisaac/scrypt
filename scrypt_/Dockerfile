FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer fonts-liberation && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY scrypt/package*.json ./
RUN npm ci
COPY scrypt/ ./
COPY scrypt_rewriter/dist/ /scrypt_rewriter/dist/
COPY scrypt_rewriter/profiles/tones/ /scrypt_rewriter/profiles/tones/
RUN npx prisma generate
EXPOSE 3000
