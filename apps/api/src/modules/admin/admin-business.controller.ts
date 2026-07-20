import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { RolesGuard } from "./roles.guard";
import { Roles } from "./roles.decorator";
import { FunnelMetricsService } from "../analytics/funnel-metrics.service";
import { CostPerSaleService } from "../analytics/cost-per-sale.service";
import { RecallEffectivenessService } from "../analytics/recall-effectiveness.service";
import { RevenueByChannelService } from "../analytics/revenue-by-channel.service";
import { CreditUsageService } from "../analytics/credit-usage.service";
import { QuotePricingRulesService } from "../quotes/quote-pricing-rules.service";
import { UpdateQuotePricingRuleDto } from "./dto/update-quote-pricing-rule.dto";

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OPERATOR, UserRole.ADMIN)
export class AdminBusinessController {
  constructor(
    private readonly funnel: FunnelMetricsService,
    private readonly costPerSale: CostPerSaleService,
    private readonly recallEffectiveness: RecallEffectivenessService,
    private readonly revenueByChannel: RevenueByChannelService,
    private readonly creditUsage: CreditUsageService,
    private readonly quotePricingRules: QuotePricingRulesService
  ) {}

  @Get("admin/business/quote-pricing")
  getQuotePricingRules() {
    return this.quotePricingRules.findAll();
  }

  @Patch("admin/business/quote-pricing/:id")
  updateQuotePricingRule(@Param("id") id: string, @Body() dto: UpdateQuotePricingRuleDto, @CurrentUser() user: { id: string }) {
    return this.quotePricingRules.update(id, dto.value, user.id);
  }

  @Get("admin/business/funnel")
  getFunnel() {
    return this.funnel.getFunnel();
  }

  @Get("admin/business/cost-per-sale")
  getCostPerSale() {
    return this.costPerSale.get();
  }

  @Get("admin/business/revenue-by-channel")
  getRevenueByChannel() {
    return this.revenueByChannel.get();
  }

  @Get("admin/business/credit-usage")
  getCreditUsage() {
    return this.creditUsage.get();
  }

  @Get("admin/recall/effectiveness")
  getRecallEffectiveness() {
    return this.recallEffectiveness.get();
  }
}
