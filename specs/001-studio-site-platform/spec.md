# Feature Specification: Foundrix — Site + Studio (e-commerce de impressão 3D personalizada)

**Feature Branch**: `001-studio-site-platform`

**Created**: 2026-07-17

**Status**: Draft

**Input**: User description: "Construir a Foundrix, uma plataforma de e-commerce de impressão 3D personalizada, dividida em duas partes: 'Site' (landing page, branding, catálogo de produtos prontos e checkout Stripe) e 'Studio' (fluxo de personalização: upload de foto → prompt → cartoonização → transformação 3D → orçamento → pagamento). Inclui biblioteca de peças já impressas, orçamentos automáticos e manuais, acompanhamento de pedido, pagamento via Stripe com sinal ou integral, loja de produtos prontos, e painel administrativo com modo Operação e modo Negócio."

## Clarifications

### Session 2026-07-17

- Q: Qual o percentual mínimo do sinal (pagamento parcial) que libera o pedido para produção, e o modelo 3D final exige especificamente pagamento integral confirmado? → A: ~~Sinal mínimo de 50%~~ **Superado em revisão do usuário**: não existe sinal/pagamento parcial no Studio. O Studio segue o modelo padrão de e-commerce (igual a um marketplace tradicional) — o pagamento é sempre integral (100%) e confirmado via Stripe antes de qualquer início de produção ou geração do modelo final. Ver FR-008/FR-009.
- Q: Qual o critério técnico que classifica um modelo 3D como "problemático" para aprovação manual do operador? → A: Qualquer uma das condições: (a) o provider de geração 3D retorna falha ou confiança abaixo do limiar aceitável, (b) checagem geométrica básica detecta malha não-manifold, ou (c) espessura de parede abaixo do mínimo imprimível para o material selecionado (assunção minha, confirmada pelo usuário sem alterações).
- Q: Por quanto tempo o sistema retém a foto original e a versão cartoon de um cliente cadastrado após o pedido ser concluído? → A: A foto original enviada é apagada em até 30 dias após a conclusão do pedido; a versão cartoon aprovada (já estilizada, menor sensibilidade) é retida indefinidamente enquanto a conta existir, para suporte a reimpressão e histórico do cliente (assunção minha, confirmada pelo usuário sem alterações).
- Q: Durante o checkout do catálogo de produtos prontos, o estoque é reservado temporariamente para quem iniciou o pagamento, ou fica livre para outros compradores até a confirmação? → A: ~~Reserva temporária durante o checkout~~ **Superado em revisão do usuário**: o catálogo de produtos prontos não tem checkout interno — a venda acontece em um marketplace externo (Shopee e, futuramente, outros). Não há reserva de estoque nossa a fazer; o campo de estoque no catálogo é apenas informativo/de disponibilidade. Ver FR-012, FR-013 e a entidade Item de Catálogo.
- Q: O que acontece quando os créditos gratuitos (1 cartoon + 1 preview 3D) se esgotam? → A: ~~Bloqueia a nova geração e oferece compra de créditos avulsos~~ **Superado em revisão do usuário**: não existe compra de crédito avulso — a plataforma tem um único tipo de compra (o checkout do Studio via Stripe). Ao esgotar as duas gerações gratuitas, qualquer nova geração é bloqueada definitivamente; o cliente segue apenas com a última tentativa já aprovada (para orçamento/pagamento) ou abandona o fluxo. O custo dessas gerações gratuitas — de quem fecha pedido e de quem não fecha — passa a ser absorvido no preço cobrado de quem fecha, via um componente de custo operacional calculado periodicamente (ver FR-023, FR-024 e a entidade Configuração de Precificação).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cliente personaliza uma peça do zero até o pagamento (Priority: P1)

Um cliente novo, sem cadastro prévio, envia uma foto no Studio, recebe uma versão cartoon dela em um estilo pré-definido da loja, visualiza um preview 3D interativo dessa versão, recebe um orçamento automático, e conclui o pagamento integral para encomendar a peça impressa.

**Why this priority**: É o motivo de existir da Foundrix — o diferencial de personalização é o que separa a loja de qualquer e-commerce de impressão 3D genérico. Sem esse fluxo completo, não há produto.

**Independent Test**: Pode ser testado de ponta a ponta por uma conta nova: enviar uma foto, escolher um estilo de cartoonização, visualizar o preview 3D, ver o orçamento gerado automaticamente e confirmar o pagamento — entrega valor sozinho, sem depender de nenhuma outra história.

