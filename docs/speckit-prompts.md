# Spec Kit — prompts atualizados (Foundrix)

> **Nota (2026-07-17)**: os comandos abaixo usam hífen (`/speckit-nome`), não
> ponto (`/speckit.nome`) — é esse o nome real das skills instaladas em
> `.claude/skills/` neste repositório (`specify init` já as instalou assim).
> Este arquivo também foi atualizado para refletir duas correções aplicadas
> ao spec real em `specs/001-studio-site-platform/spec.md`: (1) não existe
> sinal/pagamento parcial no Studio — o pagamento é sempre integral; (2) o
> catálogo de produtos prontos (FEATURE 6) não tem checkout/carrinho
> interno — ele redireciona para anúncios em marketplace externo (Shopee).
> Se você for rodar esse fluxo do zero, use o texto abaixo, não a versão
> anterior.

Mesma sequência de sempre, agora com o nome da marca e as decisões de stack/
design já fechadas. Rode a partir da raiz deste repositório, com o Claude
Code aberto nele (o `specify init` já foi feito — se ainda não fez, rode
`specify init . --ai claude` na raiz antes do primeiro comando abaixo).

---

## 1. `/speckit-constitution`

```
/speckit-constitution

Projeto: Foundrix — plataforma de e-commerce de impressão 3D personalizada.

Princípios não-negociáveis:

1. ARQUITETURA
   - Monorepo (pnpm workspaces + Turborepo): apps/web, apps/api,
     packages/shared, packages/design-tokens.
   - Frontend: React + Vite, shadcn/ui, Tailwind CSS como único sistema de
     estilo. Viewer 3D com react-three-fiber.
   - Backend: NestJS, um módulo por domínio (auth, users, generation,
     quotes, orders, payments, store, admin, recall, analytics).
   - PostgreSQL via Prisma como único banco transacional.
   - Redis + BullMQ para filas assíncronas (geração de imagem/3D, e-mail de
     recall, webhook do Stripe).
   - SurrealDB só entra se/quando houver necessidade real de busca vetorial —
     nunca para dados transacionais.

2. AUTENTICAÇÃO E SESSÃO
   - JWT access token (15 min) + refresh token (httpOnly cookie, 7-30 dias),
     rotacionado a cada uso, com detecção de reuso (revoga a família inteira
     de tokens se um token já usado for reapresentado).

3. PROTEÇÃO DE ATIVOS DIGITAIS
   - O modelo 3D final (qualidade de impressão) nunca é servido antes da
     confirmação de pagamento — é gerado/liberado só depois do webhook do
     Stripe confirmar.
   - Todo preview 3D exibido ao cliente é decimado e/ou com marca d'água.
   - URLs de assets 3D são assinadas e expiram — nunca estáticas/públicas.
   - Todo consumo de crédito é registrado antes de disparar o job de geração,
     nunca depois.

4. IDENTIDADE VISUAL
   - Marca: Foundrix. Cor primária laranja `#FF6A00` sobre base escura
     (grafite/navy). Fonte display Orbitron reservada a logo/headlines;
     fonte de corpo (Inter ou Space Grotesk) para todo o resto da UI.
   - Tokens reais vivem em packages/design-tokens/tokens.json — nenhuma cor
     nova deve ser inventada fora desse arquivo.

5. CUSTO E OBSERVABILIDADE
   - Toda chamada a API paga de terceiro (geração de imagem, geração 3D,
     Stripe) registra custo estimado na mesma transação que registra o
     resultado.
   - Funil de conversão (upload → cartoon → preview 3D → orçamento → pedido)
     é rastreável por usuário/sessão do início ao fim.

6. QUALIDADE
   - TypeScript estrito em todo o monorepo.
   - Toda rota tem validação de entrada (DTO + class-validator) e teste de
     integração cobrindo caminho feliz e pelo menos um erro.
```

---

## 2. `/speckit-specify`

```
/speckit-specify

Construir a Foundrix, uma plataforma de e-commerce de impressão 3D
personalizada, com as seguintes capacidades:

FEATURE 1 — Cartoonização e modelo 3D personalizado
- Upload de foto → cartoonização com prompt próprio da loja (estilos
  pré-definidos, não prompt livre do usuário).
- Primeira geração cartoon e primeiro preview 3D são gratuitos; gerações
  adicionais consomem créditos visíveis antes de cada ação.
- Preview 3D interativo, em qualidade reduzida/com marca d'água — não deve
  permitir extrair um arquivo pronto para impressão.
- Orçamento automático (tamanho, material, complexidade) antes da compra.
- Pagamento sempre integral via Stripe, sem sinal/pagamento parcial — igual
  a um e-commerce padrão (Shopee etc.). Produção física e modelo 3D final
  em alta qualidade só começam depois do pagamento 100% confirmado.
- Abandono após o preview 3D dispara recall (e-mail/notificação) em
  intervalos crescentes (1h, 24h, 72h, 7 dias) até conversão ou expiração.
