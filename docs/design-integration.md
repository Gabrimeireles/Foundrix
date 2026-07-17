# Integração do design (Claude Design → repo)

## O que foi trazido do export

- `foundrix-tailwind-tokens.js` → corrigido (bug de sintaxe no valor de
  `spacing[5]`) e movido para `packages/design-tokens/tokens.js`, já plugado
  no `apps/web/tailwind.config.ts`.
- `Foundrix - Mobile.dc.html`, `Foundrix - Admin Desktop.dc.html`,
  `Foundrix - Email Recall.dc.html` → copiados para `design-reference/` na
  raiz do repo, como referência visual fiel (não fazem parte do build).
- Confirmado por contagem de cores no HTML que as 10 telas mobile e o admin
  desktop já usam a paleta laranja/grafite definitiva (`#FF6A00`,
  `#1A1D23`, etc.) — está tudo na mesma identidade, nada desatualizado.

## O que foi ignorado

O zip trouxe uma pasta `_ds/pricely-design-system-.../` com um design system
completo de outro produto ("Pricely", app de economia em supermercado —
paleta teal, tipografia Manrope/Inter, tom de voz próprio). **Não foi usado
nem copiado** — é conteúdo de outra sessão/projeto que veio junto no export
por engano. Se isso se repetir em exports futuros, vale conferir no próprio
Claude Design se a sessão está mesmo isolada ao projeto Foundrix.

## Componentes shadcn/ui a instalar

O `components.json` já está configurado. Rode (com o pnpm install já feito):

```bash
cd apps/web
pnpm dlx shadcn@latest add button card badge input dialog tabs avatar \
  progress skeleton separator toast tooltip
```

Esses cobrem: botões de CTA, cards de produto/pedido, badges de status
(crédito, orçamento expirando, status de pedido), campos de formulário no
checkout, modais, tabs do admin (Operação/Negócio), avatar de usuário,
barra de progresso (geração em andamento), skeletons (loading), separadores
e tooltips (ícones do admin).

## Assets de marca (logo/ícone)

- `apps/web/public/brand/foundrix-icon-square.png` (+ `icon-16/32/180/512.png`)
  → ícone isolado, fundo transparente real, já plugado como favicon no
  `index.html`.
- `apps/web/src/components/BrandMark.tsx` → wordmark "FOUNDRIX" + tagline
  como **texto real** (Orbitron), não como imagem — decisão deliberada:
  o lockup gerado por IA veio com erro de digitação na tagline ("IMPRESSAO
  SD" em vez de "IMPRESSÃO 3D"), então texto vivo evita esse risco e fica
  editável/escalável. Usar `<BrandMark />` (ou `<BrandMark withTagline />`)
  em qualquer tela que precise da marca, em vez de reproduzir manualmente.
- `docs/brand/foundrix-moodboard.png` → moodboard de referência (não é
  asset de produção).
- `docs/brand/foundrix-lockup-COM-ERRO-tagline.png` → guardado só como
  histórico; **não usar** (tem o erro de digitação). Se precisar de uma
  versão em imagem única da tagline (ex.: post de rede social), regenerar
  pedindo explicitamente "IMPRESSÃO 3D" com acento e o número 3, não a
  imagem atual.

## Próximo prompt — Claude Code

Cole isso no Claude Code, na raiz do repo, depois de rodar `pnpm install` e
instalar os componentes shadcn acima:

```
Recrie fielmente, em React + TypeScript + Tailwind + shadcn/ui, cada página
em apps/web/src/pages/ (e apps/web/src/pages/admin/) usando como referência
visual exata o arquivo HTML correspondente em design-reference/ (o
comentário no topo de cada page.tsx indica qual seção do .dc.html
reproduzir). Regras:

- Use os tokens já configurados no tailwind.config.ts (cores orange/graphite/
  surface, fontFamily display/sans, fontSize da escala definida) — não
  inventar valores fora deles.
- Fonte display (Orbitron) só em headline/título — nunca em corpo de texto,
  labels ou dados de formulário (ver regra em .claude/CLAUDE.md).
- Componentize o que se repete entre telas (contador de créditos, card de
  produto, badge de status, timeline de pedido) em
  apps/web/src/components/, em vez de duplicar JSX entre páginas.
- Não implemente lógica de dados ainda (mock local é suficiente) — o foco
  desta etapa é fidelidade visual, a integração com a API vem depois via
  /speckit.tasks.
- Ao terminar cada tela, rode o dev server e me avise antes de seguir pra
  próxima, pra eu revisar visualmente.
```
