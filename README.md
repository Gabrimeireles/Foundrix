# Foundrix

Plataforma de e-commerce de impressão 3D personalizada: upload de foto →
cartoonização via IA → transformação em modelo 3D → orçamento → pedido →
impressão. Inclui loja de produtos prontos, biblioteca de peças e painel
administrativo (operação + negócio).

## Estrutura

```
apps/
  web/     React + Vite + Tailwind + shadcn/ui
  api/     NestJS + Prisma + PostgreSQL + BullMQ/Redis
packages/
  shared/         types e schemas Zod compartilhados
  design-tokens/  tokens vindos do Claude Design (packages/design-tokens/tokens.json)
.claude/
  CLAUDE.md       instruções permanentes do projeto para o Claude Code
```

## Setup local

Veja `docs/setup-desenvolvimento.md` para a lista completa de ferramentas a
instalar. Resumo rápido:

```bash
cp .env.example .env         # preencher chaves (OpenAI, Meshy, Stripe, etc.)
docker compose up -d         # sobe Postgres + Redis
pnpm install
pnpm db:migrate
pnpm dev                     # sobe web (5173) + api (3000) em paralelo via turbo
```

## Desenvolvimento guiado por Spec Kit

Este repositório foi iniciado com `specify init` (GitHub Spec Kit). Os
prompts completos de cada etapa (`constitution`, `specify`, `plan`, `tasks`,
`implement`) estão em `docs/speckit-prompts.md`.
