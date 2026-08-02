# Build context is the repo root (a pnpm workspace) — see docker-compose.homolog.yml.
FROM node:22-bookworm-slim AS build
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.7.0 --activate
WORKDIR /repo

# Copy manifests first so `pnpm install` is cached across source-only changes — pnpm needs every
# workspace member's package.json (not source) to resolve the dependency graph.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @foundrix/api run prisma:generate
RUN pnpm --filter @foundrix/api run build

FROM node:22-bookworm-slim AS runtime
# curl is for the platform's internal health check (docker compose exec api curl ...) — this
# base image has neither curl nor wget by default (verified, not assumed).
RUN apt-get update -y \
  && apt-get install -y --no-install-recommends openssl curl \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

# Full node_modules (incl. devDependencies) is kept, not pruned: the deploy platform runs
# `prisma migrate deploy`/`tsx prisma/seed.ts` inside this same image at deploy time, and both
# `prisma` and `tsx` are devDependencies of @foundrix/api. `src` is also kept (not just `dist`)
# because prisma/seed.ts imports directly from `../src/...` at runtime via tsx, not from the
# compiled output — confirmed by actually running the seed command against this image, not
# assumed.
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /repo/apps/api/dist ./apps/api/dist
COPY --from=build /repo/apps/api/src ./apps/api/src
COPY --from=build /repo/apps/api/tsconfig.json ./apps/api/tsconfig.json
COPY --from=build /repo/apps/api/prisma ./apps/api/prisma
COPY --from=build /repo/apps/api/package.json ./apps/api/package.json
COPY --from=build /repo/package.json ./package.json
COPY --from=build /repo/pnpm-workspace.yaml ./pnpm-workspace.yaml

WORKDIR /repo/apps/api
EXPOSE 3000
CMD ["node", "dist/src/main.js"]
