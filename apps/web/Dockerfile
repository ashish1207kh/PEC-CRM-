FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile --filter @campusone/web...

COPY packages/shared-types ./packages/shared-types
COPY apps/web ./apps/web

ARG API_BACKEND_URL=http://api:3001
ENV API_BACKEND_URL=${API_BACKEND_URL}
RUN pnpm --filter @campusone/shared-types build && pnpm --filter @campusone/web build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S campusone && adduser -S campusone -G campusone
COPY --from=builder /app ./
USER campusone
EXPOSE 3008
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3008/login || exit 1
CMD ["pnpm", "--filter", "@campusone/web", "start"]
