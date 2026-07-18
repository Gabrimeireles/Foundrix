import { Injectable, NotFoundException } from "@nestjs/common";
import { GenerationStage, GenerationStatus, Prisma, Quote } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { PricingConfigService } from "./pricing-config.service";
import { calculateBasePriceBrl, QuoteComplexity, QuoteMaterial, QuoteSize } from "./quote-pricing";

const QUOTE_VALIDITY_DAYS = 7; // FR-006

@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingConfig: PricingConfigService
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

    const basePriceBrl = new Prisma.Decimal(calculateBasePriceBrl(size, material, complexity));
    const { pricingConfigId, operationalCostBrl } = await this.pricingConfig.getCurrentOperationalCost();
    const priceBrl = basePriceBrl.plus(operationalCostBrl);

    const expiresAt = new Date(Date.now() + QUOTE_VALIDITY_DAYS * 24 * 60 * 60 * 1000);

    return this.prisma.quote.create({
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
  }

  async findById(id: string, userId: string): Promise<Quote> {
    const quote = await this.prisma.quote.findUnique({ where: { id } });
    if (!quote || quote.userId !== userId) throw new NotFoundException();
    return quote;
  }
}
