# Build context is the repo root (a pnpm workspace) — see docker-compose.homolog.yml.
# apps/web's tailwind.config.ts reads ../../packages/design-tokens/tokens.js via a relative
# require(), not a declared workspace dependency, so the build needs the whole monorepo checked
# out (a pruned/scoped install would risk dropping that package).
FROM node:22-bookworm-slim AS build
RUN corepack enable && corepack prepare pnpm@9.7.0 --activate
WORKDIR /repo

ARG VITE_API_URL
ARG VITE_STRIPE_PUBLISHABLE_KEY
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_STRIPE_PUBLISHABLE_KEY=${VITE_STRIPE_PUBLISHABLE_KEY}

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @foundrix/web run build

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html

EXPOSE 5173
CMD ["nginx", "-g", "daemon off;"]
