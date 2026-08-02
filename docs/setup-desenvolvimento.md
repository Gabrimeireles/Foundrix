# Setup de desenvolvimento — Foundrix

## 1. Ferramentas obrigatórias (máquina local)

| Ferramenta | Uso | Instalação |
|---|---|---|
| Node.js 20+ | runtime do monorepo | `nvm install 20` (recomendado usar nvm) |
| pnpm 9+ | gerenciador do monorepo | `corepack enable && corepack prepare pnpm@9.7.0 --activate` |
| Docker + Docker Compose | Postgres/Redis locais | site oficial do Docker Desktop |
| Git | controle de versão | já vem no macOS/Linux; Windows via git-scm |
| Claude Code CLI | agente de desenvolvimento | `npm install -g @anthropic-ai/claude-code` |
| uv (Python) | necessário para instalar o `specify-cli` do Spec Kit | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| GitHub Spec Kit (`specify-cli`) | workflow de spec-driven development | `uv tool install specify-cli --from git+https://github.com/github/spec-kit.git` |

## 2. Ferramentas recomendadas (não bloqueiam o início)

| Ferramenta | Uso |
|---|---|
| GitHub CLI (`gh`) | criar o repo remoto e PRs direto do terminal |
| Stripe CLI | testar webhooks de pagamento localmente (`stripe listen --forward-to localhost:3000/payments/webhook`) |
| TablePlus / pgAdmin / Postico | inspecionar o Postgres visualmente (opcional — `pnpm db:studio` via Prisma Studio já cobre boa parte disso) |
| RedisInsight | inspecionar filas do BullMQ visualmente |
| VS Code + extensão Prisma + extensão Tailwind CSS IntelliSense | DX no editor (se não for usar só o Claude Code CLI) |

## 3. Contas/serviços externos necessários para a v1

| Serviço | Para quê | Quando é obrigatório |
|---|---|---|
| OpenAI (API key) | geração da imagem cartoon (gpt-image-1.5) | antes de testar o fluxo de geração |
| Meshy (API key) | transformação da imagem em modelo 3D | antes de testar o fluxo de geração |
| Stripe (conta + chaves) | checkout — pagamento sempre integral, nunca parcial | antes de testar checkout |
| Resend (API key) | e-mails de recall e de mudança de status do pedido — `RESEND_API_KEY` pode ficar vazio em dev, falha de envio é best-effort e nunca derruba a request | antes de testar o fluxo de recall com e-mail real |
| Storage S3-compatível | armazenar preview decimado + arquivo 3D final, com URLs assinadas — localmente é o serviço `minio` do `docker compose` (`S3_ENDPOINT=http://localhost:9000`); em produção, Cloudflare R2/AWS S3/Supabase Storage | antes de testar upload/preview |
| Hospedagem de banco Postgres gerenciado (Railway, Supabase, Neon) | produção — local usa o Docker Compose | só em deploy |

Preencha as chaves em `.env` (copiado de `.env.example` na raiz do repo).

## 4. Passo a passo do primeiro boot

```bash
git clone <seu-repo-remoto>   # ou use o zip fornecido como ponto de partida
cd foundrix

cp .env.example .env
# preencher OPENAI_API_KEY, MESHY_API_KEY, STRIPE_SECRET_KEY, etc.

docker compose up -d postgres redis minio   # Postgres + Redis + MinIO (S3 local)
pnpm install

cd apps/api
pnpm exec prisma migrate deploy   # aplica todas as migrations (não usar `migrate dev` fora de um TTY interativo)
pnpm exec prisma db seed          # StoreProduct/PrintLibraryItem/PricingConfig de demonstração
PORT=3099 pnpm exec nest start --watch

# em outro terminal
cd apps/web
pnpm exec vite --port 5174
```

A porta 3000 do Nest costuma já estar ocupada em máquinas com outros
projetos locais rodando — por isso o `PORT=3099` acima; ajuste
`VITE_API_URL` em `apps/web/.env` de acordo.

Em outro terminal, se for testar pagamento:
```bash
stripe listen --forward-to localhost:3099/payments/webhook
```

## 5. Claude Code — skills do projeto

O `specify init` já instala os comandos `/speckit.*` como skills em
`.claude/skills/`. Além disso, vale criar skills próprias do projeto (mesmo
formato: uma pasta com `SKILL.md`) para padronizar decisões que se repetem:

- **`.claude/skills/nestjs-module/SKILL.md`** — convenção de módulo NestJS
  usada aqui (um módulo por domínio, DTO com class-validator, teste de
  integração obrigatório) — evita que cada módulo novo seja estruturado de
  um jeito diferente.
- **`.claude/skills/prisma-migration/SKILL.md`** — regra de como gerar e
  nomear migrations, e o lembrete de nunca editar uma migration já aplicada.
- **`.claude/skills/stripe-webhook/SKILL.md`** — checklist de segurança do
  webhook (validação de assinatura, idempotência, teste via Stripe CLI) —
  essa é a rota mais sensível do sistema, vale ter um guia fixo.

Não é obrigatório criar essas três já no início — mas assim que a primeira
implementação de módulo, migration ou webhook acontecer, vale extrair o
padrão pra uma skill em vez de confiar em repetir instrução manualmente a
cada sessão nova do Claude Code.
