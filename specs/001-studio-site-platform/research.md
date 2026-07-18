# Phase 0 Research: Foundrix — Site + Studio

Nenhum item de Technical Context ficou marcado `NEEDS CLARIFICATION` (o stack é
fixo por decisão do projeto — ver `.claude/CLAUDE.md` e a Constituição). As
pesquisas abaixo resolvem, em vez disso, decisões de padrão de implementação
que o spec e a constituição exigem mas não especificam no nível de código.

## 1. Providers de geração (cartoon e 3D)

- **Decision**: manter `GenerationAttempt.provider` como string livre (já no
  schema), abstraído atrás de uma interface `GenerationProvider` dentro do
  módulo `generation` (um adapter por provider: cartoon e 3D). Nenhum
  provider específico é fixado nesta fase — o comentário já existente no
  schema (`"gpt-image-1.5" | "meshy"`) serve de exemplo, não de decisão
  vinculante.
- **Rationale**: o mercado de APIs de geração de imagem/3D muda rápido;
  travar um vendor no plano de arquitetura criaria retrabalho desnecessário.
  A interface permite trocar de provider sem tocar no restante do módulo.
- **Alternatives considered**: fixar um provider único no código (rejeitado
  — período de custo/qualidade desses serviços é volátil o suficiente para
  justificar a indireção mínima de uma interface).

## 2. Decimação e marca d'água do preview 3D

- **Decision**: job dedicado em `generation` (BullMQ) que recebe a malha em
  qualidade final do provider e produz um preview: (a) decimado (redução de
  polígonos) e (b) com marca d'água aplicada ao material/textura do modelo
  exportado (glTF/GLB), tudo no servidor — nunca no cliente.
- **Rationale**: a Constituição (Princípio III) exige que o preview nunca
  seja o asset de produção; fazer isso no servidor garante que a marca
  d'água não possa ser removida manipulando o client React Three Fiber.
- **Alternatives considered**: aplicar marca d'água apenas visualmente no
  viewer (overlay CSS/canvas) mantendo o glTF limpo por trás (rejeitado —
  o arquivo decimado ainda seria extraível sem marca d'água via devtools/
  download direto do asset).

## 3. URLs assinadas para assets 3D

- **Decision**: URLs de curta duração (5–15 min), geradas sob demanda a cada
  carregamento do viewer, verificadas por um endpoint dedicado no backend
  (token assinado, não apenas presigned de storage) para poder aplicar a
  regra de negócio "só libera `finalModelUrl` pós-pagamento" no momento da
  assinatura, não só no momento do upload.
