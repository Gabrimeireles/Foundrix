import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const EXCHANGE_RATE_SINGLETON_ID = "singleton";

async function main() {
  // Bootstrap infra data — sem essa linha o job de PricingConfig (T027) não
  // tem taxa nenhuma pra ler. Dados de demonstração (catálogo, biblioteca,
  // gerações de exemplo) entram em T080, não aqui.
  await prisma.exchangeRateConfig.upsert({
    where: { id: EXCHANGE_RATE_SINGLETON_ID },
    update: {},
    create: { id: EXCHANGE_RATE_SINGLETON_ID, usdToBrlRate: 5.0 },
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
