# Implementation Plan: Foundrix — Site + Studio (e-commerce de impressão 3D personalizada)

**Branch**: `001-studio-site-platform` | **Date**: 2026-07-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-studio-site-platform/spec.md`

## Summary

Construir as duas metades da Foundrix sobre o scaffold de monorepo já existente:
o **Studio** (upload → cartoonização → preview 3D → orçamento → pagamento
integral via Stripe → produção → modelo 3D final liberado só pós-pagamento)
e o **Site** (landing, catálogo de produtos prontos que redireciona para
anúncios em marketplace externo — sem checkout interno —, biblioteca de peças
já impressas, acompanhamento de pedido do Studio), mais o **painel
administrativo** (Operação e Negócio). Abordagem técnica: reutilizar
integralmente a arquitetura já scaffolded (NestJS modular + Prisma/Postgres +
BullMQ/Redis no backend; React/Vite/Tailwind/shadcn + TanStack Query +
react-three-fiber no frontend), estendendo o schema Prisma existente com um
ledger de créditos explícito, substituindo `StoreOrder` por um registro de
clique de analytics, e removendo o campo de pagamento parcial (`isPartial`)
do model `Payment` — consequências diretas das duas correções aplicadas ao
spec nesta rodada (sem sinal no Studio; catálogo sem checkout interno).

## Technical Context

**Language/Version**: TypeScript 5.6 (modo estrito) em todo o monorepo; Node.js ≥20.

**Primary Dependencies**:
- Backend (`apps/api`): NestJS 10.4 (`@nestjs/common`, `core`, `platform-express`, `config`, `jwt`, `passport`, `bullmq`), Prisma 5.19 (`@prisma/client`), `stripe` 16.9, `class-validator`/`class-transformer`, `passport-jwt`, `bullmq` 5.12.
- Frontend (`apps/web`): React 18.3 + Vite 5.4, `react-router-dom` 6.26, TanStack Query 5.56, `react-hook-form` 7.53 + `zod` 3.23, `@react-three/fiber` 8.17 + `drei` + `three` (viewer 3D), Tailwind 3.4 + shadcn/ui, `clsx`/`tailwind-merge`.
- Compartilhado: `packages/shared` (DTOs/schemas Zod compartilhados), `packages/design-tokens` (tokens Foundrix, já sincronizados com o import do Claude Design).

**Storage**: PostgreSQL via Prisma (`apps/api/prisma/schema.prisma` — scaffold já existe, ver `data-model.md` para as mudanças propostas). Redis para filas BullMQ. Nenhuma migration foi aplicada ainda neste ambiente.

**Testing**: Jest já configurado em `apps/api`. `apps/web` ainda não tem test runner — Phase 0 (`research.md`) decide adotar Vitest + Testing Library.

**Target Platform**: Web. Site/Studio mobile-first (navegador do cliente final); Admin desktop-first (mesmo app React, rotas `/admin/*`). Backend Node.js — infraestrutura de deploy fora de escopo deste plano (ver Constituição, Restrições Adicionais).

**Project Type**: Web application (frontend `apps/web` + backend `apps/api`, monorepo pnpm/Turborepo).

**Performance Goals**: Orçamento automático apresentado em até 5 minutos após o upload da foto (SC-004). Nenhuma meta de throughput (req/s) foi definida pelo negócio — tratado como aplicação de volume inicial baixo/médio (ver Assumptions em `research.md`), sem otimização prematura de escala.

**Constraints**:
- Modelo 3D final nunca servido antes da confirmação de pagamento integral (Constituição, Princípio III).
- `creditsUsed`/`costUsd` registrados na mesma transação que o resultado da geração (Princípio III/V), inclusive em falha do provider.
- TypeScript estrito, DTO com `class-validator` e teste de integração (caminho feliz + 1 erro) em toda rota nova (Princípio VI).
- Nenhuma cor/tipografia/espaçamento fora de `packages/design-tokens/tokens.js` (Princípio IV).

**Scale/Scope**: 7 user stories priorizadas (spec.md), ~10 módulos de domínio já scaffolded no backend (`auth`, `users`, `generation`, `quotes`, `orders`, `payments`, `store`, `admin`, `recall`, `analytics`), 9 telas mobile + 2 telas admin desktop (ver `apps/web/src/pages`). Volume de usuários simultâneos não especificado pelo negócio — assumido baixo/médio nesta fase inicial.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Avaliação | Status |
|---|---|---|
| I. Arquitetura | Plano reutiliza o monorepo e a divisão por módulo de domínio já existentes; nenhuma segunda lib de estilo, nenhum segundo banco transacional introduzido. | PASS |
| II. Autenticação e Sessão | Reutiliza o model `Session` (rotação + detecção de reuso) já no schema; sessão anônima de 24h tratada por job de expiração (ver `research.md`), sem novo mecanismo de auth paralelo. | PASS |
| III. Proteção de Ativos Digitais | `FinalModelUrl` (Order) permanece preenchido só pós-webhook Stripe; preview 3D decimado/watermarked via job dedicado; URLs assinadas de curta duração (ver `research.md` #2, #3); crédito registrado na mesma transação do resultado (ver `data-model.md`, CreditLedger/CreditTransaction). | PASS |
| IV. Identidade Visual | Nenhuma tela nova introduz token fora de `packages/design-tokens/tokens.js`; wordmark segue como texto real via `BrandMark`. | PASS |
| V. Custo e Observabilidade | Funil rastreável via `GenerationAttempt`/`Quote`/`Order`; receita por canal distingue Studio (Stripe confirmado) de cliques do catálogo (`ProductClickEvent`, nunca apresentado como venda). | PASS |
| VI. Qualidade | Todas as rotas novas terão DTO + `class-validator` + teste de integração; `apps/web` ganha Vitest para cobrir os fluxos críticos do Studio. | PASS |

Nenhuma violação identificada — **Complexity Tracking não se aplica** (seção omitida).

*Re-check pós Phase 1*: Confirmado — o desenho de dados em `data-model.md` (remoção de `isPartial`, substituição de `StoreOrder` por `ProductClickEvent`, novo `CreditLedger`/`CreditTransaction`) não introduz nenhum módulo, banco ou padrão adicional fora dos já cobertos pela tabela acima. Gates seguem em PASS.

## Project Structure

### Documentation (this feature)

```text
specs/001-studio-site-platform/
├── plan.md              # Este arquivo (/speckit-plan)
├── research.md           # Phase 0 (/speckit-plan)
├── data-model.md         # Phase 1 (/speckit-plan)
├── quickstart.md         # Phase 1 (/speckit-plan)
├── contracts/            # Phase 1 (/speckit-plan) — contratos REST por área
│   ├── auth.md
│   ├── studio.md
│   ├── catalog-library.md
│   ├── recall.md
│   └── admin.md
└── tasks.md              # Phase 2 (/speckit-tasks — NÃO gerado por este comando)
```

### Source Code (repository root)

```text
apps/web/                         # React + Vite + Tailwind + shadcn/ui (Site, Studio, Admin)
├── src/
│   ├── pages/                    # 1 arquivo por tela — já scaffolded (Upload, CartoonResult,
│   │                             #   Preview3D, Quote, Checkout, OrderTracking, Catalog,
│   │                             #   Library, SystemStates, admin/Operations, admin/Business)
│   ├── components/                # BrandMark + componentes shadcn/domínio a portar do
│   │                             #   Claude Design import (Button, Card, CreditCounter, ...)
│   ├── lib/                      # clients (TanStack Query, API client tipado)
│   └── App.tsx / router
└── (Vitest a adicionar — ver research.md)

apps/api/                         # NestJS modular
├── src/modules/
│   ├── auth/                     # JWT + refresh rotation (Session)
│   ├── users/                    # Conta, CreditLedger/CreditTransaction
│   ├── generation/                # Cartoon/Preview3D/Final3D jobs (BullMQ), flags de "problemático"
│   ├── quotes/                   # Orçamento automático/manual, expiração 7 dias
│   ├── orders/                   # Pedido do Studio, linha do tempo, finalModelUrl
│   ├── payments/                 # Stripe PaymentIntents (pagamento único, integral)
│   ├── store/                    # Catálogo (produtos + URL de marketplace) e ProductClickEvent
│   ├── recall/                   # Campanhas de recall (BullMQ delayed jobs)
│   ├── admin/                    # Endpoints de Operação e Negócio
│   └── analytics/                # Agregações de funil, custo por venda, receita por canal
└── prisma/schema.prisma          # Ver data-model.md para o delta proposto

packages/design-tokens/           # tokens.js — já sincronizado com o Claude Design MCP
packages/shared/                  # DTOs/schemas Zod compartilhados entre web e api
```

**Structure Decision**: Manter a estrutura de monorepo já scaffolded (`apps/web` + `apps/api` + `packages/*`), sem introduzir uma terceira app ou reestruturar diretórios — a Feature 001 é implementada inteiramente dentro dos módulos e páginas já existentes, com as extensões de schema descritas em `data-model.md`.
