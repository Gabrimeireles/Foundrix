import { INestApplication } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PricingConfigService } from "../src/modules/quotes/pricing-config.service";
import { PrismaService } from "../src/prisma/prisma.service";

/**
 * Os testes deste arquivo não fazem cleanup do banco compartilhado de
 * dev (fora de escopo desta rodada) — por isso cada teste ancora sua
 * janela de período bem apertada ao redor do instante em que ELE MESMO
 * insere os fixtures, em vez de usar datas fixas ou janelas largas, que
 * colidiriam com dados de execuções anteriores da suíte.
 */
describe("PricingConfigService.recalculate (FR-023 — precificação ativa)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let pricingConfig: PricingConfigService;

  beforeEach(async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    pricingConfig = app.get(PricingConfigService);
    await prisma.exchangeRateConfig.upsert({ where: { id: "singleton" }, update: { usdToBrlRate: 5 }, create: { id: "singleton", usdToBrlRate: 5 } });
    // getCurrentOperationalCost()/o carry-forward em recalculate() olham
    // pro PricingConfig mais recente GLOBALMENTE (sem escopo por teste) —
    // zera a tabela antes de cada teste pra não depender de quanto tempo
    // passou desde a última vez que a suíte rodou nesta base compartilhada.
    await prisma.pricingConfig.deleteMany({});
  });

  afterEach(async () => {
    await app?.close();
  });

  it("soma o costUsd de TODAS as tentativas do período (fechadas ou não) ÷ pedidos fechados no mesmo período", async () => {
    // Todos os fixtures abaixo usam EXATAMENTE este timestamp (não o
    // horário real da query) — a janela do período pode então ser
    // apertada ao milissegundo, o que exclui por construção qualquer
    // Order/Payment de outro arquivo de teste rodando na mesma base
    // compartilhada (cujo createdAt real jamais bate esse valor exato).
    const withinPeriod = new Date();
    const periodStart = withinPeriod;
    const periodEnd = new Date(withinPeriod.getTime() + 1);

    const user = await prisma.user.create({ data: { email: uniqueEmail("pricing"), passwordHash: "x" } });

    // 3 tentativas de geração no período — total costUsd = 0.10 + 0.20 + 0.05 = 0.35
    await prisma.generationAttempt.createMany({
      data: [
        { userId: user.id, stage: "CARTOON", status: "DONE", provider: "fake", costUsd: new Prisma.Decimal(0.1), createdAt: withinPeriod },
        { userId: user.id, stage: "PREVIEW_3D", status: "DONE", provider: "fake", costUsd: new Prisma.Decimal(0.2), createdAt: withinPeriod },
        { userId: user.id, stage: "CARTOON", status: "FAILED", provider: "fake", costUsd: new Prisma.Decimal(0.05), createdAt: withinPeriod }
      ]
    });

    // 1 único pedido fechado (pago) no período.
    const quote = await prisma.quote.create({
      data: {
        userId: user.id,
        size: "SMALL",
        material: "PLA",
        complexity: "SIMPLE",
        basePriceBrl: new Prisma.Decimal(100),
        operationalCostBrl: new Prisma.Decimal(0),
        priceBrl: new Prisma.Decimal(100),
        expiresAt: new Date(withinPeriod.getTime() + 7 * 24 * 60 * 60 * 1000),
        createdAt: withinPeriod
      }
    });
    const order = await prisma.order.create({ data: { userId: user.id, quoteId: quote.id, createdAt: withinPeriod } });
    await prisma.payment.create({
      data: { orderId: order.id, stripePaymentId: `pi_pricing_${order.id}`, amountBrl: new Prisma.Decimal(100), status: "succeeded", createdAt: withinPeriod }
    });

    const config = await pricingConfig.recalculate(periodStart, periodEnd);

    expect(config.closedOrdersCount).toBe(1);
    expect(Number(config.totalGenerationCostUsd)).toBeCloseTo(0.35, 4);
    expect(Number(config.avgCostPerSaleUsd)).toBeCloseTo(0.35, 4); // ÷ 1 pedido fechado
    expect(Number(config.usdToBrlRateUsed)).toBeCloseTo(5, 4);
    expect(Number(config.avgCostPerSaleBrl)).toBeCloseTo(0.35 * 5, 2);
  });

  it("faz carry-forward do vigente anterior quando o período não tem nenhum pedido fechado (evita divisão por zero)", async () => {
    // computedAt no futuro — garante ser o "vigente" na hora do
    // carry-forward, mesmo com outras linhas de PricingConfig (deste ou
    // de outros arquivos/rodadas) já existindo com computedAt = agora.
    const futureComputedAt = new Date(Date.now() + 5 * 60 * 1000);
    const previous = await prisma.pricingConfig.create({
      data: {
        periodStart: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        totalGenerationCostUsd: new Prisma.Decimal(10),
        closedOrdersCount: 5,
        avgCostPerSaleUsd: new Prisma.Decimal(2),
        usdToBrlRateUsed: new Prisma.Decimal(5),
        avgCostPerSaleBrl: new Prisma.Decimal(10),
        computedAt: futureComputedAt
      }
    });

    // Janela no futuro — nenhum outro teste grava Order/Payment com
    // createdAt futuro, então é garantidamente vazia (diferente de uma
    // janela no passado recente, que pode colidir com o webhook de
    // pagamento de outro arquivo de teste rodando poucos segundos antes).
    const emptyPeriodStart = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const emptyPeriodEnd = new Date(Date.now() + 24 * 60 * 60 * 1000 + 1000);

    const config = await pricingConfig.recalculate(emptyPeriodStart, emptyPeriodEnd);

    expect(config.closedOrdersCount).toBe(0);
    expect(Number(config.avgCostPerSaleUsd)).toBeCloseTo(Number(previous.avgCostPerSaleUsd), 4);
  });

  it("o valor vigente (getCurrentOperationalCost) é sempre o PricingConfig mais recente por computedAt", async () => {
    // computedAt cada vez mais no futuro — garante ordem determinística
    // e "ser o mais recente" independentemente de outras linhas já
    // existentes (deste arquivo ou de rodadas anteriores da suíte).
    const olderComputedAt = new Date(Date.now() + 10 * 60 * 1000);
    const latestComputedAt = new Date(Date.now() + 20 * 60 * 1000);

    await prisma.pricingConfig.create({
      data: {
        periodStart: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        totalGenerationCostUsd: new Prisma.Decimal(1),
        closedOrdersCount: 1,
        avgCostPerSaleUsd: new Prisma.Decimal(1),
        usdToBrlRateUsed: new Prisma.Decimal(5),
        avgCostPerSaleBrl: new Prisma.Decimal(5),
        computedAt: olderComputedAt
      }
    });
    const latest = await prisma.pricingConfig.create({
      data: {
        periodStart: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(),
        totalGenerationCostUsd: new Prisma.Decimal(3),
        closedOrdersCount: 1,
        avgCostPerSaleUsd: new Prisma.Decimal(3),
        usdToBrlRateUsed: new Prisma.Decimal(5),
        avgCostPerSaleBrl: new Prisma.Decimal(15),
        computedAt: latestComputedAt
      }
    });

    const current = await pricingConfig.getCurrentOperationalCost();
    expect(current.pricingConfigId).toBe(latest.id);
    expect(Number(current.operationalCostBrl)).toBeCloseTo(15, 2);
  });
});
