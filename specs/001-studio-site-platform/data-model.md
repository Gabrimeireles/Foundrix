# Phase 1 Data Model: Foundrix — Site + Studio

Este documento descreve o delta proposto sobre o schema Prisma já existente
(`apps/api/prisma/schema.prisma`), derivado dos requisitos funcionais do
spec e das correções aplicadas ao longo das rodadas de revisão (sem sinal no
Studio; catálogo sem checkout interno; sem compra de crédito avulso — custo
das gerações gratuitas absorvido no preço via componente de custo
operacional; e-mail capturado antes do preview 3D, não só no checkout —
FR-025). Este documento já reflete o schema efetivamente implementado
(`/speckit-implement` rodou para Setup + Foundational + User Story 1).

## Entidades inalteradas

- **Session** — sem mudanças (rotação + detecção de reuso já modelada).
- **Order** — sem mudanças de campo; `finalModelUrl` continua só preenchido pós-pagamento (FR-008).
- **RecallEvent** — sem mudanças de campo.

## Entidades modificadas

### User

FR-025 — `passwordHash` vira opcional: `null` representa um **lead**
(e-mail capturado antes do preview 3D, sem senha ainda); deixa de ser nulo
quando o checkout completa o cadastro na MESMA linha (nunca um registro
novo). Também ganha `role` (`UserRole`: `CUSTOMER`/`OPERATOR`/`ADMIN`),
necessário pro guard do painel admin (fora do MVP desta rodada, mas
infraestrutura Foundational).

| Campo | Tipo | Notas |
|---|---|---|
| `passwordHash` | `String?` | `null` = lead; setado = conta completa |
| `role` | `UserRole @default(CUSTOMER)` | |

### Quote

Adiciona os campos que sustentam o novo componente de custo operacional no
preço automático (FR-004/FR-024):

| Campo | Tipo | Notas |
|---|---|---|
| `basePriceBrl` | `Decimal @db.Decimal(10, 2)` | componente de tamanho/material/complexidade, calculado como hoje |
| `operationalCostBrl` | `Decimal @db.Decimal(10, 2)` | componente de custo operacional, copiado do `PricingConfig` vigente no momento do cálculo (nova entidade abaixo) |
| `pricingConfigId` | `String?` (FK `PricingConfig.id`) | qual configuração de precificação foi usada — preserva o valor histórico usado neste orçamento específico mesmo que o vigente mude depois |

`priceBrl` (já existente) permanece como o total (`basePriceBrl +
operationalCostBrl`) — é o valor exibido como cobrança final; o frontend usa
`basePriceBrl`/`operationalCostBrl` só para o breakdown agregado (FR-024),
nunca detalhando custo de geração por tentativa individual.

### GenerationAttempt

Adiciona os campos necessários para FR-016 (aprovação manual de modelo
problemático):

| Campo | Tipo | Notas |
|---|---|---|
| `flaggedProblematic` | `Boolean @default(false)` | setado pelo job `FINAL_3D` quando qualquer condição do FR-016 ocorre |
| `flagReason` | `String?` | texto curto: qual condição disparou a flag (falha do provider / malha não-manifold / espessura abaixo do mínimo) |
| `approvedBy` | `String?` (FK `User.id`, operador) | preenchido quando um operador aprova manualmente um modelo flagged |
| `approvedAt` | `DateTime?` | |

**Regra de negócio**: enquanto `flaggedProblematic = true` e `approvedBy` for
nulo, o `Order` correspondente não avança para a etapa de produção física.

### Payment