**Acceptance Scenarios**:

1. **Given** um cliente sem cadastro chega ao Studio pela primeira vez, **When** ele envia uma foto e escolhe um estilo de cartoonização pré-definido, **Then** o sistema gera a versão cartoon gratuitamente e informa que essa foi sua geração gratuita.
2. **Given** uma versão cartoon já aprovada pelo cliente, **When** ele solicita a transformação 3D, **Then** o sistema gera um preview 3D interativo, gratuito na primeira vez, em qualidade reduzida e com marca d'água visível, sem permitir download do arquivo de produção.
3. **Given** um preview 3D gerado, **When** o cliente avança para orçamento, **Then** o sistema calcula automaticamente o valor somando (a) o componente base de tamanho/material/complexidade e (b) o custo operacional médio vigente por venda fechada, e exibe os dois componentes de forma agregada (não como linha detalhada de "IA") antes de qualquer cobrança.
4. **Given** um orçamento apresentado, **When** o cliente escolhe pagar via Stripe, **Then** o sistema cobra o valor integral em uma única transação e o pedido só é criado/confirmado após a confirmação desse pagamento — não existe opção de pagar parcialmente.
5. **Given** um pagamento confirmado pelo webhook do Stripe, **When** o job de geração do modelo final é executado, **Then** o arquivo 3D em qualidade de impressão é produzido e vinculado ao pedido, e a produção física só começa neste momento — nunca antes do pagamento integral.
6. **Given** um cliente que já usou sua geração cartoon e seu preview 3D gratuitos, **When** ele solicita uma nova geração de qualquer tipo, **Then** o sistema bloqueia a ação — sem oferecer compra de crédito avulso — e o cliente só pode prosseguir com a última tentativa já aprovada (orçamento/pagamento) ou abandonar o fluxo.

---

### User Story 2 - Cliente acompanha o andamento do próprio pedido personalizado (Priority: P2)

Depois de fechar um pedido personalizado no Studio, o cliente quer saber em que etapa a peça está — produção, impressão, envio — sem precisar perguntar para alguém.

**Why this priority**: Reduz ansiedade pós-compra e contato de suporte; é o que sustenta a confiança necessária para o cliente voltar a comprar. Só faz sentido depois que existe um pedido do Studio (depende indiretamente da P1), mas é testável de forma isolada com um pedido semeado manualmente.

**Independent Test**: Criar um pedido em qualquer status e verificar que a linha do tempo reflete o status atual e que uma mudança de status dispara notificação — sem precisar rodar o fluxo completo do Studio.

**Acceptance Scenarios**:

1. **Given** um pedido do Studio confirmado (pagamento integral já processado), **When** o cliente acessa o acompanhamento, **Then** ele vê uma linha do tempo com as etapas percorridas e a etapa atual destacada.
2. **Given** um pedido cuja etapa muda (ex.: de "em produção" para "enviado"), **When** a mudança é registrada pelo operador ou pelo sistema, **Then** o cliente recebe uma notificação sobre a mudança.

---

### User Story 3 - Cliente é direcionado ao marketplace para comprar um produto pronto do catálogo (Priority: P3)

Um cliente navega o catálogo de produtos prontos do Site (fotos, descrição, preço) na mesma identidade visual do restante do site, e ao clicar no botão de compra é redirecionado, em nova aba, para o anúncio correspondente em um marketplace externo (Shopee, e futuramente outros) — a transação em si acontece lá, fora da plataforma Foundrix.

**Why this priority**: É uma segunda fonte de receita (via marketplace) que não depende de nenhuma capacidade do Studio — pode ser construída e testada em paralelo, mas fica atrás da P1 porque não é o diferencial central do negócio nem gera dados de pedido próprios.

**Independent Test**: Navegar o catálogo e clicar no CTA de compra de um item, verificando que a URL correta do marketplace abre em nova aba — sem que nenhum carrinho, checkout ou pedido interno seja criado.

**Acceptance Scenarios**:

