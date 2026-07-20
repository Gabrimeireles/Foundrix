import { Injectable } from "@nestjs/common";
import { Prisma, PricingConfig } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

const DEFAULT_EXCHANGE_RATE = new Prisma.Decimal(5.0);

/**
 * [PRECIFICAÇÃO ATIVA] FR-023 — recalcula periodicamente o custo
 * operacional médio por venda fechada (soma de TODO custo de geração do
 * período, fechado ou não, dividido pelos pedidos do Studio fechados no
 * mesmo período) e grava como uma nova linha histórica de
 * `PricingConfig`. A mais recente é a "vigente", consumida por
 * QuoteService (T028) e pelo painel de Negócio (T068, fora do MVP).
 */
@Injectable()
export class PricingConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async recalculate(periodStart: Date, periodEnd: Date): Promise<PricingConfig> {
    const costAgg = await this.prisma.generationAttempt.aggregate({
      _sum: { costUsd: true },
      where: { createdAt: { gte: periodStart, lt: periodEnd } }
    });
    const totalGenerationCostUsd = costAgg._sum.costUsd ?? new Prisma.Decimal(0);

    const closedOrdersCount = await this.prisma.order.count({
      where: { payment: { status: "succeeded", createdAt: { gte: periodStart, lt: periodEnd } } }
    });

    const exchangeRate = await this.getManualExchangeRate();

    let avgCostPerSaleUsd: Prisma.Decimal;
    if (closedOrdersCount === 0) {
      // Edge case do spec: sem venda fechada no período, carrega o
      // vigente anterior em vez de dividir por zero / zerar o componente.
      const previous = await this.prisma.pricingConfig.findFirst({ orderBy: { computedAt: "desc" } });
      avgCostPerSaleUsd = previous?.avgCostPerSaleUsd ?? new Prisma.Decimal(0);
    } else {
      avgCostPerSaleUsd = new Prisma.Decimal(totalGenerationCostUsd).dividedBy(closedOrdersCount);
    }
    const avgCostPerSaleBrl = avgCostPerSaleUsd.times(exchangeRate);

    return this.prisma.pricingConfig.create({
      data: {
        periodStart,
        periodEnd,
        totalGenerationCostUsd,
        closedOrdersCount,
        avgCostPerSaleUsd,
        usdToBrlRateUsed: exchangeRate,
        avgCostPerSaleBrl
      }
    });
  }

  /** Componente de custo operacional vigente (FR-004/FR-024) — 0 se nenhum PricingConfig existir ainda. */
  async getCurrentOperationalCost(): Promise<{ pricingConfigId: string | null; operationalCostBrl: Prisma.Decimal }> {
    const latest = await this.prisma.pricingConfig.findFirst({ orderBy: { computedAt: "desc" } });
    if (!latest) {
      return { pricingConfigId: null, operationalCostBrl: new Prisma.Decimal(0) };
    }
    return { pricingConfigId: latest.id, operationalCostBrl: latest.avgCostPerSaleBrl };
  }

  /** Linha vigente completa (painel de Negócio, T068) — null se nenhum PricingConfig existir ainda. */
  getCurrent(): Promise<PricingConfig | null> {
    return this.prisma.pricingConfig.findFirst({ orderBy: { computedAt: "desc" } });
  }

  /** Série histórica por período (painel de Negócio, T068), mais recente primeiro. */
  getHistory(take = 24): Promise<PricingConfig[]> {
    return this.prisma.pricingConfig.findMany({ orderBy: { computedAt: "desc" }, take });
  }

  /** Taxa USD→BRL fixa/manual (v1) — nunca uma cotação de terceiro em tempo real. */
  private async getManualExchangeRate(): Promise<Prisma.Decimal> {
    const config = await this.prisma.exchangeRateConfig.findFirst();
    return config?.usdToBrlRate ?? DEFAULT_EXCHANGE_RATE;
  }
}
