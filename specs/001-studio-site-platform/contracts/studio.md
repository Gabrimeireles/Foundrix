# Contract: Studio (auth progressiva, geração, orçamento, pedido, pagamento)

Módulos: `auth` (captura de e-mail/complete-registration), `generation`,
`quotes`, `orders`, `payments`. Cobre User Story 1 (P1) e User Story 2 (P2).

## Auth progressiva (`auth`)

Gate revisado — não é mais "conta completa só no checkout". O e-mail é
capturado **antes do preview 3D** (a etapa cara, Meshy), viabilizando
recall (Feature 4) pra quem abandona depois disso; a senha só é pedida no
checkout, sobre a MESMA conta.

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/auth/anonymous-session` | pública | Sessão anônima do Studio (FR-018) — usada só até o cartoon. |
| `POST` | `/auth/capture-email` | conta ou sessão anônima | Cria (ou reaproveita) um `User` **lead** (`passwordHash = null`) pelo e-mail informado — sem senha. Se o `sessionKey` do actor já tiver um `CreditLedger`/tentativas de geração (do cartoon anônimo), migra pra este usuário (nunca concede um 2º cartoon grátis pra mesma pessoa nem deixa órfão). Se o e-mail já pertence a uma conta **com senha**, rejeita (409) — nunca autentica silenciosamente uma conta alheia só pelo e-mail. Emite o mesmo par de tokens de login/register. |
| `POST` | `/auth/complete-registration` | conta (JWT, qualquer estado) | Checkout: define a senha da conta **já autenticada** (a mesma do `capture-email`) — não recebe e-mail no corpo, não cria registro novo. 409 se a conta já tem senha. |
| `POST` | `/auth/register` | pública | Cadastro completo do zero (e-mail + senha) — continua existindo para quem chega direto sem passar pelo Studio. |
| `POST` | `/auth/login` | pública | Requer senha definida — contas lead (sem senha) não conseguem logar até completar o cadastro. |
| `POST` | `/auth/refresh` | cookie de refresh | Também retorna `user` (id/role/hasPassword) — usado pelo frontend pra reidratar sessão ao montar, já que o access token só vive em memória. |

## Geração (`generation`)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/generation/cartoon` | conta ou sessão anônima | Envia foto + estilo pré-definido (FR-001). Só aceito se `CreditLedger.freeCartoonRemaining = 1` (FR-002) — não existe caminho pago; consumo do contador e resultado gravados na mesma transação (FR-007), mesmo em falha do provider. Retorna 403/409 se já usado (FR-019, sem oferta de compra). Continua 100% anônimo. |
| `GET` | `/generation/:id` | dono do recurso | Status/preview da tentativa. Aceita conta ou sessão anônima (cobre tanto cartoon anônimo quanto preview/final autenticados). |
| `POST` | `/generation/preview-3d` | **conta obrigatória** (ao menos lead) | A partir de um `GenerationAttempt` de cartoon aprovado, gera preview 3D decimado + watermarked (FR-003); mesma regra de `freePreview3dRemaining` — sem caminho pago. **Revisado**: não aceita mais sessão anônima — exige e-mail já capturado via `/auth/capture-email` (401 caso contrário), já que esta é a etapa mais cara e a que precisa de e-mail pro recall. |
| `POST` | `/generation/final-3d` | conta (pedido pago) | **Só é aceito se o `Order` correspondente tiver pagamento confirmado (FR-008)** — retorna 403 caso contrário. Roda as checagens de FR-016 e seta `flaggedProblematic`/`flagReason` quando aplicável. |

## Orçamento (`quotes`)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/quotes` | conta ou sessão anônima | Gera orçamento automático a partir de um preview 3D: `priceBrl` = `basePriceBrl` (tamanho/material/complexidade) + `operationalCostBrl` (custo operacional vigente, copiado do `PricingConfig` mais recente — FR-004/FR-023/FR-024). Resposta inclui os dois componentes agregados para o breakdown do cliente, nunca detalhando custo de geração por tentativa. `expiresAt` = +7 dias corridos (FR-006). |
| `POST` | `/quotes/manual` | operador (admin) | Cria orçamento manual para pedido customizado (FR-005), mesma validade/reabertura. |
| `GET` | `/quotes/:id` | dono do recurso ou via link de recall | Se expirado, só reabre via token de recall (FR-006). |

## Pedido e Pagamento (`orders`, `payments`)

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| `POST` | `/orders` | conta | Cria `Order` a partir de um `Quote` válido; estado inicial antes de qualquer pagamento. 409 se o `Quote` já tem um `Order` (convertido); 410 se o `Quote` está `EXPIRED` (só reabre via `/recall/:quoteId/reopen`, FR-006). |
| `GET` | `/orders/:id` | dono do recurso | Detalhe do pedido. **Nunca** devolve `finalModelUrl` cru (chave interna de storage) — o campo é substituído por `finalModelSignedUrl` (URL assinada de curta duração, revalidando o pagamento nesta mesma chamada, ou `null` se ainda não liberado). Ver auditoria SC-003 em `quickstart.md`. |
| `POST` | `/payments/intent` | conta, dono do `Order` | Cria um Stripe PaymentIntent pelo **valor integral** do `Quote` (FR-009) — não aceita valor parcial. |
| `POST` | `/payments/webhook` | assinatura Stripe | Valida assinatura; idempotente por `stripePaymentId`. Ao confirmar: (a) libera `Order` para a fila de produção, (b) dispara o job `final-3d` — nunca antes desta confirmação (FR-008), (c) grava `OrderStatusEvent` e dispara notificação (e-mail + in-app) da mudança de status. |
| `GET` | `/orders/:id/timeline` | dono do recurso | Linha do tempo de status (FR-014) — histórico completo de `OrderStatusEvent`, do `QUOTE_APPROVED` inicial até o estado atual. |

**Erros a cobrir em teste de integração**: geração solicitada após a gratuita
correspondente já ter sido usada (403/409, bloqueio definitivo, **sem**
qualquer oferta de compra na resposta — FR-019), tentativa de acessar
`finalModelUrl` sem pagamento confirmado (403 — SC-003), webhook Stripe com
assinatura inválida (400), reenvio do mesmo evento de webhook (idempotente,
sem duplo débito/duplicidade de job), `POST /quotes` quando nenhum
`PricingConfig` existe ainda (primeiro período da plataforma) — `operationalCostBrl`
deve cair para `0`, não falhar a criação do orçamento; `POST
/generation/preview-3d` sem e-mail capturado (401); `POST
/auth/capture-email` para um e-mail que já tem conta com senha (409, nunca
autentica silenciosamente); captura de e-mail migrando corretamente o
`CreditLedger`/tentativas de geração do `sessionKey` anônimo pro novo
usuário (sem conceder um 2º cartoon grátis pra mesma pessoa).
