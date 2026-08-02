# Quickstart: validar o fluxo Studio + Site localmente

Passos para rodar o ambiente e exercitar manualmente as jornadas
centrais, agora que todas as User Stories (1–7) e o polish (Phase 10)
estão implementados.

## 1. Ambiente

```bash
pnpm install
docker compose up -d postgres redis minio
cd apps/api
pnpm exec prisma migrate deploy
pnpm exec prisma db seed          # StoreProduct, PrintLibraryItem, PricingConfig de exemplo
PORT=3099 pnpm exec nest start --watch
```

Em outro terminal:

```bash
cd apps/web
pnpm exec vite --port 5174
```

Variáveis de ambiente mínimas em `apps/api/.env` (ver `.env.example` na
raiz para a lista completa): `DATABASE_URL`, `REDIS_URL`,
`JWT_ACCESS_SECRET`, `ANONYMOUS_SESSION_SECRET`, `STRIPE_SECRET_KEY`
(modo teste), `STRIPE_WEBHOOK_SECRET`, `S3_ENDPOINT`/`S3_BUCKET`/
`S3_ACCESS_KEY`/`S3_SECRET_KEY` (MinIO local), `RESEND_API_KEY` (pode
ficar vazio em dev — falha de envio de e-mail é best-effort, nunca
derruba a request), `WEB_URL` (usado para montar o link de recall).

Em `apps/web/.env`: `VITE_API_URL=http://localhost:3099`,
`VITE_STRIPE_PUBLISHABLE_KEY` (chave pública de teste do Stripe).

## 2. Fluxo Studio (User Stories 1, 2, 4)

1. Acessar `http://localhost:5174/` (landing) → clicar em "Começar no
   Studio" → `/studio`.
2. Enviar uma foto de teste, escolher um estilo pré-definido → confirmar
   que a geração cartoon é gratuita ("1ª geração gratuita usada").
3. Avançar para `/studio/preview-3d` → capturar e-mail (sem senha) →
   confirmar marca d'água visível no viewer 3D e ausência de qualquer
   affordance de download do arquivo de produção.
4. Avançar para `/studio/orcamento` → confirmar breakdown (peça + custo
   operacional agregado, nunca detalhado por geração) no formato
   `R$ 0.000,00`.
5. Em `/checkout`, completar o cadastro (senha) e pagar com um cartão de
   teste Stripe (valor **integral**, sem opção de valor parcial) →
   rodar `stripe listen --forward-to localhost:3099/payments/webhook`
   para confirmar que o `Order` só recebe `finalModelUrl` depois do
   evento `payment_intent.succeeded`.
6. Acessar `/pedidos/:id` → confirmar a linha do tempo de status
   (`GET /orders/:id/timeline`), com o primeiro evento `QUOTE_APPROVED`
   na criação do pedido e `IN_PRODUCTION` logo após o webhook.
7. Repetir os passos 2-4 com uma segunda foto sem pagar → o `Quote`
   agenda recall em 1h/24h/72h/7d (`RecallSchedulerService`); em dev,
   chame `RecallDispatchProcessor.dispatch(quoteId, "1h")` diretamente
   (via um teste ou REPL) em vez de esperar o delay real do BullMQ.

## 3. Fluxo Catálogo e Biblioteca (User Stories 3, 7)

1. Acessar `/loja` → confirmar que cada item mostra foto/descrição/preço
   e **nenhum** botão de "adicionar ao carrinho".
2. Clicar em "Comprar" → confirmar que abre uma nova aba com a
   `marketplaceUrl` do `StoreProduct`, e que a chamada de registro de
   clique (`POST /store/products/:id/click`, fire-and-forget) não
   bloqueia nem atrasa a abertura da aba.
3. Acessar `/biblioteca` → aplicar filtros de categoria e confirmar que
   os resultados batem com os dados de seed; confirmar que nenhuma peça
   vinculada a um pedido ainda `QUOTE_APPROVED`/`IN_PRODUCTION` aparece.

## 4. Painel Administrativo (User Stories 5, 6)

1. Promover um usuário de teste a `OPERATOR` ou `ADMIN` diretamente no
   banco (`UPDATE "User" SET role = 'ADMIN' WHERE email = '...'`) — não
   existe fluxo de auto-promoção pela UI.
2. Logar e acessar `/admin/operacao` → confirmar a fila de produção
   (Orders por status) e, se houver algum `GenerationAttempt` flagged
   (força-se isso setando `flaggedProblematic = true` manualmente em um
   registro `FINAL_3D` de teste), aprovar ou rejeitar → confirmar que
   aprovar libera `Order.finalModelUrl` e rejeitar mantém bloqueado.
3. Acessar `/admin/negocio` → confirmar que "Receita confirmada
   (Studio)" e "Cliques no catálogo" aparecem em cartões separados
   (nunca somados), e que o "Custo por venda (vigente)" bate com a
   linha mais recente de `PricingConfig`.

## 5. Auditoria de proteção de ativos (SC-003)

Tentar acessar diretamente a URL de um asset 3D de produção
(`Order.finalModelUrl`) de um pedido sem pagamento confirmado, via
chamada direta à API (ignorando o frontend) — confirmar 403. Depois de
pago, confirmar que a URL servida é sempre assinada de curta duração
(`SignedAssetUrlService`, ~10min) e nunca um link público/estático —
mesmo um `GenerationAttempt` `FINAL_3D` aprovado manualmente por um
operador (User Story 5) só libera `finalModelUrl` na mesma transação da
aprovação, nunca antes. Este é o teste de maior prioridade antes de
qualquer release, dado o Princípio III da Constituição.

**Achado da auditoria (T082, corrigido nesta rodada)**: `GET /orders/:id`
devolvia o `Order` do Prisma sem transformação nenhuma — incluindo
`finalModelUrl` **cru** (a chave interna de storage, ex.
`generations/xxx/final.glb`), violando o mesmo princípio que já era
respeitado em `GET /generation/:id`. Corrigido em
`OrdersController.getById`: o campo cru nunca mais é serializado: agora
o endpoint sempre revalida o pagamento na hora (via
`SignedAssetUrlService.getFinalModelUrl`) e devolve `finalModelSignedUrl`
(URL assinada de curta duração, ou `null` se ainda não liberado) —
coberto por asserção explícita em `test/payments.e2e-spec.ts` e
`test/generation-final3d.e2e-spec.ts` (`finalModelUrl` deve ser
`undefined` na resposta HTTP).