1. **Given** o catálogo de produtos prontos, **When** o cliente visualiza um item, **Then** ele vê foto, descrição e preço, sem nenhuma opção de carrinho interno.
2. **Given** um item do catálogo com URL de anúncio externo cadastrada, **When** o cliente clica no botão de compra, **Then** o sistema abre essa URL em nova aba, sem processar qualquer pagamento internamente.
3. **Given** um clique no botão de compra, **When** o evento ocorre, **Then** o sistema pode registrar um evento de analytics (clique/interesse no produto) — nunca um pedido, já que a confirmação da venda acontece fora da plataforma.

---

### User Story 4 - Recall automático recupera clientes que abandonaram o fluxo do Studio (Priority: P4)

Um cliente que viu o preview 3D mas não completou o pagamento recebe lembretes automáticos em intervalos crescentes até converter ou até o orçamento expirar.

**Why this priority**: Recupera receita que já existe no funil (o cliente já investiu tempo até o preview 3D), mas é uma otimização sobre a P1, não um bloqueador dela.

**Independent Test**: Simular um pedido/orçamento parado na etapa "preview 3D visto, sem pagamento" e verificar que os disparos de recall acontecem nos intervalos corretos (1h, 24h, 72h, 7 dias) até conversão ou expiração — sem depender de um fluxo real de pagamento.

**Acceptance Scenarios**:

1. **Given** um cliente que viu o preview 3D e não avançou para pagamento, **When** 1 hora se passa sem conversão, **Then** o sistema dispara o primeiro recall (e-mail/notificação).
2. **Given** o primeiro recall disparado sem conversão, **When** os intervalos de 24h, 72h e 7 dias se cumprem sucessivamente, **Then** cada recall subsequente é disparado, até o cliente converter ou o orçamento expirar (7 dias corridos).
3. **Given** um cliente que converte após receber um recall, **When** o pagamento é confirmado, **Then** nenhum recall adicional é disparado para aquele orçamento.

---

### User Story 5 - Operador gerencia a produção do Studio e aprova modelos problemáticos (Priority: P5)

Um operador da loja usa o painel administrativo (modo Operação, desktop) para ver a fila de produção e o status de todos os pedidos do Studio, aprovar manualmente modelos 3D que o sistema sinalizou como problemáticos, e acompanhar a disponibilidade informativa dos itens do catálogo.

**Why this priority**: Sem essa tela, os pedidos gerados pela User Story 1 não têm como ser operacionalizados no mundo físico — mas ela só entrega valor depois que existem pedidos fluindo.

**Independent Test**: Popular a fila de produção com dados de teste e verificar que o operador consegue visualizar, filtrar por status e aprovar/rejeitar um modelo sinalizado, sem depender do fluxo real de geração por IA.

**Acceptance Scenarios**:

1. **Given** pedidos do Studio em diferentes etapas de produção, **When** o operador abre o modo Operação, **Then** ele vê a fila de produção e o status de cada pedido em uma tela única, desktop.
2. **Given** um modelo 3D sinalizado pelo sistema como problemático, **When** o operador revisa e aprova (ou rejeita) manualmente, **Then** o pedido avança (ou é bloqueado) de acordo com a decisão tomada.
3. **Given** o catálogo de produtos prontos, **When** o operador atualiza a disponibilidade informativa de um item, **Then** o valor refletido no catálogo do Site é atualizado de acordo (isso não afeta nem é afetado por nenhuma transação, já que a venda ocorre no marketplace externo).

---

### User Story 6 - Administrador de negócio enxerga funil, custo e efetividade em um painel único (Priority: P6)

Um administrador do negócio acessa o modo Negócio do painel administrativo (desktop) e vê, em uma única tela, a conversão do funil do Studio, o custo por venda fechada vs. abandonada, a efetividade do recall, a receita por canal e o consumo de créditos por usuário.

**Why this priority**: É informação gerencial que orienta decisões de investimento e precificação, mas depende de dados já gerados pelas histórias anteriores (P1, P4) para ter conteúdo significativo — por isso vem depois delas na ordem de entrega, embora seja igualmente crítica para o negócio a longo prazo.

**Independent Test**: Popular o histórico com pedidos do Studio fechados, abandonados e reconvertidos por recall, e verificar que o painel calcula corretamente conversão, custo por venda e efetividade de recall — sem depender de tráfego real.

**Acceptance Scenarios**:

1. **Given** um histórico de pedidos do Studio e tentativas de geração no mês, **When** o administrador abre o modo Negócio, **Then** ele vê a taxa de conversão do funil e o custo efetivo por venda fechada no mesmo painel, sem precisar cruzar fontes separadas — incluindo, com destaque, qual é o custo médio **vigente** que está sendo aplicado nos preços cobrados agora (não só a série histórica por período).
2. **Given** campanhas de recall disparadas no período, **When** o administrador consulta a efetividade de recall, **Then** o painel mostra quantos recalls resultaram em conversão, segmentado por etapa de abandono.
3. **Given** consumo de créditos por geração, **When** o administrador consulta consumo por usuário, **Then** o painel exibe o total de créditos usados e o custo associado por usuário/período.
4. **Given** cliques registrados no catálogo (marketplace), **When** o administrador consulta receita por canal, **Then** o painel mostra a receita confirmada do Studio (via Stripe) separada dos cliques/interesse gerados no catálogo — sem apresentar estes últimos como venda confirmada, já que a plataforma não recebe confirmação da transação feita no marketplace externo.

---

### User Story 7 - Cliente navega a biblioteca de peças já impressas (Priority: P7)

Um visitante do Site navega uma biblioteca de peças que já foram impressas para outros clientes, com filtros, para se inspirar antes de decidir personalizar a própria peça ou comprar do catálogo.

**Why this priority**: É conteúdo de apoio à decisão de compra (prova social/inspiração), não um caminho transacional em si — a loja funciona sem ela, mas ela reforça a conversão das demais histórias.

**Independent Test**: Popular a biblioteca com peças de exemplo e verificar que os filtros (ex.: categoria, material, estilo) retornam os resultados esperados, isoladamente do restante do site.

**Acceptance Scenarios**:

1. **Given** a biblioteca de peças já impressas, **When** o visitante aplica um filtro, **Then** apenas as peças que atendem ao critério são exibidas.
2. **Given** uma peça na biblioteca, **When** o visitante a abre, **Then** ele vê detalhes suficientes para entender o que foi feito (sem expor dados do cliente original que a encomendou).

### Edge Cases

