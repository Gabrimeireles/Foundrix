# Contract: Recall

Módulo: `recall`. Cobre User Story 4 (P4).

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| (interno) | job BullMQ `schedule-recall` | — | Disparado quando um `Quote` é detectado como abandonado (preview 3D visto, sem `Order` criado). Agenda 4 jobs com delay: 1h, 24h, 72h, 7 dias (FR-010). Cada job checa, antes de enviar, se o `Quote` já fechou ou expirou — se sim, não dispara e cancela os subsequentes. |
| `GET` | `/recall/:quoteId/reopen` | token de recall (assinado, no link do e-mail) | Reabre um `Quote` expirado para pagamento direto (FR-006). |
| `GET` | `/admin/recall/effectiveness` | operador/admin | Efetividade de recall segmentada por etapa de abandono (User Story 6, FR-017) — ver `admin.md`. |

**Erros a cobrir em teste de integração**: recall não disparado após
conversão (cancelamento correto dos jobs subsequentes); reabertura de link
de recall para um `Quote` já convertido (410 Gone — nada a reabrir);
reabertura de um `Quote` expirado (>7 dias) **via link de recall** deve
funcionar normalmente (200, esse é o único caminho de volta previsto pelo
FR-006); já uma tentativa de pagar diretamente em um `Quote` expirado **sem
passar pelo endpoint de reabertura** (ex.: chamando `POST /orders` direto
sobre um `Quote` com `status = EXPIRED`) deve ser rejeitada (409/410).
