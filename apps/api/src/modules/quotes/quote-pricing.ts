/**
 * Tabela de precificação base do orçamento automático (FR-004) — tamanho
 * × material × complexidade. Valores de partida razoáveis; a loja pode
 * recalibrar depois sem mudar a forma do cálculo (base + custo
 * operacional vigente, FR-024).
 */
export const QUOTE_SIZE_MULTIPLIER = { SMALL: 1, MEDIUM: 1.5, LARGE: 2.2 } as const;
export const QUOTE_MATERIAL_BASE_BRL = { PLA: 89, PETG: 119, RESIN: 149 } as const;
export const QUOTE_COMPLEXITY_MULTIPLIER = { SIMPLE: 1, MEDIUM: 1.3, DETAILED: 1.7 } as const;

export type QuoteSize = keyof typeof QUOTE_SIZE_MULTIPLIER;
export type QuoteMaterial = keyof typeof QUOTE_MATERIAL_BASE_BRL;
export type QuoteComplexity = keyof typeof QUOTE_COMPLEXITY_MULTIPLIER;

export function calculateBasePriceBrl(size: QuoteSize, material: QuoteMaterial, complexity: QuoteComplexity): number {
  const price = QUOTE_MATERIAL_BASE_BRL[material] * QUOTE_SIZE_MULTIPLIER[size] * QUOTE_COMPLEXITY_MULTIPLIER[complexity];
  return Math.round(price * 100) / 100;
}