- O que acontece quando o provider externo de geração (cartoon ou 3D) falha ou expira o tempo de resposta? O crédito e o custo já devem ser registrados na mesma transação que registra a falha, nunca depois.
- O que acontece quando um cliente com sessão anônima (sem cadastro) atinge as 24h de expiração no meio do fluxo? A imagem enviada não deve ser persistida além desse prazo, e o progresso é perdido.
- O que acontece quando o crédito gratuito do cliente se esgota (já usou a geração de cartoon e o preview 3D gratuitos)? Qualquer nova geração é bloqueada definitivamente — sem oferta de compra de crédito avulso — mas a navegação pelo restante do site permanece livre; o cliente segue apenas com a última tentativa já aprovada.
- O que acontece quando o job periódico de recálculo do custo médio por venda roda num período sem nenhum pedido fechado (divisão por zero)? O sistema mantém o valor do período vigente anterior (carry-forward) em vez de zerar o componente de custo operacional ou falhar o cálculo — ver FR-023 e a suposição registrada sobre isso.
- O que acontece quando um cliente gera um orçamento antes de o job de recálculo ter rodado pela primeira vez (nenhuma Configuração de Precificação existe ainda)? O componente de custo operacional é tratado como zero nesse período inicial — o orçamento não falha nem fica bloqueado por falta de histórico.
- O que acontece quando um orçamento (automático ou manual) expira sem pagamento? Ele deixa de ser válido para pagamento direto, mas pode ser reaberto via link de recall.
- O que acontece se um cliente tentar acessar diretamente a URL de um arquivo 3D de produção antes da confirmação de pagamento? O acesso deve ser negado, independentemente de outras condições.
- O que acontece com os recalls de um orçamento depois que ele expira aos 7 dias sem conversão? Os disparos futuros são cancelados; o histórico de tentativas permanece para a análise de funil (User Story 6).
- O que acontece quando um cliente clica no CTA de compra de um item do catálogo mas fecha a aba do marketplace sem concluir a compra? Nenhum pedido é criado ou atualizado — no máximo, o clique já registrado permanece como dado de analytics, sem qualquer confirmação de venda associada.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST permitir que qualquer visitante (com ou sem cadastro) envie uma foto no Studio e escolha entre estilos de cartoonização pré-definidos pela loja — nunca um prompt livre digitado pelo usuário. Upload e cartoon permanecem 100% anônimos (sem pedir e-mail).
- **FR-002**: O sistema MUST conceder gratuitamente exatamente uma geração de cartoon e um preview 3D por conta/sessão — a plataforma não tem mecanismo de compra ou consumo de crédito adicional; esgotadas essas duas gerações gratuitas, nenhuma geração adicional de qualquer tipo é permitida (ver FR-019).
- **FR-025** *(adicionado nesta rodada)*: O sistema MUST capturar o e-mail do cliente — sem exigir senha nem cadastro completo — imediatamente antes de iniciar a geração do preview 3D (a etapa de maior custo do fluxo), e MUST usar esse mesmo e-mail para o recall (FR-010) caso o cliente abandone o fluxo depois desta etapa. O cliente que já tinha uma tentativa de cartoon anônima MUST ter essa tentativa (e o respectivo controle de crédito gratuito) associada à conta recém-identificada, nunca duplicada nem perdida. O checkout (FR-005/FR-009) MUST completar o cadastro dessa mesma conta (definindo senha) em vez de solicitar o e-mail novamente ou criar um segundo registro.
- **FR-003**: O sistema MUST exibir todo preview 3D em qualidade decimada/reduzida e com marca d'água, e MUST impedir que esse preview seja extraído ou baixado como arquivo pronto para impressão.
- **FR-004**: O sistema MUST calcular um orçamento automático somando (a) um componente base de tamanho, material e complexidade e (b) o custo operacional médio vigente por venda fechada (FR-023), antes de qualquer cobrança ao cliente.
- **FR-005**: O sistema MUST permitir a criação de orçamentos manuais para pedidos customizados, com a mesma validade e mecanismo de reabertura dos orçamentos automáticos.
- **FR-006**: Todo orçamento (automático ou manual) MUST expirar 7 dias corridos após sua geração, e MUST ser reaberto apenas por meio de um link de recall.
- **FR-007**: O sistema MUST registrar `creditsUsed` e `costUsd` na mesma transação que registra o resultado de qualquer geração (cartoon, preview 3D, ou final) — inclusive em caso de falha do provider externo, nunca como um passo posterior.
- **FR-008**: O sistema MUST impedir tanto o início da produção física quanto a geração/liberação do modelo 3D final em qualidade de impressão até que o pagamento integral (100%) do pedido esteja confirmado pelo webhook do Stripe. Não existe conceito de sinal/pagamento parcial no Studio — a cobrança é sempre do valor total do orçamento, de uma vez, antes de qualquer produção começar (mesmo modelo de um e-commerce/marketplace padrão).
- **FR-009**: O sistema MUST processar o pagamento do Studio via Stripe como uma cobrança única do valor integral do orçamento — não há suporte a pagamento parcial/sinal.
- **FR-010**: O sistema MUST disparar recall (e-mail/notificação) para orçamentos abandonados após o preview 3D, em intervalos crescentes de 1h, 24h, 72h e 7 dias, interrompendo os disparos assim que houver conversão ou expiração do orçamento.
- **FR-011**: O sistema MUST manter uma biblioteca navegável de peças já impressas, com filtros (categoria, material, estilo), sem expor dados de identificação do cliente original que encomendou cada peça.
- **FR-012**: O sistema MUST exibir o catálogo de produtos prontos (fotos, descrição, preço) no Site, na mesma identidade visual do restante do site, sem processar carrinho ou checkout interno para esses itens.
- **FR-013**: O sistema MUST armazenar, para cada item do catálogo, uma URL externa do anúncio correspondente em um marketplace (ex. Shopee); o botão de compra MUST abrir essa URL em nova aba, e MAY registrar o clique como um evento de analytics — nunca como um pedido, já que a confirmação da venda ocorre fora da plataforma.
- **FR-014**: O sistema MUST exibir ao cliente uma linha do tempo de status para qualquer pedido do Studio e MUST notificá-lo a cada mudança de status. Itens do catálogo não geram pedido interno e, portanto, não têm acompanhamento de status na plataforma.
- **FR-015**: O sistema MUST fornecer um painel administrativo em modo Operação (desktop) com fila de produção e status de todos os pedidos do Studio, aprovação manual de modelos 3D sinalizados como problemáticos, e gestão da disponibilidade informativa dos itens do catálogo (sem vínculo com nenhuma transação, já que a venda ocorre no marketplace externo).
- **FR-016**: O sistema MUST sinalizar automaticamente modelos 3D como "problemáticos" para aprovação manual do operador quando qualquer uma destas condições ocorrer: o provider de geração 3D retorna falha ou confiança abaixo do limiar aceitável; a checagem geométrica básica detecta malha não-manifold; ou a espessura de parede fica abaixo do mínimo imprimível para o material selecionado.
- **FR-017**: O sistema MUST fornecer um painel administrativo em modo Negócio (desktop) com conversão de funil do Studio, custo por venda fechada vs. abandonada, efetividade de recall, receita por canal e consumo de créditos por usuário, em uma única tela. A receita por canal MUST distinguir claramente a receita confirmada do Studio (via Stripe) dos cliques/interesse gerados no catálogo (marketplace externo), nunca apresentando estes últimos como venda confirmada. O custo por venda MUST exibir com destaque o valor **vigente** (o mesmo que está sendo aplicado nos orçamentos calculados agora, FR-023) além da série histórica por período.
- **FR-018**: O sistema MUST expirar sessões anônimas (sem cadastro) após 24h, sem persistir a imagem enviada além desse prazo.
- **FR-019**: O sistema MUST bloquear qualquer nova geração assim que as duas gerações gratuitas (cartoon e preview 3D) tiverem sido usadas — sem oferecer nenhuma forma de compra de crédito avulso, já que a plataforma tem um único tipo de compra (o checkout do Studio). O cliente segue apenas com a última tentativa já aprovada (para orçamento/pagamento) ou abandona o fluxo; a navegação pelo restante do site permanece livre.
- **FR-020**: O sistema MUST tratar todos os valores monetários em BRL, no formato `R$ 0.000,00` (vírgula decimal, prefixo R$, sem espaço).
- **FR-021**: O sistema MUST manter um histórico auditável de fechamento vs. abandono por etapa do funil do Studio, disponível para a análise do painel de Negócio.
- **FR-022**: O sistema MUST apagar a foto original enviada por um cliente cadastrado em até 30 dias após a conclusão do pedido correspondente, mantendo a versão cartoon aprovada retida indefinidamente enquanto a conta existir.
- **FR-023**: O sistema MUST recalcular periodicamente (ex. mensal) o custo operacional médio por venda fechada — somando o custo de todas as tentativas de geração do período (de pedidos fechados e não fechados) e dividindo pelo número de pedidos do Studio fechados no mesmo período — e MUST manter um histórico consultável desse valor por período (não apenas o valor mais recente). Se um período fechar sem nenhum pedido fechado (divisão por zero), o sistema MUST manter o valor vigente do período anterior em vez de zerar ou falhar o cálculo.
- **FR-024**: O orçamento automático MUST exibir ao cliente o preço final decomposto em pelo menos dois componentes agregados — um componente base (tamanho/material/complexidade) e um componente de custo operacional (FR-023) — sem detalhar esse segundo componente como um custo de geração/IA por tentativa individual.

