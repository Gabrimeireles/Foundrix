import { PrismaClient, GenerationStage, GenerationStatus, QuotePricingRuleKind } from "@prisma/client";
import { QUOTE_COMPLEXITY_MULTIPLIER, QUOTE_MATERIAL_BASE_BRL, QUOTE_SIZE_MULTIPLIER } from "../src/modules/quotes/quote-pricing";

const prisma = new PrismaClient();

const EXCHANGE_RATE_SINGLETON_ID = "singleton";

async function main() {
  // Bootstrap infra data — sem essa linha o job de PricingConfig (T027) não
  // tem taxa nenhuma pra ler.
  await prisma.exchangeRateConfig.upsert({
    where: { id: EXCHANGE_RATE_SINGLETON_ID },
    update: {},
    create: { id: EXCHANGE_RATE_SINGLETON_ID, usdToBrlRate: 5.0 },
  });

  await seedCatalog();
  await seedLibrary();
  await seedPricingConfig();
  await seedGenerationAttempts();
  await seedQuotePricingRules();
}

/** Componente base do orçamento (tamanho/material/complexidade, FR-004) — editável depois pelo painel de Negócio; aqui só planta os defaults que antes eram fixos no código. */
async function seedQuotePricingRules() {
  const existing = await prisma.quotePricingRule.count();
  if (existing > 0) return;

  const rows: { kind: QuotePricingRuleKind; key: string; value: number }[] = [
    ...Object.entries(QUOTE_SIZE_MULTIPLIER).map(([key, value]) => ({ kind: QuotePricingRuleKind.SIZE_MULTIPLIER, key, value })),
    ...Object.entries(QUOTE_MATERIAL_BASE_BRL).map(([key, value]) => ({ kind: QuotePricingRuleKind.MATERIAL_BASE_BRL, key, value })),
    ...Object.entries(QUOTE_COMPLEXITY_MULTIPLIER).map(([key, value]) => ({ kind: QuotePricingRuleKind.COMPLEXITY_MULTIPLIER, key, value }))
  ];
  await prisma.quotePricingRule.createMany({ data: rows });
}

/** Catálogo de demonstração — mesmos itens do mockup (design-reference), sem cliente/venda real por trás. */
async function seedCatalog() {
  const existing = await prisma.storeProduct.count();
  if (existing > 0) return;

  await prisma.storeProduct.createMany({
    data: [
      { name: "Vaso geométrico P", description: "Vaso decorativo em PLA, padrão geométrico.", priceBrl: 89.9, stock: 12, marketplaceUrl: "https://shopee.com.br/vaso-geometrico-p" },
      { name: "Suporte de celular", description: "Suporte de mesa ajustável.", priceBrl: 59.9, stock: 20, marketplaceUrl: "https://shopee.com.br/suporte-celular" },
      { name: "Luminária modular", description: "Luminária de mesa com peças encaixáveis.", priceBrl: 149.9, stock: 6, marketplaceUrl: "https://shopee.com.br/luminaria-modular" },
      { name: "Organizador de mesa", description: "Compartimentos para canetas e acessórios.", priceBrl: 69.9, stock: 15, marketplaceUrl: "https://shopee.com.br/organizador-mesa" },
      { name: "Porta-chaves parede", description: "Suporte de parede com 4 ganchos.", priceBrl: 44.9, stock: 25, marketplaceUrl: "https://shopee.com.br/porta-chaves-parede" },
      { name: "Miniatura arquitetônica", description: "Réplica em miniatura, alto detalhe.", priceBrl: 119.9, stock: 4, marketplaceUrl: "https://shopee.com.br/miniatura-arquitetonica" }
    ]
  });
}

/** Biblioteca de demonstração — peças de curadoria, sem orderId (não expõe cliente nenhum). */
async function seedLibrary() {
  const existing = await prisma.printLibraryItem.count();
  if (existing > 0) return;

  const categories = ["pets", "família", "personagens", "objetos"] as const;
  const materials = ["PLA", "PETG", "RESIN"] as const;

  await prisma.printLibraryItem.createMany({
    data: Array.from({ length: 8 }).map((_, i) => ({
      title: `Peça de demonstração ${i + 1}`,
      category: categories[i % categories.length],
      material: materials[i % materials.length],
      style: "colorido",
      imageUrl: `https://placehold.co/400x400/22262E/A8ADB3?text=Peça+${i + 1}`
    }))
  });
}

/**
 * Uma linha inicial de PricingConfig, pra Quote/painel de Negócio não
 * começarem em zero absoluto num ambiente recém-semeado. Representa um
 * período histórico fechado (não o mês corrente) — o job mensal real
 * (T027) segue gerando as próximas linhas normalmente.
 */
async function seedPricingConfig() {
  const existing = await prisma.pricingConfig.count();
  if (existing > 0) return;

  const now = new Date();
  const periodStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const periodEnd = new Date(now.getFullYear(), now.getMonth(), 1);

  await prisma.pricingConfig.create({
    data: {
      periodStart,
      periodEnd,
      totalGenerationCostUsd: 12.5,
      closedOrdersCount: 30,
      avgCostPerSaleUsd: 0.4167,
      usdToBrlRateUsed: 5.0,
      avgCostPerSaleBrl: 2.08
    }
  });
}

/**
 * Um punhado de tentativas de geração de sessões anônimas de demonstração
 * — só pra o funil (User Story 6) e a fila de produção não começarem
 * absolutamente vazios num ambiente recém-semeado. Sem usuário/cliente
 * real por trás (sessionKey fictício, nunca aparece em nenhuma tela).
 */
async function seedGenerationAttempts() {
  const existing = await prisma.generationAttempt.count();
  if (existing > 0) return;

  const demoSessionKey = "seed-demo-session";
  await prisma.generationAttempt.createMany({
    data: [
      { sessionKey: demoSessionKey, stage: GenerationStage.CARTOON, status: GenerationStatus.DONE, provider: "openai", costUsd: 0.08, outputUrl: "seed/cartoon-1.png" },
      { sessionKey: demoSessionKey, stage: GenerationStage.PREVIEW_3D, status: GenerationStatus.DONE, provider: "meshy", costUsd: 0.35, outputUrl: "seed/preview-1.glb" }
    ]
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
