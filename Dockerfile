# Jiancha CCTV — web (Next.js standalone)
# build:  docker compose build web   (ดู docker-compose.yml)

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# สร้างรายการกล้องจาก data/*.csv ใหม่ทุกครั้ง (หยุด build ถ้า CSV ผิด เช่น IP ซ้ำ)
RUN node scripts/generate-cameras.mjs && npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    CCTV_DATA_DIR=/data
# /data = บัญชีผู้ใช้ของเว็บ (users.json) + คีย์เซ็น session → ต้อง mount เป็น volume ไม่งั้นหายเมื่อสร้าง container ใหม่
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs \
    && mkdir /data && chown nextjs:nodejs /data
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
VOLUME /data
EXPOSE 3000
CMD ["node", "server.js"]