**Remove** o campo `isPartial` — não existe mais pagamento parcial no
Studio (correção 1 desta rodada). `amountBrl` passa a ser sempre igual a
`Quote.priceBrl`. Demais campos inalterados (`stripePaymentId` continua
`@unique`, usado para idempotência do webhook — ver `research.md` #7).

### StoreProduct

Adiciona o campo que sustenta o redirecionamento a marketplace (correção 2):

| Campo | Tipo | Notas |
|---|---|---|
| `marketplaceUrl` | `String` (obrigatório) | URL do anúncio externo (Shopee hoje, outros marketplaces no futuro) |

`stock` é mantido, mas passa a ser **puramente informativo/de
disponibilidade** — nenhuma reserva ou débito automático ocorre a partir
dele, já que a venda em si não passa pela Foundrix.

### PrintLibraryItem

Adiciona os campos que sustentam os filtros exigidos por FR-011:

| Campo | Tipo | Notas |
|---|---|---|
| `material` | `String?` | filtro de material |
| `style` | `String?` | filtro de estilo |
| `orderId` | `String?` (FK `Order.id`) | opcional — quando a peça vem de um pedido real do Studio, deve referenciar apenas pedidos concluídos/entregues ou em produção avançada (nunca abertos/abandonados), conforme a suposição registrada no spec |

`category` já existe no schema e continua servindo o terceiro filtro.

### RecallChannel (enum)

Renomeia `PUSH` para `IN_APP`, para refletir com precisão a suposição
registrada no spec ("e-mail obrigatório + notificação in-app como
complemento"):

```
enum RecallChannel {
  EMAIL
  IN_APP
}
```

## Entidades novas

### CreditLedger

**Revisado nesta rodada**: não existe mais um saldo genérico/reabastecível
— a plataforma não vende crédito avulso, então não há o que "comprar" para
aumentar o saldo. O ledger controla apenas as duas gerações gratuitas
únicas por conta (ver `research.md` #5). **Ajuste feito durante a
implementação**: `userId` e `sessionKey` são opcionais (exatamente um dos
dois setado, nunca os dois) — o cartoon continua 100% anônimo (FR-001),
então o ledger da 1ª geração gratuita nasce preso a um `sessionKey`, não a
um `userId`; ele é migrado (mesma linha, `UPDATE`, não um registro novo)
pra `userId` quando o e-mail é capturado antes do preview 3D (FR-025) —
sem isso, capturar o e-mail concederia um cartoon grátis duplicado pra
quem já tinha usado o anônimo.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id` | |
| `userId` | `String? @unique` (FK `User.id`) | setado após captura de e-mail/registro |
| `sessionKey` | `String? @unique` | setado enquanto ainda é só sessão anônima (cartoon) |
| `freeCartoonRemaining` | `Int @default(1)` | 1 → 0, nunca incrementado |
| `freePreview3dRemaining` | `Int @default(1)` | 1 → 0, nunca incrementado |
| `updatedAt` | `DateTime @updatedAt` | |

**Regra de negócio**: uma nova geração de cartoon só é aceita se
`freeCartoonRemaining = 1` (idem para preview 3D); ao consumir, o campo
correspondente vai atomicamente para `0` na mesma transação que grava o
`GenerationAttempt`. Quando ambos os campos chegam a `0`, qualquer geração
adicional é rejeitada (FR-019) — não existe caminho de pagamento para
restaurar o saldo.

### CreditTransaction

Log append-only de cada concessão/débito, para auditoria e para o painel de
Negócio (consumo de créditos por usuário). Mesmo ajuste de `userId`
opcional + `sessionKey` do `CreditLedger` acima, pelo mesmo motivo.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id` | |
| `userId` | `String?` (FK `User.id`) | nulo para transação ainda anônima |
| `sessionKey` | `String?` | preenchido quando `userId` for nulo |
| `stage` | `enum GenerationStage` | `CARTOON` ou `PREVIEW_3D` — a qual das duas gerações gratuitas esta transação se refere |
| `reason` | `enum CreditTransactionReason` | `FREE_GRANT` (concessão inicial) ou `GENERATION_DEBIT` (consumo) — **sem `PURCHASE`**: não existe compra de crédito na plataforma |
| `generationAttemptId` | `String?` (FK `GenerationAttempt.id`) | preenchido quando `reason = GENERATION_DEBIT` |
| `createdAt` | `DateTime @default(now())` | |

**Invariante**: todo débito de crédito (FR-002/FR-019) e o registro do
resultado da geração (FR-007) MUST acontecer na mesma transação de banco —
nunca uma sem a outra, mesmo em falha do provider externo.

### PricingConfig *(entidade nova desta rodada)*

Histórico por período do custo operacional médio por venda fechada — o
mecanismo que transforma essa métrica de relatório passivo em insumo ativo
de precificação (FR-023).

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id` | |
| `periodStart` | `DateTime` | início do período (ex. 1º dia do mês) |
| `periodEnd` | `DateTime` | fim do período |
| `totalGenerationCostUsd` | `Decimal @db.Decimal(12, 4)` | soma de `GenerationAttempt.costUsd` de **todas** as tentativas no período, fechadas ou não |
| `closedOrdersCount` | `Int` | número de `Order` do Studio fechados (pagos) no mesmo período |
| `avgCostPerSaleUsd` | `Decimal @db.Decimal(10, 4)` | `totalGenerationCostUsd / closedOrdersCount`; se `closedOrdersCount = 0`, este registro repete o `avgCostPerSaleUsd` do período vigente anterior (carry-forward, ver Edge Cases do spec) em vez de dividir por zero |
| `usdToBrlRateUsed` | `Decimal @db.Decimal(10, 4)` | cópia de `ExchangeRateConfig.usdToBrlRate` **no momento deste cálculo** — preserva a taxa efetivamente usada mesmo que o valor manual mude depois (ver entidade `ExchangeRateConfig` abaixo) |
| `avgCostPerSaleBrl` | `Decimal @db.Decimal(10, 2)` | `avgCostPerSaleUsd * usdToBrlRateUsed` — é este valor que é copiado para `Quote.operationalCostBrl` |
| `computedAt` | `DateTime @default(now())` | quando o job rodou |

**Regra de negócio**: o registro mais recente por `computedAt` é o
**vigente** — aplicado a todo `Quote` calculado a partir de então, até o
próximo job rodar. Nenhum valor é sobrescrito; cada execução do job cria uma
nova linha, preservando a série histórica mês a mês para o painel de
Negócio.

### ExchangeRateConfig *(entidade nova desta rodada)*

Taxa de câmbio USD→BRL usada pelo job de `PricingConfig`. **Fixa e manual**
para v1 — confirmado pelo usuário: nada de cotação em tempo real via API de
câmbio de terceiro.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id` | linha única (singleton) — não é um histórico como `PricingConfig` |
| `usdToBrlRate` | `Decimal @db.Decimal(10, 4) @default(5.00)` | valor de partida razoável para nunca ficar sem taxa configurada; atualizado manualmente pelo dono do negócio de vez em quando |
| `updatedAt` | `DateTime @updatedAt` | |

**Regra de negócio**: o job de `PricingConfig` lê sempre a linha única desta
tabela (upsert, nunca múltiplas linhas) no momento do cálculo, e grava uma
cópia do valor lido em `PricingConfig.usdToBrlRateUsed` daquele período — a
tabela em si não guarda histórico, quem guarda é o `PricingConfig` de cada
período. Uma interface de edição (endpoint admin) fica fora do escopo do
MVP (Setup + Foundational + User Story 1) — nesta fase o valor é ajustado
diretamente no banco (seed/migration); um endpoint para o operador editar
esse valor pode entrar quando o painel Operação (User Story 5) ou Negócio
(User Story 6) forem implementados de fato.

### ProductClickEvent

Substitui `StoreOrder` (reavaliação explicitamente pedida pelo usuário —
ver correção 2). Representa **interesse**, nunca uma venda confirmada.

| Campo | Tipo | Notas |
|---|---|---|
| `id` | `String @id` | |
| `storeProductId` | `String` (FK `StoreProduct.id`) | |
| `userId` | `String?` (FK `User.id`) | nulo para clique anônimo |
| `sessionKey` | `String?` | mesma convenção de sessão anônima usada em `GenerationAttempt` |
| `createdAt` | `DateTime @default(now())` | |

Sem `status`, sem `totalBrl`, sem relação com `Payment` — nenhuma dessas
propriedades faz sentido para um clique que apenas redireciona ao
marketplace externo.

## Removido

- **StoreOrder** (model inteiro) — removido, substituído por
  `ProductClickEvent` acima. Nenhum outro model referencia `StoreOrder`
  hoje, então a remoção não tem efeito cascata além de ajustar a relação em
  `User`.

## Retenção de dados (FR-022) — sem novo model

Não é necessário um novo model: um job BullMQ agendado (delay de 30 dias a
partir de `Order.createdAt` quando o pedido conclui) limpa
`GenerationAttempt.inputUrl` (a foto original) mantendo `outputUrl` (a
versão cartoon aprovada) intacto. Documentado aqui como decisão de dados,
não como entidade nova.

## Fila de produção (User Story 5) — sem novo model

Decidido **não** criar um `ProductionQueueItem` dedicado: a fila de
produção do painel Operação é uma consulta sobre `Order` (status) +
`GenerationAttempt` (etapa `FINAL_3D`, incluindo os `flaggedProblematic`
pendentes de aprovação). Um model dedicado seria uma duplicação do mesmo
dado já modelado — mantém o schema simples, conforme a diretriz do projeto
de evitar abstração além do necessário.