- **Rationale**: atende a Constituição ("URLs de assets 3D são assinadas e
  expiram — nunca estáticas/públicas") e mantém o gate de pagamento
  reavaliado a cada acesso, não só na geração do arquivo.
- **Alternatives considered**: presigned URL de storage com validade longa
  fixada no momento do upload (rejeitado — não revalida o status de
  pagamento no momento do acesso).

## 4. Detecção de modelo 3D "problemático" (FR-016)

- **Decision**: checagem automatizada no job `FINAL_3D`, com três condições
  (qualquer uma sinaliza `flaggedProblematic = true` em `GenerationAttempt`):
  falha/confiança baixa reportada pelo provider; malha não-manifold
  (checagem geométrica básica via lib de processamento de malha rodando no
  worker); espessura de parede abaixo do mínimo imprimível para o material
  selecionado (heurística de voxelização/ray-cast, não CAD completo).
- **Rationale**: mantém a aprovação manual do operador restrita aos casos
  genuinamente ambíguos (conforme a User Story 5), em vez de exigir revisão
  humana de 100% dos modelos.
- **Alternatives considered**: revisão manual de todo modelo antes da
  produção (rejeitado — não escala e contradiz o texto do FR-016, que define
  "problemático" como exceção, não regra).

## 5. Ledger de créditos

- **Decision**: introduzir `CreditLedger` (dois contadores de uso único por
  conta — `freeCartoonRemaining`, `freePreview3dRemaining` — **revisado**:
  não é mais um saldo genérico reabastecível) e `CreditTransaction`
  (registro append-only de cada concessão/débito, com vínculo opcional a um
  `GenerationAttempt`), além do `creditsUsed` que já existe em
  `GenerationAttempt`.
- **Rationale**: hoje o schema só registra `creditsUsed` por tentativa —
  não há como checar atomicamente "esse usuário ainda tem a geração grátis
  disponível?" antes de autorizar uma nova geração sob concorrência (dois
  cliques quase simultâneos consumindo a mesma geração gratuita). Dois
  contadores dedicados (um por tipo de geração, já que cartoon e preview 3D
  são gratuitos independentemente um do outro) dão essa garantia atômica; o
  log append-only dá auditabilidade para o painel de Negócio (consumo de
  créditos por usuário, FR-017). **Correção desta rodada**: não existe mais
  compra de crédito avulso na plataforma (um único tipo de compra: checkout
  do Studio) — por isso o ledger não guarda mais um saldo reabastecível, só
  controla se as duas gerações gratuitas já foram usadas; ao esgotarem,
  qualquer geração adicional é bloqueada (FR-019), sem caminho de
  pagamento para restaurá-las. O custo dessas gerações gratuitas passa a
  ser recuperado via o mecanismo de precificação do item #10 abaixo, não
  via venda de crédito.
- **Alternatives considered**: somar `GenerationAttempt.creditsUsed` a cada
  checagem (rejeitado — sem garantia atômica sob concorrência, e mais caro
  de consultar a cada ação do que ler dois contadores já materializados).

## 6. Agendamento do recall (1h / 24h / 72h / 7 dias)

- **Decision**: um job BullMQ com delay agendado por intervalo, criado no
  momento em que o abandono é detectado (preview 3D visto sem avanço para
  pagamento); cada job cancela os subsequentes automaticamente se o Quote
  fechar (`Order` criado) ou expirar antes do disparo.
- **Rationale**: BullMQ já está no stack; jobs com delay dão o agendamento
  exato por orçamento sem precisar de um cron varrendo toda a tabela de
  Quotes a cada N minutos.
- **Alternatives considered**: cron job periódico verificando todos os
  Quotes abertos (rejeitado — complexidade equivalente à de delayed jobs,
  porém com uma varredura desnecessária a cada execução).

## 7. Integração com Stripe (pagamento único, integral)

- **Decision**: Stripe PaymentIntents, uma cobrança única pelo valor
  integral do Quote por Order (sem split/captura parcial, consistente com a
  correção que removeu o sinal do Studio); webhook validado por assinatura;
  idempotência por `stripePaymentId` (já `@unique` no schema) para tolerar
  reentregas do webhook.
- **Rationale**: alinhado à decisão de que não existe mais pagamento
  parcial no Studio; PaymentIntents dão controle fino sobre o momento exato
  da confirmação, que é o gate para iniciar produção e liberar o modelo
  final.
- **Alternatives considered**: Stripe Checkout Sessions (também viável e
  mais simples no client) — descartado em favor de PaymentIntents apenas
  pelo controle mais direto do momento de confirmação; pode ser revisitado
  em `/speckit-tasks` se a equipe preferir simplicidade de integração.

## 8. Registro de clique no catálogo (marketplace)

- **Decision**: endpoint leve (`POST /store/products/:id/click`) que grava
  um `ProductClickEvent` (substituindo `StoreOrder`), chamado de forma
  best-effort pelo frontend antes de abrir a URL do marketplace em nova
  aba — uma falha nesse registro NUNCA deve bloquear o redirecionamento.
- **Rationale**: mantém a métrica de "interesse no catálogo" fora do
  caminho transacional do Studio por completo, coerente com a correção que
  removeu qualquer checkout interno do catálogo.
