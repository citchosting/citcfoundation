FROM node:26-alpine AS base
RUN apk add --no-cache libc6-compat vips
RUN npm install -g pnpm@12.18.0

FROM base AS builder
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json prisma.config.ts ./
COPY packages/config/package.json ./packages/config/
COPY packages/shared/package.json ./packages/shared/
COPY packages/blocks/package.json ./packages/blocks/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY apps/admin/package.json ./apps/admin/

RUN pnpm install --frozen-lockfile

COPY packages ./packages
COPY apps ./apps
COPY prisma ./prisma
COPY tsconfig.base.json ./

ENV NODE_ENV=production
RUN DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy" pnpm db:generate && pnpm build

RUN pnpm --filter @citcf/api --prod deploy /app/pruned

FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 citc \
  && mkdir -p /app/uploads && chown -R citc:nodejs /app/uploads

COPY --from=builder --chown=citc:nodejs /app/pruned ./
COPY --from=builder --chown=citc:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=citc:nodejs /app/apps/web/dist ./apps/web/dist
COPY --from=builder --chown=citc:nodejs /app/apps/admin/dist ./apps/admin/dist
COPY --from=builder --chown=citc:nodejs /app/generated ./generated
COPY --from=builder --chown=citc:nodejs /app/prisma ./prisma
COPY --from=builder --chown=citc:nodejs /app/prisma.config.ts ./prisma.config.ts

USER citc

EXPOSE 4100

CMD ["node", "apps/api/dist/server.js"]