### Key Entities

- **Cliente/Conta**: pessoa que usa o Site e/ou o Studio. Três estados possíveis (reavaliação desta rodada): (1) sessão anônima (expira em 24h, sem cadastro, só até o cartoon); (2) **lead** — e-mail capturado antes do preview 3D (FR-025), sem senha, já com histórico de créditos/tentativas associado; (3) conta completa — mesma conta do estado (2) depois de definir senha no checkout, nunca um registro novo.
- **Ledger de Créditos**: rastreia, por conta, se a geração de cartoon gratuita e o preview 3D gratuito já foram usados; cada débito está associado a uma tentativa de geração específica. *Reavaliação desta rodada*: não existe mais topo de crédito comprável — o ledger só controla as duas gerações gratuitas únicas, nunca um saldo reabastecível.
- **Tentativa de Geração**: registro de uma geração de cartoon, preview 3D ou modelo final — guarda o resultado, `creditsUsed`, `costUsd` e o provider utilizado, mesmo em caso de falha.
- **Orçamento**: valor calculado (automático) ou definido manualmente para um pedido customizado; tem data de criação, validade de 7 dias, e pode ser reaberto via link de recall. *Reavaliação desta rodada*: o valor automático passa a ser a soma de um componente base (tamanho/material/complexidade) e do componente de custo operacional vigente (Configuração de Precificação), guardados de forma rastreável para auditoria futura mesmo que o valor vigente mude depois.
- **Configuração de Precificação** *(entidade nova desta rodada)*: um registro histórico por período (ex. mensal) com o custo operacional médio por venda fechada daquele período — soma do custo de todas as tentativas de geração do período dividida pelo número de pedidos do Studio fechados no mesmo período. O registro mais recente é o valor **vigente**, aplicado a todo orçamento automático calculado a partir de então; os registros anteriores formam a série histórica exibida no painel de Negócio.
- **Configuração de Câmbio** *(entidade nova desta rodada)*: um valor único (não histórico) de taxa USD→BRL, atualizado manualmente pelo dono do negócio de vez em quando — nunca uma cotação em tempo real de terceiro. Cada registro de Configuração de Precificação guarda a taxa que estava vigente no momento em que foi calculado, preservando o histórico mesmo que esse valor manual mude depois.
- **Pedido**: unidade de compra **exclusiva do Studio** (personalizado); tem status ao longo de uma linha do tempo, um único pagamento integral via Stripe, e vínculo com o arquivo 3D final (só preenchido pós-pagamento confirmado). *Reavaliação desta rodada*: deixou de representar também compras de catálogo — produtos prontos não geram Pedido, já que a venda acontece no marketplace externo.
- **Pagamento/Transação**: registro de cobrança via Stripe, vinculado a um Pedido do Studio; sempre integral (não há mais modalidade parcial/sinal).
- **Campanha de Recall**: sequência de disparos (1h/24h/72h/7 dias) vinculada a um orçamento abandonado; encerra por conversão ou expiração.
- **Item de Catálogo**: produto pronto exibido no Site (fotos, descrição, preço, disponibilidade informativa) com uma URL externa do anúncio no marketplace; não tem estoque reservável nem preço processado internamente — a transação real acontece fora da plataforma.
- **Evento de Clique em Produto (Catálogo)** *(entidade nova desta rodada, substitui o que seria um "StoreOrder")*: registro opcional de analytics de um clique no botão de compra de um Item de Catálogo — guarda produto, timestamp e, quando disponível, conta/sessão de origem; **não representa uma venda confirmada** e não tem status, pagamento ou linha do tempo associados.
- **Item de Biblioteca**: peça já impressa, exibida publicamente com filtros, sem dados de identificação do cliente original.
- **Item de Fila de Produção**: unidade de trabalho operacional vinculada a um Pedido do Studio, usada pelo painel Operação.
- **Métrica de Funil/Negócio**: agregação por etapa do funil do Studio (upload, cartoon, preview 3D, orçamento, pagamento) usada para calcular conversão, custo por venda e efetividade de recall; trata cliques do catálogo como métrica separada, não como receita confirmada.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um cliente novo completa o fluxo completo do Studio (upload até confirmação de pagamento) sem qualquer assistência humana em pelo menos 90% das tentativas que chegam à etapa de orçamento.
- **SC-002**: Um administrador de negócio consegue visualizar, em um único painel e sem cruzar fontes externas, a conversão do funil do mês e o custo efetivo por venda fechada.
- **SC-003**: Nenhum arquivo 3D em qualidade de impressão fica acessível a um cliente antes da confirmação de pagamento — verificável por auditoria contínua, com tolerância zero.
- **SC-004**: O orçamento automático é apresentado ao cliente em até 5 minutos após o envio da foto, sem intervenção manual.
- **SC-005**: Ao menos 15% dos orçamentos abandonados após o preview 3D convertem em pagamento dentro da janela de recall (7 dias).
- **SC-006**: 100% das sessões anônimas expiradas não retêm a imagem originalmente enviada, verificável por auditoria de dados.

