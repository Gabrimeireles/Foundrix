/**
 * Valores default do componente base do orçamento automático (FR-004) —
 * tamanho × material × complexidade. Usados só como seed inicial da
 * tabela QuotePricingRule (editável pelo painel de Negócio) e como
 * fallback se ela estiver vazia — nunca mais a fonte de verdade em si.
 */
export const QUOTE_SIZE_MULTIPLIER = { SMALL: 1, MEDIUM: 1.5, LARGE: 2.2 } as const;
export const QUOTE_MATERIAL_BASE_BRL = { PLA: 89, PETG: 119, RESIN: 149 } as const;
export const QUOTE_COMPLEXITY_MULTIPLIER = { SIMPLE: 1, MEDIUM: 1.3, DETAILED: 1.7 } as const;

export type QuoteSize = keyof typeof QUOTE_SIZE_MULTIPLIER;
export type QuoteMaterial = keyof typeof QUOTE_MATERIAL_BASE_BRL;
export type QuoteComplexity = keyof typeof QUOTE_COMPLEXITY_MULTIPLIER;

export function calculateBasePriceBrl(
  maps: { size: Record<string, number>; material: Record<string, number>; complexity: Record<string, number> },
  size: QuoteSize,
  material: QuoteMaterial,
  complexity: QuoteComplexity
): number {
  const price = maps.material[material] * maps.size[size] * maps.complexity[complexity];
  return Math.round(price * 100) / 100;
}