- Análise histórica de fechamento vs abandono por etapa do funil.

FEATURE 2 — Biblioteca de peças já impressas (catálogo navegável, filtros).

FEATURE 3 — Orçamentos, exclusivo do Studio (automáticos e para pedidos
customizados manuais, com validade e reabertura via link de recall). O
catálogo de produtos prontos (FEATURE 6) não gera orçamento — não faz
sentido orçar um item que já tem preço fixo e é vendido em marketplace
externo.

FEATURE 4 — Acompanhamento de pedido, exclusivo do Studio (linha do tempo de
status + notificações de mudança). O catálogo (FEATURE 6) não gera pedido
interno, então não tem acompanhamento — a compra e o pós-venda acontecem
inteiramente no marketplace externo.

FEATURE 5 — Pagamento via Stripe, exclusivo do Studio. Cobrança sempre
integral, em uma única transação — não existe sinal/pagamento parcial.

FEATURE 6 — Site: catálogo de produtos prontos, SEM checkout/carrinho
interno. A loja também vende esses itens pela Shopee (e futuramente outros
marketplaces): o Site só exibe o catálogo (foto, descrição, preço) na mesma
identidade visual do restante; o CTA de compra redireciona o usuário, em
nova aba, para o anúncio correspondente na Shopee — a transação em si
acontece lá, fora da plataforma Foundrix. O clique no CTA pode virar um
evento de analytics (interesse no produto), nunca um pedido confirmado, já
que não há confirmação de venda vinda do marketplace externo nesta fase.

FEATURE 7 — Painel administrativo
- Modo Operação: fila de produção, status de pedidos, aprovação manual de
  modelos 3D problemáticos, estoque da loja. Versão desktop (sidebar +
  conteúdo), independente do layout mobile do resto do produto.
- Modo Negócio: funil de conversão, custo por venda fechada vs abandonada,
  efetividade de recall, receita por canal, consumo de créditos por usuário.

Usuários: cliente final não-técnico (mobile-first), operador da loja,
administrador do negócio.

Critérios de aceite gerais:
- Cliente novo completa o fluxo completo sem assistência.
- Administrador vê, em um painel único, conversão do funil do mês e custo
  efetivo por venda fechada.
- Nenhum arquivo 3D em qualidade de impressão é acessível sem pedido pago.
```

---

## 3. `/speckit-clarify`

```
/speckit-clarify
```
Sem argumentos — responda as perguntas de ambiguidade que aparecerem (ex.:
número exato de créditos grátis, moeda dos orçamentos, política de dados de
sessão anônima) com base nas decisões já tomadas nesta conversa.

---

## 4. `/speckit-plan`

```
/speckit-plan

Usar exatamente o stack já scaffolded neste repositório:
- apps/web: React + Vite + Tailwind + shadcn/ui, TanStack Query,
  react-hook-form + zod, react-three-fiber para o viewer 3D.
- apps/api: NestJS modular, Prisma sobre PostgreSQL (schema já existe em
  apps/api/prisma/schema.prisma — respeitar as entidades ali: User, Session,
  GenerationAttempt, Quote, Order, Payment, RecallEvent, StoreProduct,
  PrintLibraryItem; `StoreOrder` foi substituído por `ProductClickEvent`
  — o catálogo não gera pedido interno, só um registro de clique/analytics
  quando o CTA redireciona para o marketplace externo), BullMQ sobre Redis
  para filas.
- Autenticação via @nestjs/passport + estratégia JWT customizada, alinhada
  ao model Session (rotação + detecção de reuso de refresh token).
- Pagamento via Stripe (Payment Intents), webhook validado por assinatura.
- Serviço dedicado dentro do GenerationModule para gerar preview decimado/
  com marca d'água e liberar o arquivo final só após pagamento confirmado,
  via signed URL de curta duração.
- Tokens de design consumidos de packages/design-tokens/tokens.json
  (paleta Foundrix: laranja `#FF6A00` + base escura).

Não incluir infraestrutura de deploy neste plano — focar em arquitetura de
aplicação e dados sobre o scaffold já existente.
```

---

## 5. `/speckit-tasks`

```
/speckit-tasks
```

---

## 6. `/speckit-analyze`

```
/speckit-analyze
```

---

## 7. `/speckit-checklist` (opcional, recomendado)

```
/speckit-checklist

Gerar checklist de validação para: proteção do modelo 3D (preview decimado +
liberação pós-pagamento), fluxo de créditos/recall, e cobertura de testes de
integração do webhook do Stripe.
```

---

## 8. `/speckit-implement`

```
/speckit-implement

Implemente as tarefas na ordem definida, sobre o scaffold já existente no
repositório (não recriar estrutura de pastas já presente). Para cada tarefa:
implemente, rode os testes relacionados, e só marque como concluída se
passarem. Pare e avise antes de avançar para uma nova user story.
```
