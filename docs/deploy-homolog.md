# Deploying Foundrix to Homolog

Foundrix deploys via `Gabrimeireles/reusable-workflows`' `ci-cd.yml` — see that repo's
`docs/adding-a-project.md` for the general platform docs. This file covers what's specific to
Foundrix: the two files that make up the whole CI/CD footprint, what they preserved from the
local dev `docker-compose.yml`, and exactly which secrets/variables need to be created before
the first real deploy can run.

## The two files

- `.github/workflows/deploy.yml` — thin caller. `push` to `master` deploys automatically;
  `workflow_dispatch` lets you opt into `reset_database`/`run_seeders`.
- `.github/deploy/homolog.yml` — everything project-specific: two images (`api`, `web`), the
  Compose file to use, environment files, database commands (verified against
  `apps/api/package.json`/`prisma/seed.ts`, not assumed), and three health checks.

Plus the infrastructure files the platform needs but doesn't generate for you:
`apps/api/Dockerfile`, `apps/web/Dockerfile` (+ `apps/web/nginx.conf`), `docker-compose.homolog.yml`,
and `.dockerignore` — all new, since none existed before this setup.

## What changed in the application itself

- **`apps/api/src/health.controller.ts`** (new) + one line in `app.module.ts`: a `GET /health`
  endpoint returning `{"status":"ok"}`, used by the platform's internal health check. Nothing in
  the codebase had a health endpoint before this — verified by searching, not assumed.
- **`apps/api/test/health.e2e-spec.ts`** (new): one happy-path test for it, matching this repo's
  existing e2e test convention.

Nothing else in `apps/api`/`apps/web` source was touched.

## Local dev vs. homolog Compose — what's preserved, what's different

The existing root `docker-compose.yml` (dev: postgres, redis, minio, optional surrealdb) was
**not modified**. `docker-compose.homolog.yml` is a separate, new file for the deploy platform:

| | Local dev (`docker-compose.yml`) | Homolog (`docker-compose.homolog.yml`) |
|---|---|---|
| postgres/redis/minio | Yes, same images | Yes, same images |
| surrealdb | Optional (`profiles: [vector]`) | Not included — not used anywhere in the code yet (verified) |
| api/web | Run via `pnpm dev` outside Docker | Built images, run as containers |
| minio bucket | Created manually / by app on first use | Created automatically by a `minio-init` one-shot job (`minio/mc`), the standard MinIO pattern for this |
| ports | 5433/6379/9000/9001/8000 (dev, unlikely to conflict) | 3010 (api), 5174 (web), 9011 (minio console) — chosen not to collide with Pricely's ports (3003, 5173, 5433, 6380, 5050) on the same host |

## Both Dockerfiles were actually built and run locally before this was committed

Not assumed: `docker build` succeeded for both `apps/api/Dockerfile` and `apps/web/Dockerfile`,
and the resulting `api` image was run against real (throwaway, local) Postgres + Redis
containers — including running `npx prisma migrate deploy` and `npx tsx prisma/seed.ts` inside
the actual built image — before writing this file. This is what surfaced two real, fixed issues:

1. `prisma/seed.ts` imports directly from `apps/api/src/...` at runtime (via `tsx`, not the
   compiled `dist`) — the runtime image now keeps `src/` alongside `dist/`, not just `dist/`.
2. `node:22-bookworm-slim` has neither `curl` nor `wget` by default — `curl` is now installed in
   the runtime image for the internal health check.

It also surfaced and led to fixing a real bug in the platform itself: `ci-cd.yml` never actually
forwarded `images[].buildArgs` to `docker-build.yml`, and the "no secret-looking build arg keys"
check would have rejected `VITE_STRIPE_PUBLISHABLE_KEY` (which isn't a secret — Stripe documents
publishable keys as safe for client-side use). Both fixed and merged in `reusable-workflows` PR
#7, now part of the `v1`/`v1.0.0` tag this caller pins to.

## Required manual steps before the first deploy can run

### 1. Create these secrets in the Foundrix GitHub repo (Settings → Secrets and variables → Actions)

If Foundrix runs on the **same homeserver** as Pricely, you already have most of these values —
they just need to be **copied as new secrets into this repository** (secrets don't cross
repositories, even on the same account):

| Secret | Value |
|---|---|
| `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` | Same as Pricely, if same host |
| `GHCR_PAT` | Same as Pricely |
| `TS_OAUTH_CLIENT_ID`, `TS_OAUTH_SECRET` | Same as Pricely, if using the same Tailscale tailnet |
| `COMPOSE_ENV_EXTRA` | **New content**, specific to Foundrix — see below |
| `API_ENV_FILE` | **New content**, specific to Foundrix — see below (wired to `ENV_FILE_1`) |

`COMPOSE_ENV_EXTRA` (one secret, multi-line — everything `docker-compose.homolog.yml` needs that
the platform doesn't derive itself):

```
POSTGRES_PASSWORD=<choose a strong password>
MINIO_ROOT_USER=<choose a username, e.g. foundrix>
MINIO_ROOT_PASSWORD=<choose a strong password, 8+ chars — MinIO requires it>
S3_BUCKET=foundrix
WEB_URL=https://foundrix.grmeireles.dev
NODE_ENV=production
```

`API_ENV_FILE` (one secret, multi-line — becomes `.env.api` on the server; every name here is
taken directly from `apps/api/.env.example`, not guessed):

```
JWT_ACCESS_SECRET=<generate a random 32+ char value>
JWT_REFRESH_SECRET=<generate a different random 32+ char value>
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=30d
ANONYMOUS_SESSION_SECRET=
OPENAI_API_KEY=<your real key>
MESHY_API_KEY=<your real key>
STRIPE_SECRET_KEY=<your real key>
STRIPE_WEBHOOK_SECRET=<your real key>
RESEND_API_KEY=<your real key>
```

### 2. Replace the placeholder in `.github/deploy/homolog.yml`

`images[1].buildArgs.VITE_STRIPE_PUBLISHABLE_KEY` is currently `pk_test_REPLACE_ME` — this is
not a secret (safe to commit, per Stripe's own docs), but it does need your real value before
checkout/payment features will work. Edit it directly in the file.

### 3. Point DNS / your reverse proxy at the chosen ports (or adjust them)

The config assumes `https://foundrix.grmeireles.dev` (web, public health check) and
`https://apifoundrix.grmeireles.dev` (api, used as the built-in `VITE_API_URL`). Adjust both
`.github/deploy/homolog.yml`'s `healthChecks[2].url` and the web image's `buildArgs.VITE_API_URL`
if you want different hostnames, and configure your reverse proxy / DNS accordingly — this setup
does not include reverse-proxy configuration, only the application stack itself.

### 4. First run

Trigger `workflow_dispatch` on `Deploy Homolog` manually the first time (rather than pushing to
`master`) so you can watch it end-to-end and set `run_seeders: true` if you want the database
seeded. Read the run's step summary — it's generated from `release-manifest.json` and lists
exactly what happened (images, migration, health checks, timings, and a ready-to-use rollback
command if you ever need one — see `reusable-workflows`' `docs/rollback.md`).
