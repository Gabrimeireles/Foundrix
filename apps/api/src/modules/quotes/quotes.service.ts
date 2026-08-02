import { Injectable, NotFoundException } from "@nestjs/common";
import { GenerationStage, GenerationStatus, Prisma, Quote } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { PricingConfigService } from "./pricing-config.service";
import { calculateBasePriceBrl, QuoteComplexity, QuoteMaterial, QuoteSize } from "./quote-pricing";
import { QuotePricingRulesService } from "./quote-pricing-rules.service";
import { RecallSchedulerService } from "../recall/recall-scheduler.service";

const QUOTE_VALIDITY_DAYS = 7; // FR-006

@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingConfig: PricingConfigService,
    private readonly pricingRules: QuotePricingRulesService,
    private readonly recallScheduler: RecallSchedulerService
  ) {}

  /** FR-004/FR-024 — orçamento automático = componente base + custo operacional vigente. */
  async createAutomatic(
    userId: string,
    preview3dGenerationAttemptId: string,
    size: QuoteSize,
    material: QuoteMaterial,
    complexity: QuoteComplexity
  ): Promise<Quote> {
    const preview = await this.prisma.generationAttempt.findUnique({ where: { id: preview3dGenerationAttemptId } });
    const valid = !!preview && preview.stage === GenerationStage.PREVIEW_3D && preview.status === GenerationStatus.DONE && preview.userId === userId;
    if (!valid) {
      throw new NotFoundException("Preview 3D concluído não encontrado para esta conta");
    }

    const pricingMaps = await this.pricingRules.getMaps();
    const basePriceBrl = new Prisma.Decimal(calculateBasePriceBrl(pricingMaps, size, material, complexity));
    const { pricingConfigId, operationalCostBrl } = await this.pricingConfig.getCurrentOperationalCost();
    const priceBrl = basePriceBrl.plus(operationalCostBrl);

    const expiresAt = new Date(Date.now() + QUOTE_VALIDITY_DAYS * 24 * 60 * 60 * 1000);

    const quote = await this.prisma.quote.create({
      data: {
        userId,
        generationAttemptId: preview!.id,
        size,
        material,
        complexity,
        basePriceBrl,
        operationalCostBrl,
        pricingConfigId,
        priceBrl,
        expiresAt
      }
    });

    // FR-010 — a partir daqui o Quote já reflete "preview 3D visto"; se
    // não virar Order, o recall assume a partir de 1h.
    await this.recallScheduler.scheduleForQuote(quote.id);

    return quote;
  }

  async findById(id: string, userId: string): Promise<Quote> {
    const quote = await this.prisma.quote.findUnique({ where: { id } });
    if (!quote || quote.userId !== userId) throw new NotFoundException();
    return quote;
  }
}