- **Alternatives considered**: analytics só no frontend, sem registro no
  backend (rejeitado — o painel de Negócio, FR-017, precisa consultar
  cliques por canal sem depender de uma ferramenta de analytics de
  terceiros).

## 9. Test runner do frontend

- **Decision**: adotar Vitest + Testing Library em `apps/web` (ainda sem
  test runner configurado).
- **Rationale**: integração nativa com Vite (mesma config, sem transform
  adicional), e permite cobrir os fluxos críticos do Studio no frontend
  (upload, gate de crédito, gate de pagamento) conforme o Princípio VI da
  Constituição.
- **Alternatives considered**: reaproveitar Jest (já usado em `apps/api`)
  também no frontend (rejeitado — exige configuração extra para rodar bem
  sobre Vite/ESM; Vitest é o encaixe natural do projeto).

## 10. Recálculo periódico do custo operacional (PricingConfig)

- **Decision**: job BullMQ recorrente (cadência mensal, ver Assumptions em
  `spec.md`) que soma `GenerationAttempt.costUsd` de **todas** as tentativas
  do período (fechadas ou não) e divide pelo número de `Order` do Studio
  fechados no mesmo período, gravando o resultado como uma **nova linha**
  em `PricingConfig` (nunca sobrescrevendo a anterior — histórico completo
  por período). O registro mais recente é o **vigente**, aplicado por
  `QuoteService` a todo orçamento automático calculado a partir de então
  (FR-004/FR-023/FR-024).
- **Rationale**: transforma o que antes era só uma métrica de relatório do
  painel de Negócio ("custo por venda fechada") num insumo ativo de
  precificação — o custo das duas gerações gratuitas por conta (de quem
  fecha e de quem não fecha) é recuperado no preço de quem fecha, em vez de
  vendido como crédito avulso (item #5 acima). Manter histórico por período
  (em vez de um valor único mutável) é requisito explícito do usuário, para
  acompanhar a evolução mês a mês no painel de Negócio.
- **Fallback de período sem venda fechada**: se `closedOrdersCount = 0` no
  período, o job grava o mesmo `avgCostPerSaleUsd`/`avgCostPerSaleBrl` do
  período vigente anterior (carry-forward) em vez de dividir por zero ou
  zerar o componente — decisão conservadora para não deixar de recuperar
  custo real já incorrido (assumida, sinalizada para revisão no spec).
- **Conversão USD→BRL** *(confirmado pelo usuário, não é mais suposição
  própria)*: `costUsd` é denominado em USD (custo dos providers externos);
  o restante da plataforma opera em BRL. Para v1, a taxa é **fixa e
  manual** — um único registro `ExchangeRateConfig.usdToBrlRate`, atualizado
  de vez em quando pelo próprio usuário (dono do negócio), **não** uma
  cotação em tempo real via API de câmbio de terceiro. O job de
  `PricingConfig` lê essa taxa no momento do cálculo e grava o valor
  efetivamente usado em `PricingConfig.usdToBrlRateUsed`, para que a linha
  histórica de um período preserve a taxa que gerou aquele
  `avgCostPerSaleBrl` mesmo que a taxa manual mude depois.
- **Alternatives considered**: recalcular o componente de custo operacional
  em tempo real a cada orçamento (rejeitado — instável e caro de calcular a
  cada request; o negócio pediu explicitamente um valor "vigente" estável
  entre recálculos periódicos, não um número que muda a cada geração);
  guardar só o valor mais recente sem histórico (rejeitado — requisito
  explícito do usuário é rastrear a evolução mês a mês); cotação em tempo
  real via API de câmbio de terceiro (rejeitado explicitamente pelo usuário
  para v1 — quer controle manual sobre esse número, não uma dependência
  externa adicional).

## Assumptions carregadas do spec (sem pesquisa adicional necessária)

- Volume inicial de usuários simultâneos: baixo/médio (não especificado
  pelo negócio); nenhuma decisão de escala horizontal é tomada neste plano.
- Infraestrutura de deploy: fora de escopo (Constituição, Restrições
  Adicionais).
