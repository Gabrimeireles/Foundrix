import { Injectable } from "@nestjs/common";
import { PricingConfig } from "@prisma/client";
import { PricingConfigService } from "../quotes/pricing-config.service";

export type CostPerSaleView = { vigente: PricingConfig | null; historico: PricingConfig[] };

/**
 * [PRECIFICAÇÃO ATIVA — painel] T068 — expõe o MESMO dado que já
 * alimenta a precificação em `quotes` (não é uma agregação ad-hoc à
 * parte), sempre distinguindo o registro vigente da série histórica.
 */
@Injectable()
export class CostPerSaleService {
  constructor(private readonly pricingConfig: PricingConfigService) {}

  async get(): Promise<CostPerSaleView> {
    const [vigente, historico] = await Promise.all([this.pricingConfig.getCurrent(), this.pricingConfig.getHistory()]);
    return { vigente, historico };
  }
}
