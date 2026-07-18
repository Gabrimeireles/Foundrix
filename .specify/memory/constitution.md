<!--
Sync Impact Report
- Version change: (template, unratified) → 1.0.0
- Modified principles: n/a (first ratification)
- Added sections: I. Arquitetura, II. Autenticação e Sessão, III. Proteção de
  Ativos Digitais, IV. Identidade Visual, V. Custo e Observabilidade,
  VI. Qualidade; Governance
- Removed sections: none
- Source: docs/speckit-prompts.md (`/speckit.constitution` prompt), reconciled
  with apps/api/prisma/schema.prisma (existing scaffold) and the corrections
  applied to specs/001-studio-site-platform/spec.md on 2026-07-17 (sem sinal/
  pagamento parcial no Studio; catálogo sem checkout interno).
- Templates requiring updates:
  ✅ .specify/templates/plan-template.md — Constitution Check section will
     reference these principles directly (no structural change needed).
  ✅ .specify/templates/spec-template.md — no change needed (constitution
     doesn't add mandatory spec sections beyond the existing template).
  ✅ .specify/templates/tasks-template.md — no change needed (task categories
     already cover integration testing which Principle VI requires).
- Follow-up TODOs: none.
-->

# Foundrix Constitution

## Core Principles

### I. Arquitetura

Monorepo (pnpm workspaces + Turborepo): `apps/web`, `apps/api`,
`packages/shared`, `packages/design-tokens`. Frontend em React + Vite,
shadcn/ui e Tailwind CSS como único sistema de estilo — não introduzir uma
segunda biblioteca de componentes ou de estilos concorrente. Viewer 3D via
react-three-fiber. Backend em NestJS, um módulo por domínio de negócio
(`auth`, `users`, `generation`, `quotes`, `orders`, `payments`, `store`,
`admin`, `recall`, `analytics`) — nenhuma lógica de domínio deve viver fora
de um módulo correspondente. PostgreSQL via Prisma é o único banco
transacional. Redis + BullMQ processam todo trabalho assíncrono (geração de
imagem/3D, e-mail de recall, webhook do Stripe). SurrealDB só entra se/quando
houver necessidade real de busca vetorial — nunca para dados transacionais.

**Rationale**: um módulo por domínio mantém o backend legível conforme a
Foundrix cresce (Studio, Site/catálogo, admin); um único sistema de estilo e
um único banco transacional evitam a dívida de manter duas fontes de verdade
para a mesma coisa.

### II. Autenticação e Sessão

Toda autenticação usa JWT access token (15 min) + refresh token (cookie
httpOnly, 7–30 dias), rotacionado a cada uso, com detecção de reuso: um
refresh token já utilizado que for reapresentado MUST revogar toda a família
de tokens daquela sessão (model `Session` no schema Prisma). Sessões
anônimas (cliente curioso, sem cadastro) MUST expirar em 24h sem persistir a
imagem enviada, conforme decidido na especificação do produto.

**Rationale**: detecção de reuso é a defesa padrão contra roubo de refresh
token; sem ela, um token vazado permanece válido indefinidamente.

### III. Proteção de Ativos Digitais (NON-NEGOTIABLE)

O modelo 3D final (qualidade de impressão) NUNCA é servido antes da
confirmação de pagamento — é gerado/liberado só depois do webhook do Stripe
confirmar o pagamento **integral** do pedido (não existe conceito de sinal/
pagamento parcial no Studio: a cobrança é sempre única, pelo valor total,
antes de qualquer início de produção). Todo preview 3D exibido ao cliente é
decimado e/ou com marca d'água, nunca o asset de produção. URLs de assets 3D
MUST ser assinadas e expirar — nunca estáticas/públicas. Todo consumo de
crédito (`creditsUsed`, `costUsd`) MUST ser registrado na mesma transação que
registra o resultado da geração, antes ou junto do disparo do job, nunca
depois — inclusive em caso de falha do provider externo.

**Rationale**: o modelo de negócio depende de que o arquivo de impressão
tenha valor de troca; vazá-lo antes do pagamento destrói esse valor. Registrar
custo separado do resultado permite perda de rastreabilidade financeira em
caso de falha parcial do sistema.

### IV. Identidade Visual

Marca: Foundrix. Cor primária laranja `#FF6A00` sobre base escura
(grafite/navy). Fonte display Orbitron reservada a logo/headlines; fonte de
corpo Inter para todo o resto da UI. Tokens reais vivem em
`packages/design-tokens/tokens.js` — nenhuma cor, tamanho de fonte, espaçamento
ou sombra novos devem ser inventados fora desse arquivo; o design importado
via Claude Design MCP é a fonte de verdade quando há divergência. Wordmark e
tagline são texto real (`<BrandMark />`), nunca um lockup rasterizado.

**Rationale**: consistência visual entre Site (mobile-first, tom quente) e
painel admin (desktop, denso) depende de uma única fonte de tokens; permitir
valores ad-hoc por tela quebra essa consistência silenciosamente.

### V. Custo e Observabilidade

Toda chamada a uma API paga de terceiro (geração de imagem, geração 3D,
Stripe) MUST registrar custo estimado (`costUsd`) na mesma transação que
registra o resultado — nunca como um passo posterior, mesmo em caso de falha.
O funil de conversão completo (upload → cartoon → preview 3D → orçamento →
pedido) MUST ser rastreável por usuário/sessão do início ao fim, para
alimentar o painel de Negócio (conversão, custo por venda, efetividade de
recall). Receita por canal MUST distinguir receita confirmada (Studio, via
Stripe) de métricas de interesse sem confirmação de venda (catálogo via
cliques para o marketplace externo) — nunca apresentar a segunda como a
primeira.

**Rationale**: sem essa distinção, o painel de Negócio superestimaria receita
que a Foundrix não pode de fato confirmar, levando a decisões de negócio
erradas.

### VI. Qualidade

TypeScript estrito em todo o monorepo. Toda rota nova tem DTO com
`class-validator` e pelo menos um teste de integração cobrindo o caminho feliz
e pelo menos um erro. Antes de criar um componente de UI novo, verificar se já
existe um equivalente em `apps/web/src/components/ui`.

**Rationale**: DTOs validados e testes de integração no caminho de erro são o
custo mínimo para um domínio com dinheiro real (Stripe) e dados sensíveis
(fotos de clientes) trafegando por ele.

## Restrições Adicionais

- Specs e plano completos deste projeto vivem no fluxo do Spec Kit
  (`.specify/`) — usar os comandos `/speckit-*` gerados em vez de improvisar
  escopo novo fora deles.
- Não incluir infraestrutura de deploy nos planos de feature — o foco é
  arquitetura de aplicação e dados sobre o scaffold já existente em
  `apps/web` e `apps/api`.

## Governance

Esta constituição prevalece sobre qualquer prática ou convenção informal do
repositório. Emendas exigem: (1) registro da mudança e motivo no Sync Impact
Report no topo deste arquivo, (2) atualização de qualquer plano/spec em
`specs/*` que dependa do princípio alterado, (3) bump de versão semântico
(MAJOR para remoção/redefinição incompatível de princípio, MINOR para
princípio novo ou expansão material, PATCH para clarificação/redação). Toda
revisão de plano (`/speckit-plan`) MUST reavaliar a seção Constitution Check
contra a versão vigente deste arquivo.

**Version**: 1.0.0 | **Ratified**: 2026-07-17 | **Last Amended**: 2026-07-17
