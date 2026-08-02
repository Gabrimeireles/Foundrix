import { Injectable } from "@nestjs/common";
import { Prisma, QuotePricingRule, QuotePricingRuleKind } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { QUOTE_COMPLEXITY_MULTIPLIER, QUOTE_MATERIAL_BASE_BRL, QUOTE_SIZE_MULTIPLIER } from "./quote-pricing";

export type QuotePricingMaps = {
  size: Record<string, number>;
  material: Record<string, number>;
  complexity: Record<string, number>;
};

const KIND_TO_MAP_KEY: Record<QuotePricingRuleKind, keyof QuotePricingMaps> = {
  SIZE_MULTIPLIER: "size",
  MATERIAL_BASE_BRL: "material",
  COMPLEXITY_MULTIPLIER: "complexity"
};

/**
 * Torna o componente base do orçamento (FR-004) editável pelo painel de
 * Negócio em vez de fixo em quote-pricing.ts. Os valores default
 * (DEFAULT_*) só existem como seed/fallback — a fonte de verdade em
 * produção é sempre a tabela QuotePricingRule.
 */
@Injectable()
export class QuotePricingRulesService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureSeeded(): Promise<void> {
    const existing = await this.prisma.quotePricingRule.count();
    if (existing > 0) return;

    const rows: { kind: QuotePricingRuleKind; key: string; value: number }[] = [
      ...Object.entries(QUOTE_SIZE_MULTIPLIER).map(([key, value]) => ({ kind: "SIZE_MULTIPLIER" as const, key, value })),
      ...Object.entries(QUOTE_MATERIAL_BASE_BRL).map(([key, value]) => ({ kind: "MATERIAL_BASE_BRL" as const, key, value })),
      ...Object.entries(QUOTE_COMPLEXITY_MULTIPLIER).map(([key, value]) => ({ kind: "COMPLEXITY_MULTIPLIER" as const, key, value }))
    ];
    await this.prisma.quotePricingRule.createMany({ data: rows });
  }

  findAll(): Promise<QuotePricingRule[]> {
    return this.prisma.quotePricingRule.findMany({ orderBy: [{ kind: "asc" }, { key: "asc" }] });
  }

  async update(id: string, value: number, updatedById: string): Promise<QuotePricingRule> {
    return this.prisma.quotePricingRule.update({
      where: { id },
      data: { value: new Prisma.Decimal(value), updatedById }
    });
  }

  /** Monta os 3 mapas (tamanho/material/complexidade) a partir da tabela; cai pros defaults só se a tabela estiver vazia (nunca deveria em produção, ensureSeeded roda no boot). */
  async getMaps(): Promise<QuotePricingMaps> {
    const rules = await this.findAll();
    if (rules.length === 0) {
      return { size: QUOTE_SIZE_MULTIPLIER, material: QUOTE_MATERIAL_BASE_BRL, complexity: QUOTE_COMPLEXITY_MULTIPLIER };
    }

    const maps: QuotePricingMaps = { size: {}, material: {}, complexity: {} };
    for (const rule of rules) {
      maps[KIND_TO_MAP_KEY[rule.kind]][rule.key] = Number(rule.value);
    }
    return maps;
  }
}
