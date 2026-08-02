import { Module } from "@nestjs/common";
import { QuotesModule } from "../quotes/quotes.module";
import { FunnelMetricsService } from "./funnel-metrics.service";
import { CostPerSaleService } from "./cost-per-sale.service";
import { RecallEffectivenessService } from "./recall-effectiveness.service";
import { RevenueByChannelService } from "./revenue-by-channel.service";
import { CreditUsageService } from "./credit-usage.service";

@Module({
  imports: [QuotesModule],
  providers: [FunnelMetricsService, CostPerSaleService, RecallEffectivenessService, RevenueByChannelService, CreditUsageService],
  exports: [FunnelMetricsService, CostPerSaleService, RecallEffectivenessService, RevenueByChannelService, CreditUsageService]
})
export class AnalyticsModule {}
