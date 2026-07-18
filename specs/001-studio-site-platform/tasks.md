# Tasks: Foundrix — Site + Studio (e-commerce de impressão 3D personalizada)

**Input**: Design documents from `specs/001-studio-site-platform/`
(`plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `spec.md`)

**Tests**: incluídas. O `CLAUDE.md` do projeto e o Princípio VI da
Constituição exigem DTO + `class-validator` e ao menos um teste de
integração (caminho feliz + 1 erro) em toda rota nova — não é uma opção,
é uma regra do projeto.

**Organization**: tarefas agrupadas por user story (P1→P7 de `spec.md`),
para permitir implementação e teste independentes de cada uma.

**Nota de revisão (2026-07-17, rodada 2)**: renumerado a partir de T013
para acomodar a remoção da compra de crédito avulso e a entrada do
mecanismo de precificação ativa (`PricingConfig`) — 2 tasks novas na Phase 3
(US1) e 1 task nova na Phase 8 (US6). Nenhuma task de fase anterior a T013
mudou de posição.

**Nota de revisão (2026-07-18, rodada 3)**: taxa USD→BRL do `PricingConfig`
travada como fixa/manual (`ExchangeRateConfig`, sem API de câmbio externa)
— só mudou o texto de T004 e T027, **nenhum ID de task mudou de posição**
desta vez. **MVP aprovado para `/speckit-implement`: T001–T042 (Setup +
Foundational + User Story 1) — parar em T042 e validar via `quickstart.md`
antes de seguir para as próximas user stories.**

**Status (2026-07-18): T001–T042 implementados e marcados [X].** 18/18
testes e2e passando (`pnpm --filter @foundrix/api test:e2e`), builds de
`apps/api` (`nest build`) e `apps/web` (`tsc -b && vite build`) limpos.
Detalhes, gaps encontrados durante a implementação e instruções de
ambiente: resumo enviado ao usuário nesta rodada. Aguardando validação via
`quickstart.md` antes de seguir para a Phase 4 (User Story 2).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: a user story a que a tarefa pertence (US1..US7); Setup/Foundational/Polish não têm label

---

## Phase 1: Setup

**Purpose**: preencher lacunas de tooling que ainda faltam sobre o scaffold já existente (`docker-compose.yml` e `.env.example` já cobrem Postgres/Redis/Stripe/OpenAI/Meshy/Resend/S3 — nada a fazer ali).

- [X] T001 [P] Adicionar dependências de validação de malha 3D e cliente S3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, lib de processamento de malha) em `apps/api/package.json`
- [X] T002 [P] Configurar Vitest + Testing Library em `apps/web` (`apps/web/vite.config.ts`, `apps/web/package.json`, `apps/web/vitest.setup.ts`) — decisão de `research.md` #9
- [X] T003 [P] Criar esqueleto de seed em `apps/api/prisma/seed.ts`, script `prisma:seed` em `apps/api/package.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: infraestrutura que TODAS as user stories dependem.

**⚠️ CRITICAL**: nenhuma user story começa antes desta fase estar completa.

- [X] T004 Aplicar o delta de `data-model.md` em `apps/api/prisma/schema.prisma`: novo `PricingConfig` (histórico por período de custo operacional, incl. `usdToBrlRateUsed`); novo `ExchangeRateConfig` (taxa USD→BRL fixa/manual, singleton, `@default(5.00)`); `Quote.basePriceBrl`/`operationalCostBrl`/`pricingConfigId`; `CreditLedger` redesenhado como `freeCartoonRemaining`/`freePreview3dRemaining` (sem saldo reabastecível); `CreditTransaction` com `stage` e `reason` limitado a `FREE_GRANT`/`GENERATION_DEBIT` (sem `PURCHASE`); novo `ProductClickEvent`; remover model `StoreOrder`; adicionar `GenerationAttempt.flaggedProblematic/flagReason/approvedBy/approvedAt`; remover `Payment.isPartial`; adicionar `StoreProduct.marketplaceUrl`; adicionar `PrintLibraryItem.material/style/orderId`; renomear `RecallChannel.PUSH` → `IN_APP`
- [X] T005 Gerar e aplicar a migration Prisma para o delta acima (`pnpm --filter @foundrix/api prisma migrate dev`) (depende de T004)
- [X] T006 [P] Implementar estratégia JWT access/refresh com rotação + detecção de reuso em `apps/api/src/modules/auth/` (`auth.service.ts`, `jwt.strategy.ts`, `refresh.guard.ts`) (depende de T005)
- [X] T007 [P] Implementar criação de sessão anônima + job de limpeza por expiração de 24h (BullMQ) em `apps/api/src/modules/auth/` (`anonymous-session.service.ts`, `anonymous-session-cleanup.processor.ts`) (depende de T005)
- [X] T008 [P] Implementar guard de papel (operador/admin) para rotas administrativas em `apps/api/src/modules/admin/roles.guard.ts`
- [X] T009 [P] Configurar filtro global de erros + interceptor de logging em `apps/api/src/main.ts` / `apps/api/src/common/`
- [X] T010 [P] Implementar client de API tipado (fetch + hooks base do TanStack Query) em `apps/web/src/lib/api-client.ts`
- [X] T011 [P] Configurar roteamento com grupos de rota pública/autenticada/admin em `apps/web/src/App.tsx`
- [X] T012 Ligar os 10 módulos de domínio (auth, users, generation, quotes, orders, payments, store, admin, recall, analytics) em `apps/api/src/app.module.ts` com controllers/services vazios prontos para receber as implementações das user stories (depende de T005)

**Checkpoint**: fundação pronta — user stories podem começar.

---

## Phase 3: User Story 1 - Cliente personaliza uma peça do zero até o pagamento (Priority: P1) 🎯 MVP

**Goal**: upload → cartoon → preview 3D → orçamento (base + custo operacional vigente) → pagamento integral → produção/modelo final liberado só pós-pagamento.

**Independent Test**: conta nova completa o fluxo ponta a ponta sozinha (ver `quickstart.md` §2).

### Tests for User Story 1

- [X] T013 [P] [US1] Teste de contrato `POST /generation/cartoon` (1ª geração gratuita) em `apps/api/test/generation-cartoon.e2e-spec.ts`
- [X] T014 [P] [US1] Teste de contrato `POST /generation/preview-3d` (decimado + watermarked, 1ª geração gratuita) em `apps/api/test/generation-preview3d.e2e-spec.ts`
- [X] T015 [P] [US1] Teste de contrato `POST /quotes` (precificação = base + custo operacional vigente) em `apps/api/test/quotes.e2e-spec.ts`
- [X] T016 [P] [US1] Teste de contrato `POST /payments/intent` + `POST /payments/webhook` (sempre integral, idempotente por `stripePaymentId`) em `apps/api/test/payments.e2e-spec.ts`
- [X] T017 [P] [US1] Teste de contrato `POST /generation/final-3d` (403 se `Order` não pago) em `apps/api/test/generation-final3d.e2e-spec.ts`
- [X] T018 [P] [US1] Teste de integração: geração além das duas gratuitas → bloqueio definitivo (403/409), **sem** nenhuma oferta de compra na resposta; navegação do site não bloqueada em `apps/api/test/credit-gate.e2e-spec.ts`
- [X] T019 [P] [US1] Teste de integração: job de recálculo do `PricingConfig` — soma correta de `costUsd` do período ÷ pedidos fechados, e carry-forward do valor anterior quando `closedOrdersCount = 0` em `apps/api/test/pricing-config-job.e2e-spec.ts`

### Implementation for User Story 1

- [X] T020 [P] [US1] Implementar interface `GenerationProvider` + adapter OpenAI (cartoon) em `apps/api/src/modules/generation/providers/cartoon-openai.provider.ts`
- [X] T021 [P] [US1] Implementar adapter Meshy (geração 3D) em `apps/api/src/modules/generation/providers/meshy-3d.provider.ts`
- [X] T022 [US1] **[LEDGER DE CRÉDITO ATÔMICO]** Implementar `CreditLedgerService` — dois contadores de uso único (`freeCartoonRemaining`/`freePreview3dRemaining`), consumidos atomicamente na mesma transação que grava o resultado da geração; **sem** caminho de compra/reposição (FR-002/FR-007/FR-019) em `apps/api/src/modules/users/credit-ledger.service.ts` (depende de T005)
- [X] T023 [US1] Implementar endpoint `POST /generation/cartoon` + DTO (seleção de estilo pré-definido, sem prompt livre) em `apps/api/src/modules/generation/generation.controller.ts` + `cartoon.dto.ts` (depende de T020, T022)
- [X] T024 [US1] **[PROTEÇÃO DO MODELO 3D — decimação/marca d'água]** Implementar processor BullMQ de decimação + marca d'água do preview 3D em `apps/api/src/modules/generation/preview-3d.processor.ts` (depende de T021)
- [X] T025 [US1] Implementar endpoint `POST /generation/preview-3d` + DTO em `apps/api/src/modules/generation/generation.controller.ts` (depende de T024, T022)
- [X] T026 [US1] **[PROTEÇÃO DO MODELO 3D — URL assinada]** Implementar serviço de URL assinada de curta duração para assets 3D, revalidando status de pagamento a cada emissão, em `apps/api/src/modules/generation/signed-asset-url.service.ts` (depende de T005)
- [X] T027 [US1] **[PRECIFICAÇÃO ATIVA]** Implementar `PricingConfigService` — job BullMQ periódico (mensal) que soma `GenerationAttempt.costUsd` de todas as tentativas do período ÷ `Order`s do Studio fechados no mesmo período, lê a taxa fixa/manual em `ExchangeRateConfig.usdToBrlRate` (**sem** chamada a nenhuma API de câmbio externa) e converte USD→BRL, gravando uma **nova linha** de `PricingConfig` (nunca sobrescreve) com `usdToBrlRateUsed` copiado da taxa lida; aplica carry-forward do valor vigente anterior quando `closedOrdersCount = 0` em `apps/api/src/modules/quotes/pricing-config.service.ts` + `pricing-config-recalc.processor.ts` (depende de T005)
- [X] T028 [US1] Implementar `QuoteService` — precificação automática = `basePriceBrl` (tamanho/material/complexidade) + `operationalCostBrl` (copiado do `PricingConfig` vigente, `0` se nenhum existir ainda) + `expiresAt` em 7 dias em `apps/api/src/modules/quotes/quotes.service.ts` (depende de T027)
- [X] T029 [US1] Implementar endpoint `POST /quotes` + DTO — resposta expõe `basePriceBrl`/`operationalCostBrl`/`priceBrl` agregados para o breakdown do cliente, nunca o custo de geração por tentativa individual (FR-024) em `apps/api/src/modules/quotes/quotes.controller.ts` (depende de T028)
- [X] T030 [US1] Implementar `OrdersService` — criação de `Order` a partir de um `Quote` válido em `apps/api/src/modules/orders/orders.service.ts`
- [X] T031 [US1] Implementar endpoint `POST /orders` + DTO em `apps/api/src/modules/orders/orders.controller.ts` (depende de T030)
- [X] T032 [US1] Implementar `PaymentsService` — Stripe PaymentIntent pelo valor **integral** do orçamento, sem opção parcial, em `apps/api/src/modules/payments/payments.service.ts`
- [X] T033 [US1] Implementar endpoint `POST /payments/intent` em `apps/api/src/modules/payments/payments.controller.ts` (depende de T032)
- [X] T034 [US1] **[PROTEÇÃO DO MODELO 3D — gate de pagamento]** Implementar handler do webhook Stripe — validação de assinatura + idempotência por `stripePaymentId`; ao confirmar, libera o `Order` para a fila de produção (nunca antes) em `apps/api/src/modules/payments/stripe-webhook.controller.ts` (depende de T032)
- [X] T035 [US1] **[PROTEÇÃO DO MODELO 3D — liberação do modelo final]** Implementar endpoint `POST /generation/final-3d` — só aceito com pagamento confirmado (403 caso contrário) em `apps/api/src/modules/generation/generation.controller.ts` (depende de T034, T021, T022)
- [X] T036 [US1] Implementar checagens de validade de malha (não-manifold + espessura mínima de parede) chamadas pelo job `final-3d`, setando `flaggedProblematic`/`flagReason` (FR-016) em `apps/api/src/modules/generation/mesh-validation.service.ts` (depende de T001, T035)
- [X] T037 [P] [US1] Frontend: página Upload — foto + seletor de estilo pré-definido em `apps/web/src/pages/Upload.tsx` (depende de T010, T023)
- [X] T038 [P] [US1] Frontend: página CartoonResult — resultado + aviso de geração gratuita usada em `apps/web/src/pages/CartoonResult.tsx` (depende de T023)
- [X] T039 [P] [US1] Frontend: página Preview3D — viewer interativo decimado/watermarked via react-three-fiber, sem nenhuma affordance de download em `apps/web/src/pages/Preview3D.tsx` (depende de T025, T026)
- [X] T040 [P] [US1] Frontend: página Quote — orçamento com breakdown agregado (preço base + "custo operacional", nunca detalhado por geração/IA), formato `R$ 0.000,00` em `apps/web/src/pages/Quote.tsx` (depende de T029)
- [X] T041 [P] [US1] Frontend: página Checkout — pagamento único e integral via Stripe, sem opção de valor parcial em `apps/web/src/pages/Checkout.tsx` (depende de T033)
- [X] T042 [US1] Frontend: componente de bloqueio de geração — exibido quando as duas gerações gratuitas já foram usadas, deixando claro que não há compra de crédito avulso disponível (o cliente segue com a última tentativa aprovada ou abandona) em `apps/web/src/components/GenerationBlockedNotice.tsx` (depende de T022, T037, T038)

**Checkpoint**: User Story 1 funcional e testável de forma independente.

---

## Phase 4: User Story 2 - Cliente acompanha o andamento do próprio pedido personalizado (Priority: P2)

**Goal**: linha do tempo de status do pedido do Studio + notificação a cada mudança.

**Independent Test**: pedido semeado manualmente em qualquer status mostra a linha do tempo correta e dispara notificação na mudança (ver `quickstart.md`).

### Tests for User Story 2

- [ ] T043 [P] [US2] Teste de contrato `GET /orders/:id/timeline` em `apps/api/test/order-timeline.e2e-spec.ts`

### Implementation for User Story 2

- [ ] T044 [US2] Implementar `OrderTimelineService` — histórico de status + gatilho de notificação em `apps/api/src/modules/orders/order-timeline.service.ts` (depende de T030)
- [ ] T045 [US2] Implementar endpoint `GET /orders/:id/timeline` em `apps/api/src/modules/orders/orders.controller.ts` (depende de T044)
- [ ] T046 [US2] Implementar disparo de notificação na mudança de status (e-mail via Resend + in-app) em `apps/api/src/modules/orders/order-notification.processor.ts` (depende de T044)
- [ ] T047 [P] [US2] Frontend: página OrderTracking — UI de linha do tempo em `apps/web/src/pages/OrderTracking.tsx` (depende de T045)

**Checkpoint**: User Stories 1 e 2 funcionais de forma independente.

---

## Phase 5: User Story 3 - Cliente é direcionado ao marketplace para comprar um produto pronto do catálogo (Priority: P3)

**Goal**: catálogo exibido no Site sem carrinho/checkout interno; CTA de compra redireciona para o anúncio na Shopee.

**Independent Test**: navegar o catálogo e clicar no CTA de compra de um item, verificando que a URL correta abre em nova aba sem criar carrinho/checkout/pedido interno.

### Tests for User Story 3

- [ ] T048 [P] [US3] Teste de contrato `GET /store/products` (+ `:id`) em `apps/api/test/store-products.e2e-spec.ts`
- [ ] T049 [P] [US3] Teste de contrato `POST /store/products/:id/click` — grava `ProductClickEvent`, nunca bloqueia/atrasa o fluxo do chamador em `apps/api/test/store-click.e2e-spec.ts`

### Implementation for User Story 3

- [ ] T050 [P] [US3] Implementar `StoreProductsService` — listagem/detalhe com `marketplaceUrl`, estoque puramente informativo em `apps/api/src/modules/store/store-products.service.ts`
- [ ] T051 [P] [US3] Implementar endpoints `GET /store/products`, `GET /store/products/:id` em `apps/api/src/modules/store/store.controller.ts` (depende de T050)
- [ ] T052 [US3] **[REGISTRO DE CLIQUE DO CATÁLOGO — ProductClickEvent]** Implementar `ProductClickService` (grava produto/timestamp/conta-ou-sessão opcional) + endpoint `POST /store/products/:id/click`, aceitando clique anônimo, em `apps/api/src/modules/store/product-click.service.ts` + `store.controller.ts` (depende de T004, T005)
- [ ] T053 [P] [US3] Frontend: página Catalog — grid de produtos sem nenhuma affordance de carrinho; CTA de compra dispara o registro de clique (fire-and-forget) e SEMPRE abre `marketplaceUrl` em nova aba, mesmo se o registro falhar, em `apps/web/src/pages/Catalog.tsx` (depende de T051, T052)

**Checkpoint**: User Stories 1, 2 e 3 funcionais de forma independente.

---

## Phase 6: User Story 4 - Recall automático recupera clientes que abandonaram o fluxo do Studio (Priority: P4)

**Goal**: recall em 1h/24h/72h/7 dias após abandono pós-preview-3D, até conversão ou expiração.

**Independent Test**: `Quote` parado em "preview 3D visto, sem pagamento" dispara os recalls nos intervalos corretos e cancela os pendentes na conversão/expiração.

### Tests for User Story 4

- [ ] T054 [P] [US4] Teste de integração: agenda de recall dispara em 1h/24h/72h/7d e cancela em conversão/expiração em `apps/api/test/recall-schedule.e2e-spec.ts`

### Implementation for User Story 4

- [ ] T055 [US4] Implementar `RecallSchedulerService` — agenda os 4 jobs BullMQ com delay ao detectar abandono (preview 3D visto, sem `Order`) em `apps/api/src/modules/recall/recall-scheduler.service.ts` (depende de T024)
- [ ] T056 [US4] Implementar processor de disparo do recall — checa conversão/expiração antes de enviar, cancela os subsequentes em `apps/api/src/modules/recall/recall-dispatch.processor.ts` (depende de T055)
- [ ] T057 [US4] Implementar endpoint `GET /recall/:quoteId/reopen` (token assinado) — reabre `Quote` expirado para pagamento direto em `apps/api/src/modules/recall/recall.controller.ts` (depende de T028)
- [ ] T058 [P] [US4] Template de e-mail de recall (Resend) em `apps/api/src/modules/recall/templates/recall-email.template.ts` (depende de T056)

**Checkpoint**: User Stories 1-4 funcionais de forma independente.

---

## Phase 7: User Story 5 - Operador gerencia a produção do Studio e aprova modelos problemáticos (Priority: P5)

**Goal**: painel Operação (desktop) — fila de produção, aprovação manual de modelo flagged, disponibilidade do catálogo.

**Independent Test**: fila de produção populada com dados de teste; operador visualiza, filtra e aprova/rejeita um modelo flagged.

### Tests for User Story 5

- [ ] T059 [P] [US5] Teste de contrato `GET /admin/operations/production-queue` em `apps/api/test/admin-production-queue.e2e-spec.ts`
- [ ] T060 [P] [US5] Teste de contrato `POST /admin/operations/generation/:id/approve|reject` em `apps/api/test/admin-approve-model.e2e-spec.ts`

### Implementation for User Story 5

- [ ] T061 [US5] Implementar consulta de fila de produção (Order por status + GenerationAttempt na etapa FINAL_3D, incl. flagged) — sem model dedicado, conforme `data-model.md` — em `apps/api/src/modules/admin/production-queue.service.ts` (depende de T036)
- [ ] T062 [US5] Implementar endpoint `GET /admin/operations/production-queue` (role-guarded) em `apps/api/src/modules/admin/admin-operations.controller.ts` (depende de T061, T008)
- [ ] T063 [US5] Implementar endpoints de aprovação/rejeição de `GenerationAttempt` flagged (grava `approvedBy`/`approvedAt`) em `apps/api/src/modules/admin/admin-operations.controller.ts` (depende de T062)
- [ ] T064 [US5] Implementar endpoints de gestão de disponibilidade do catálogo (`GET`/`PATCH /admin/operations/catalog`) em `apps/api/src/modules/admin/admin-operations.controller.ts` (depende de T050)
- [ ] T065 [P] [US5] Frontend: página `admin/Operations` — fila de produção, UI de aprovar/rejeitar, editor de disponibilidade do catálogo em `apps/web/src/pages/admin/Operations.tsx` (depende de T062, T063, T064)

**Checkpoint**: User Stories 1-5 funcionais de forma independente.

---

## Phase 8: User Story 6 - Administrador de negócio enxerga funil, custo e efetividade em um painel único (Priority: P6)

**Goal**: painel Negócio (desktop) — funil, custo por venda (vigente + histórico via `PricingConfig`), efetividade de recall, receita por canal (Studio × catálogo, nunca somados), consumo de créditos.

**Independent Test**: histórico de pedidos fechados/abandonados/reconvertidos calcula corretamente conversão, custo por venda e efetividade de recall.

### Tests for User Story 6

- [ ] T066 [P] [US6] Teste de contrato `GET /admin/business/funnel|cost-per-sale|revenue-by-channel|credit-usage` — verifica que `cost-per-sale` sempre distingue o registro **vigente** da série histórica de `PricingConfig`, e que `revenue-by-channel` NUNCA soma cliques do catálogo como receita confirmada em `apps/api/test/admin-business.e2e-spec.ts`

### Implementation for User Story 6

- [ ] T067 [US6] Implementar `FunnelMetricsService` — conversão por etapa do funil do Studio em `apps/api/src/modules/analytics/funnel-metrics.service.ts` (depende de T004, T005)
- [ ] T068 [US6] **[PRECIFICAÇÃO ATIVA — painel]** Implementar `CostPerSaleService` — lê `PricingConfig` e expõe o registro **vigente** (o mesmo valor aplicado a `Quote` novos agora) separado da série histórica por período, para o painel de Negócio em `apps/api/src/modules/analytics/cost-per-sale.service.ts` (depende de T027)
- [ ] T069 [US6] Implementar `RecallEffectivenessService` em `apps/api/src/modules/analytics/recall-effectiveness.service.ts` (depende de T056)
- [ ] T070 [US6] Implementar `RevenueByChannelService` — receita confirmada do Studio (Stripe) segregada dos cliques do catálogo (nunca somados) em `apps/api/src/modules/analytics/revenue-by-channel.service.ts` (depende de T052, T034)
- [ ] T071 [US6] Implementar `CreditUsageService` — consumo por usuário/período a partir de `CreditTransaction` em `apps/api/src/modules/analytics/credit-usage.service.ts` (depende de T022)
- [ ] T072 [US6] Implementar endpoints `GET /admin/business/*` + `GET /admin/recall/effectiveness` (role-guarded) em `apps/api/src/modules/admin/admin-business.controller.ts` (depende de T067, T068, T069, T070, T071, T008)
- [ ] T073 [P] [US6] Frontend: página `admin/Business` — funil, custo/venda com destaque para o valor **vigente** vs. série histórica, efetividade de recall, receita por canal (segmentada), consumo de créditos em `apps/web/src/pages/admin/Business.tsx` (depende de T072)

**Checkpoint**: User Stories 1-6 funcionais de forma independente.

---

## Phase 9: User Story 7 - Cliente navega a biblioteca de peças já impressas (Priority: P7)

**Goal**: biblioteca navegável com filtros de categoria/material/estilo.

**Independent Test**: biblioteca populada com peças de exemplo; filtros retornam os resultados esperados isoladamente.

### Tests for User Story 7

- [ ] T074 [P] [US7] Teste de contrato `GET /library` (+ filtros) em `apps/api/test/library.e2e-spec.ts`

### Implementation for User Story 7

- [ ] T075 [US7] Implementar `LibraryService` — filtrável por categoria/material/estilo, só peças de pedidos concluídos/produção avançada em `apps/api/src/modules/store/library.service.ts` (depende de T004, T005)
- [ ] T076 [US7] Implementar endpoints `GET /library`, `GET /library/:id` em `apps/api/src/modules/store/library.controller.ts` (depende de T075)
- [ ] T077 [P] [US7] Frontend: página Library — grid filtrável, sem exposição de identidade do cliente original em `apps/web/src/pages/Library.tsx` (depende de T076)

**Checkpoint**: todas as 7 user stories funcionais de forma independente.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [ ] T078 [P] Implementar job de apagamento da foto original em 30 dias pós-conclusão do pedido (FR-022) em `apps/api/src/modules/generation/photo-retention.processor.ts`
- [ ] T079 [P] Página SystemStates — estados vazio/erro/carregamento conforme `design-reference/*.dc.html` em `apps/web/src/pages/SystemStates.tsx`
- [ ] T080 [P] Popular seed com `StoreProduct`/`PrintLibraryItem`/`GenerationAttempt`/`PricingConfig` de demonstração em `apps/api/prisma/seed.ts` (depende de T003, T005)
- [ ] T081 Rodar a validação manual completa de `quickstart.md` (Studio ponta a ponta, catálogo→marketplace, painel admin, auditoria SC-003)
- [ ] T082 Auditoria de segurança: confirmar que nenhum asset 3D de produção é acessível sem URL assinada + pagamento confirmado (SC-003)
- [ ] T083 Atualizar `docs/setup-desenvolvimento.md` se algum comando/variável de ambiente mudou durante a implementação

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências — pode começar imediatamente.
- **Foundational (Phase 2)**: depende de Setup — bloqueia todas as user stories.
- **User Stories (Phase 3-9)**: todas dependem da Foundational completa.
  - US1 (P1): sem dependência de outra story. Inclui o job de `PricingConfig` (T027), que também alimenta US6.
  - US2 (P2): depende indiretamente de US1 (precisa de um `Order` existente — pode ser semeado manualmente para teste isolado).
  - US3 (P3): sem dependência de outra story.
  - US4 (P4): depende indiretamente de US1 (precisa do preview 3D e do `Quote` existirem).
  - US5 (P5): depende indiretamente de US1 (fila de produção lê `Order`/`GenerationAttempt`).
  - US6 (P6): depende indiretamente de US1 (T068 lê o mesmo `PricingConfig` que T027 escreve) e US4 (funil e efetividade de recall precisam de dados históricos) e de US3 (receita por canal precisa de `ProductClickEvent`).
  - US7 (P7): sem dependência de outra story (pode rodar com dados de seed, sem depender de pedidos reais do Studio).
- **Polish (Phase 10)**: depende de todas as user stories desejadas estarem completas.

### Parallel Opportunities

- Todas as tarefas `[P]` de Setup e Foundational podem rodar em paralelo entre si.
- Uma vez a Foundational completa, US1, US3 e US7 podem começar em paralelo imediatamente (sem dependência indireta de outra story); US2, US4, US5, US6 podem começar em paralelo também, mas seus testes de integração ponta a ponta só fazem sentido depois que US1 existir (podem usar dados semeados manualmente até lá).
- Dentro de cada story, todas as tarefas de teste `[P]` rodam em paralelo entre si; frontend `[P]` e backend de outra story `[P]` também.

---

## Parallel Example: User Story 1

```bash
# Testes de contrato de US1 em paralelo:
Task: "Contract test POST /generation/cartoon em apps/api/test/generation-cartoon.e2e-spec.ts"
Task: "Contract test POST /generation/preview-3d em apps/api/test/generation-preview3d.e2e-spec.ts"
Task: "Contract test POST /quotes em apps/api/test/quotes.e2e-spec.ts"
Task: "Contract test POST /payments/intent + webhook em apps/api/test/payments.e2e-spec.ts"
Task: "Contract test POST /generation/final-3d em apps/api/test/generation-final3d.e2e-spec.ts"
Task: "Teste do job de recálculo do PricingConfig em apps/api/test/pricing-config-job.e2e-spec.ts"

# Providers de geração em paralelo (arquivos diferentes):
Task: "Adapter OpenAI (cartoon) em apps/api/src/modules/generation/providers/cartoon-openai.provider.ts"
Task: "Adapter Meshy (3D) em apps/api/src/modules/generation/providers/meshy-3d.provider.ts"

# Frontend de US1 em paralelo (páginas diferentes):
Task: "Upload page em apps/web/src/pages/Upload.tsx"
Task: "CartoonResult page em apps/web/src/pages/CartoonResult.tsx"
Task: "Quote page em apps/web/src/pages/Quote.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 apenas)

1. Completar Phase 1 (Setup) + Phase 2 (Foundational — bloqueante).
2. Completar Phase 3 (User Story 1) — inclui o job de `PricingConfig`, sem o qual o orçamento automático não tem como somar o componente de custo operacional (cai em `0` no primeiro período, conforme FR-024/edge case do spec).
3. **PARAR E VALIDAR**: rodar `quickstart.md` §2 e §5 (fluxo Studio + auditoria SC-003) independentemente.
4. Deploy/demo se pronto.

### Incremental Delivery

1. Setup + Foundational → fundação pronta.
2. US1 → validar independentemente → MVP.
3. US3 e US7 podem entrar em paralelo com US1 (sem dependência) assim que a Foundational estiver pronta.
4. US2, US4 → entram depois que US1 existir de fato (ou com dados semeados).
5. US5, US6 → entram depois, já que dependem de dados de US1/US3/US4 para ter conteúdo significativo (US6 em particular depende do `PricingConfig` de US1 já ter ao menos uma linha).
6. Cada story soma valor sem quebrar as anteriores.

---

## Notes

- `[P]` = arquivos diferentes, sem dependência pendente.
- Label `[Story]` mapeia a tarefa à user story correspondente para rastreabilidade.
- Itens marcados como tarefas de primeira classe (não escondidos dentro de outra tarefa maior), com tag literal no texto:
  - **Ledger de crédito atômico**: T022 (redesenhado nesta rodada — dois contadores de uso único, sem compra/reposição).
  - **Proteção do modelo 3D**: T024 (decimação/marca d'água), T026 (URL assinada), T034 (gate de pagamento no webhook), T035 (liberação do modelo final).
  - **Registro de clique do catálogo**: T052 (`ProductClickEvent`).
  - **Precificação ativa** *(novidade desta rodada, também tratada como tarefa de primeira classe por pedido do usuário)*: T027 (job periódico que calcula e persiste o `PricingConfig`, consumido por US1) e T068 (leitura do vigente + histórico para o painel de Negócio, US6).
- Verificar que os testes falham antes de implementar.
- Commit após cada tarefa ou grupo lógico.
- Parar em qualquer checkpoint para validar a story isoladamente.
