import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { PricingConfigService } from "./pricing-config.service";

export const PRICING_CONFIG_RECALC_QUEUE = "pricing-config-recalc";
export const PRICING_CONFIG_RECALC_REPEAT_JOB_ID = "pricing-config-recalc-monthly";

/**
 * Dispara mensalmente (agendado em QuotesModule.onModuleInit). Recalcula
 * o período fechado imediatamente anterior — ex.: ao rodar em qualquer
 * dia de julho, recalcula o mês de junho inteiro.
 */
@Processor(PRICING_CONFIG_RECALC_QUEUE)
export class PricingConfigRecalcProcessor extends WorkerHost {
  private readonly logger = new Logger(PricingConfigRecalcProcessor.name);

  constructor(private readonly pricingConfig: PricingConfigService) {
    super();
  }

  async process(_job: Job): Promise<void> {
    const { periodStart, periodEnd } = previousCalendarMonth(new Date());
    const config = await this.pricingConfig.recalculate(periodStart, periodEnd);
    this.logger.log(
      `PricingConfig recalculado para ${periodStart.toISOString()}–${periodEnd.toISOString()}: ` +
        `avgCostPerSaleBrl=${config.avgCostPerSaleBrl.toString()} (closedOrders=${config.closedOrdersCount})`
    );
  }
}

export function previousCalendarMonth(reference: Date): { periodStart: Date; periodEnd: Date } {
  const periodEnd = new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth(), 1));
  const periodStart = new Date(Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() - 1, 1));
  return { periodStart, periodEnd };
}
