import { Module, OnModuleInit } from "@nestjs/common";
import { BullModule, InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { QuotesController } from "./quotes.controller";
import { QuotesService } from "./quotes.service";
import { PricingConfigService } from "./pricing-config.service";
import { QuotePricingRulesService } from "./quote-pricing-rules.service";
import { PricingConfigRecalcProcessor, PRICING_CONFIG_RECALC_QUEUE, PRICING_CONFIG_RECALC_REPEAT_JOB_ID } from "./pricing-config-recalc.processor";
import { RecallModule } from "../recall/recall.module";

@Module({
  imports: [BullModule.registerQueue({ name: PRICING_CONFIG_RECALC_QUEUE }), RecallModule],
  controllers: [QuotesController],
  providers: [QuotesService, PricingConfigService, QuotePricingRulesService, PricingConfigRecalcProcessor],
  exports: [PricingConfigService, QuotePricingRulesService]
})
export class QuotesModule implements OnModuleInit {
  constructor(
    @InjectQueue(PRICING_CONFIG_RECALC_QUEUE) private readonly recalcQueue: Queue,
    private readonly pricingRules: QuotePricingRulesService
  ) {}

  async onModuleInit() {
    // Cadência mensal (research.md #10): 03:00 do dia 1 de cada mês,
    // recalculando o mês fechado imediatamente anterior. Um cron
    // pattern (não "every") evita gerar mais de uma linha de
    // PricingConfig por período.
    await this.recalcQueue.add(
      "recalculate",
      {},
      { jobId: PRICING_CONFIG_RECALC_REPEAT_JOB_ID, repeat: { pattern: "0 3 1 * *" } }
    );
    await this.pricingRules.ensureSeeded();
  }
}
