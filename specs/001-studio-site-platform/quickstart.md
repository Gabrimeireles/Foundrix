# Quickstart: validar o fluxo Studio + Site localmente

Passos para rodar o ambiente e exercitar manualmente as duas jornadas
centrais (Studio ponta a ponta; catálogo com redirecionamento a
marketplace), uma vez que as tarefas de `/speckit-tasks` estejam
implementadas.

## 1. Ambiente

```bash
pnpm install
docker compose up -d postgres redis   # ou instâncias locais equivalentes
pnpm --filter @foundrix/api prisma migrate dev
pnpm --filter @foundrix/api prisma db seed   # popular StoreProduct, PrintLibraryItem de exemplo
pnpm dev   # sobe apps/web (Vite) e apps/api (Nest) via Turborepo
```

Variáveis de ambiente mínimas em `apps/api/.env`: `DATABASE_URL`,
`REDIS_URL`, `STRIPE_SECRET_KEY` (modo teste), `STRIPE_WEBHOOK_SECRET`,
`JWT_SECRET`.

## 2. Fluxo Studio (User Stories 1, 2, 4)

1. Acessar `/studio/upload` sem login → enviar uma foto de teste, escolher
   um estilo pré-definido → confirmar que a geração cartoon é gratuita
   (mensagem explícita de "geração gratuita usada").
2. Avançar para preview 3D → confirmar marca d'água visível e ausência de
   botão de download do arquivo de produção.
3. Avançar para orçamento → confirmar valor calculado e formato `R$
   0.000,00`.
4. Pagar com um cartão de teste Stripe (valor **integral**, sem opção de
   valor parcial na tela de checkout) → confirmar, via `stripe listen`
   redirecionando o webhook para `localhost`, que o `Order` só recebe
   `finalModelUrl` depois do evento `payment_intent.succeeded`.
5. Acessar `/orders/:id` → confirmar linha do tempo de status.
6. Repetir o passo 1-3 com uma segunda foto sem pagar → aguardar (ou
   adiantar o relógio do worker BullMQ em ambiente de teste) para confirmar
   que o recall de 1h dispara.

## 3. Fluxo Catálogo (User Story 3, 7)

1. Acessar `/catalog` → confirmar que cada item mostra foto/descrição/preço
   e **nenhum** botão de "adicionar ao carrinho".
2. Clicar no CTA de compra → confirmar que abre uma nova aba com a
   `marketplaceUrl` configurada no `StoreProduct` de teste, e que a chamada
   de registro de clique (`POST /store/products/:id/click`) não bloqueia
   nem atrasa a abertura da aba (testar inclusive com a rota de clique
   respondendo erro/timeout simulado).
3. Acessar `/library` → aplicar filtros de categoria/material/estilo e
   confirmar que os resultados batem com os dados de seed.

## 4. Painel Administrativo (User Stories 5, 6)

1. Logar como operador em `/admin/operations` → confirmar fila de produção
   e um item de `GenerationAttempt` flagged (usar o seed ou forçar uma
   falha do provider em ambiente de teste) → aprovar manualmente e
   confirmar que o pedido correspondente desbloqueia.
2. Acessar `/admin/business` → confirmar que a receita por canal mostra o
   Studio (Stripe) separado dos cliques do catálogo, e que os cliques nunca
   aparecem somados como receita confirmada.

## 5. Auditoria de proteção de ativos (SC-003)

Tentar acessar diretamente uma URL de asset 3D de um `Order` sem pagamento
confirmado (via chamada direta à API, ignorando o frontend) e confirmar
403/URL assinada inválida — este é o teste de maior prioridade antes de
qualquer release, dado o Princípio III da Constituição.
