# Foundrix — instruções para o Claude Code

Este arquivo é lido automaticamente pelo Claude Code no início de cada sessão
neste repositório. Mantém as decisões que não devem ser reabertas a cada
tarefa.

## Stack (não mudar sem decisão explícita)
- Monorepo: pnpm workspaces + Turborepo.
- Frontend (`apps/web`): React + Vite + Tailwind + shadcn/ui.
  Viewer 3D com react-three-fiber. Estado de servidor com TanStack Query.
- Backend (`apps/api`): NestJS, um módulo por domínio em `src/modules/*`.
  Prisma como ORM sobre PostgreSQL (`apps/api/prisma/schema.prisma`).
- Filas: BullMQ sobre Redis (`@nestjs/bullmq`) — jobs de geração de imagem,
  geração 3D, e-mail de recall, webhook do Stripe.
- Auth: JWT access (15 min) + refresh (httpOnly cookie, rotacionado a cada
  uso, com detecção de reuso — ver model `Session` no schema Prisma).
- SurrealDB é opcional e só entra se/quando houver necessidade real de busca
  vetorial — não usar para dados transacionais.

## Identidade visual
- Marca: Foundrix. Cor primária laranja `#FF6A00` sobre base escura
  (grafite/navy). Fonte display Orbitron (logo/headlines), fonte de corpo
  Inter/Space Grotesk para todo o resto da UI.
- Wordmark e tagline são **texto real**, via `<BrandMark />`
  (`apps/web/src/components/BrandMark.tsx`) — nunca reproduzir como imagem
  rasterizada (o lockup gerado por IA em `docs/brand/` tem um erro de
  digitação na tagline e não deve ser usado). O ícone isolado em
  `apps/web/public/brand/` é o único asset de marca em imagem, e já está
  plugado como favicon.
- Tokens reais ficam em `packages/design-tokens/tokens.js` (vieram do export
  do Claude Design, já plugados no `tailwind.config.ts`). Não inventar cores,
  tamanhos de fonte ou espaçamentos fora desse arquivo.
- Referência visual fiel das 10 telas mobile + admin desktop + e-mail de
  recall está em `design-reference/*.dc.html` (export bruto do Claude
  Design — não faz parte do build, é só referência pra recriar as telas).
  Cada página em `apps/web/src/pages/` tem um comentário apontando pra qual
  seção do `.dc.html` ela deve reproduzir. Ao implementar uma tela, abrir o
  `.dc.html` correspondente para ver o layout exato antes de codar.

## Regras críticas de negócio
- O arquivo 3D final (qualidade de impressão) NUNCA é servido antes do
  pagamento confirmado. `Order.finalModelUrl` só é preenchido pelo job que
  roda após o webhook de pagamento do Stripe confirmar.
- Todo preview 3D exibido ao cliente é decimado/com marca d'água
  (`GenerationAttempt.outputUrl` na etapa `PREVIEW_3D`), nunca o asset de
  produção.
- Toda geração (cartoon, preview 3D, final) grava `creditsUsed` e `costUsd`
  na mesma transação que registra o resultado — nunca depois, mesmo em caso
  de falha do provider externo.
- Primeira geração cartoon e primeiro preview 3D são gratuitos por usuário;
  gerações adicionais consomem crédito visível antes da ação.

## Como trabalhar neste repo
- TypeScript estrito em tudo. Toda rota nova tem DTO com `class-validator` e
  pelo menos um teste de integração cobrindo caminho feliz + um erro.
- Antes de criar um componente de UI novo, verificar se já existe um
  componente shadcn equivalente em `apps/web/src/components/ui`.
- Specs e plano completos deste projeto vivem no fluxo do Spec Kit
  (`.specify/`) — rodar `/speckit.tasks` e seguir a ordem gerada em vez de
  improvisar escopo novo.