## Assumptions

**Decisões confirmadas pelo usuário (não sujeitas a revisão nesta rodada):**

- Créditos grátis: 1 geração de cartoon + 1 preview 3D grátis por conta. Gerações adicionais de qualquer tipo consomem crédito, exibido antes da ação.
- Moeda: BRL, formato `R$ 0.000,00`.
- Validade do orçamento (automático ou manual): 7 dias corridos a partir da geração.
- Sessão anônima (sem cadastro): expira em 24h, sem persistir a imagem enviada.
- Crédito gratuito esgotado: bloqueia qualquer nova geração, sem oferta de compra de crédito avulso (não existe esse tipo de compra na plataforma); cliente segue com a última tentativa aprovada ou abandona; navegação pelo restante do site não é bloqueada. *(Substitui a decisão anterior desta mesma lista — ver "Correções aplicadas" abaixo.)*
- Retenção de dados: foto original apagada em até 30 dias pós-pedido; cartoon aprovado retido indefinidamente enquanto a conta existir.
- Critério de modelo 3D "problemático": falha/baixa confiança do provider, malha não-manifold, ou parede abaixo da espessura mínima imprimível.
- Canal de notificação: e-mail obrigatório como canal primário, com notificação in-app como complemento quando o cliente estiver autenticado.
- Biblioteca de peças já impressas: exibe apenas peças de pedidos já concluídos (entregues ou em produção avançada), nunca pedidos em aberto/abandonados.

