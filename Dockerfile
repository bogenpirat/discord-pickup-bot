# Node no longer ships corepack, so pnpm is installed at the version
# package.json pins.
FROM node:26.5.0-alpine AS base
RUN npm install -g pnpm@12.26.0 && npm cache clean --force

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
COPY --from=deps /app/node_modules ./node_modules
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN pnpm build

FROM base AS runtime
ENV NODE_ENV=production
WORKDIR /app

# Only /data needs to be writable by the app; /app stays root-owned and
# world-readable. A recursive chown over node_modules would copy every file
# into a fresh layer, costing ~20s of build time and duplicating the tree.
RUN mkdir -p /data && chown node:node /data

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod && pnpm store prune

COPY --from=build /app/dist ./dist
COPY docker/healthcheck.mjs ./healthcheck.mjs

USER node

# Documentation only; the actual port comes from HTTP_PORT at runtime.
EXPOSE 18080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "/app/healthcheck.mjs"]

CMD ["node", "dist/index.js"]
