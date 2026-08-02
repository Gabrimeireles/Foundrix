# Contract: Painel Administrativo (Operação + Negócio)

Módulos: `admin`, `analytics`. Cobre User Story 5 (P5, Operação) e User
Story 6 (P6, Negócio). Todas as rotas exigem papel de operador/administrador
(fora de escopo deste contrato definir o RBAC exato — ver `/speckit-tasks`).

## Modo Operação

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/admin/operations/production-queue` | Fila de produção: `Order`s do Studio por status + `GenerationAttempt` na etapa `FINAL_3D`, incluindo os `flaggedProblematic` pendentes (User Story 5). Sem model dedicado — consulta sobre `Order`/`GenerationAttempt` (ver `data-model.md`). |
| `POST` | `/admin/operations/generation/:id/approve` | Aprova manualmente um `GenerationAttempt` flagged; grava `approvedBy`/`approvedAt` (FR-016). |
| `POST` | `/admin/operations/generation/:id/reject` | Rejeita; pedido correspondente é bloqueado até nova geração ou decisão manual. |
| `GET` | `/admin/operations/catalog` | Lista `StoreProduct` com disponibilidade informativa; **não** existe reserva/débito de estoque real (correção 2). |
| `PATCH` | `/admin/operations/catalog/:id` | Atualiza disponibilidade informativa (`stock`) e/ou `marketplaceUrl`. |

## Modo Negócio

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/admin/business/funnel` | Conversão do funil do Studio por etapa (upload → cartoon → preview 3D → orçamento → pagamento), mês a mês (FR-017, FR-021). |
| `GET` | `/admin/business/cost-per-sale` | Lê `PricingConfig`: retorna o registro **vigente** em destaque (`avgCostPerSaleBrl` — o mesmo valor sendo somado a todo `Quote` novo agora, FR-017/FR-023) e a série histórica por período para o gráfico de evolução. Não é mais uma agregação ad-hoc — é o mesmo dado que alimenta a precificação em `quotes`. |
| `GET` | `/admin/recall/effectiveness` | Efetividade de recall por etapa de abandono (User Story 6). |
| `GET` | `/admin/business/revenue-by-channel` | Receita por canal — **MUST** separar receita confirmada do Studio (Stripe) dos cliques/interesse do catálogo (`ProductClickEvent`), nunca somando os cliques como receita (FR-017). |
| `GET` | `/admin/business/credit-usage` | Consumo de créditos por usuário/período, a partir de `CreditTransaction` (FR-017). |

**Erros a cobrir em teste de integração**: acesso sem papel de
operador/admin (403), aprovação de um `GenerationAttempt` que não está
flagged (409 — nada a aprovar), `revenue-by-channel` nunca retorna um valor
único somando Studio+catálogo sem a segmentação (validação de shape da
resposta, não só status code), `cost-per-sale` sempre distingue o campo
"vigente" do array histórico (shape da resposta, não só status code), e
retorna o valor de carry-forward corretamente quando o período mais recente
teve `closedOrdersCount = 0`.