**Correções aplicadas nesta rodada (substituem decisões anteriores desta mesma sessão de clarificação):**

- **Sem sinal/pagamento parcial no Studio**: removido totalmente o conceito de sinal (era 50% na rodada anterior). O Studio segue o modelo padrão de e-commerce/marketplace: cobrança integral via Stripe, confirmada antes de qualquer início de produção ou geração do modelo final. Ver FR-008, FR-009, Pedido e Pagamento/Transação.
- **Catálogo sem checkout interno**: o catálogo de produtos prontos (FEATURE 6) não tem mais carrinho nem checkout próprio. O Site exibe o produto e o CTA de compra redireciona para o anúncio no marketplace externo (Shopee, e futuramente outros); a venda em si acontece lá. Isso torna a antiga suposição de "reserva de estoque durante o checkout" obsoleta — removida. A entidade que antes seria um "Pedido de catálogo" (ou "StoreOrder") foi substituída por **Evento de Clique em Produto**, um registro de analytics opcional sem status, pagamento ou vínculo de produção. Consequência direta: o painel de Negócio (User Story 6, FR-017) agora reporta receita de catálogo apenas como cliques/interesse, nunca como venda confirmada — não temos essa confirmação vinda do marketplace externo nesta fase.
- **Sem compra de crédito avulso; custo absorvido no preço de quem fecha**: removida qualquer menção a comprar créditos extras — a plataforma tem um único tipo de compra (checkout do Studio via Stripe). O custo das duas gerações gratuitas por conta (de quem fecha pedido e de quem não fecha) passa a ser recuperado via um componente de custo operacional somado ao preço do orçamento automático, recalculado periodicamente (FR-023/FR-024, entidade Configuração de Precificação). Isso muda o que antes era só um relatório do painel de Negócio (custo por venda) em um insumo ativo de precificação.
- **Conversão USD→BRL fixa e manual**: `costUsd` das tentativas de geração é registrado em USD (custo dos providers externos), mas todo o restante da plataforma opera em BRL (FR-020). A conversão usa uma taxa fixa configurável manualmente pelo dono do negócio de vez em quando (entidade `Configuração de Câmbio`) — nunca uma cotação em tempo real de API de terceiro. Cada período do custo operacional guarda a taxa que foi efetivamente usada naquele cálculo, para preservar o histórico mesmo que a taxa manual mude depois.
- **Conta completa não é mais só no checkout — e-mail entra antes do preview 3D**: a decisão original desta implementação ("conta completa só no checkout") foi corrigida pelo usuário porque quebrava a Feature 4 (recall): quem abandona entre o preview 3D e o checkout precisa ter um e-mail registrado, senão não há para quem mandar o recall. Novo gate: upload+cartoon continuam 100% anônimos; o e-mail é capturado (sem senha) imediatamente antes do preview 3D — a etapa mais cara (Meshy) e o ponto que mais separa curioso de comprador; o checkout completa a MESMA conta com senha, nunca cria um segundo registro. Ver FR-025.

**Suposições próprias adicionais desta rodada (a validar):**

- **Fallback de período sem venda fechada**: quando o job de recálculo roda num período com zero pedidos fechados (divisão por zero), assumi que o sistema mantém o valor vigente do período anterior em vez de zerar o componente ou falhar o cálculo — opção mais conservadora quanto a não deixar de recuperar custo real já incorrido.
- **Cadência do job de recálculo**: assumi mensal, como sugerido pelo usuário ("ex. mensal") — não foi fixado como requisito rígido; pode virar configurável em `/speckit-tasks`/implementação sem precisar de nova rodada de spec.
