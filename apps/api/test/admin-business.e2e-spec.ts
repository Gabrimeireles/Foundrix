import { INestApplication } from "@nestjs/common";
import { Prisma, UserRole } from "@prisma/client";
import request from "supertest";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Painel de Negócio (User Story 6)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function registerOperator(server: any) {
    const email = uniqueEmail("biz-operator");
    const res = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { role: UserRole.OPERATOR } });
    return { Authorization: `Bearer ${res.body.accessToken}` };
  }

  it("rejeita acesso sem papel de operador/admin (403)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const customerEmail = uniqueEmail("biz-customer");
    const res = await request(server).post("/auth/register").send({ email: customerEmail, password: "senha12345" }).expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken}` };

    await request(server).get("/admin/business/funnel").set(auth).expect(403);
  });

  it("cost-per-sale sempre distingue o registro vigente da série histórica, com carry-forward correto", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const olderComputedAt = new Date(Date.now() + 10 * 60 * 1000);
    const latestComputedAt = new Date(Date.now() + 20 * 60 * 1000);
    await prisma.pricingConfig.create({
      data: {
        periodStart: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        totalGenerationCostUsd: new Prisma.Decimal(5),
        closedOrdersCount: 2,
        avgCostPerSaleUsd: new Prisma.Decimal(2.5),
        usdToBrlRateUsed: new Prisma.Decimal(5),
        avgCostPerSaleBrl: new Prisma.Decimal(12.5),
        computedAt: olderComputedAt
      }
    });
    // Carry-forward: período mais recente sem venda fechada, repete o valor anterior.
    const latest = await prisma.pricingConfig.create({
      data: {
        periodStart: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(),
        totalGenerationCostUsd: new Prisma.Decimal(0),
        closedOrdersCount: 0,
        avgCostPerSaleUsd: new Prisma.Decimal(2.5),
        usdToBrlRateUsed: new Prisma.Decimal(5),
        avgCostPerSaleBrl: new Prisma.Decimal(12.5),
        computedAt: latestComputedAt
      }
    });

    const res = await request(server).get("/admin/business/cost-per-sale").set(auth).expect(200);
    expect(res.body.vigente.id).toBe(latest.id);
    expect(res.body.vigente.closedOrdersCount).toBe(0);
    expect(Number(res.body.vigente.avgCostPerSaleBrl)).toBeCloseTo(12.5, 2);
    expect(Array.isArray(res.body.historico)).toBe(true);
    expect(res.body.historico.length).toBeGreaterThanOrEqual(2);
  });

  it("revenue-by-channel nunca soma cliques do catálogo como receita — sempre segmentado", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const product = await prisma.storeProduct.create({
      data: { name: "Produto teste", priceBrl: 50, stock: 1, marketplaceUrl: "https://shopee.com.br/x" }
    });
    await prisma.productClickEvent.create({ data: { storeProductId: product.id } });

    const res = await request(server).get("/admin/business/revenue-by-channel").set(auth).expect(200);
    expect(res.body).toHaveProperty("studio");
    expect(res.body).toHaveProperty("catalog");
    expect(typeof res.body.studio.revenueBrl).toBe("number");
    expect(res.body.catalog.revenueBrl).toBeNull(); // nunca um número inferido do clique
    expect(res.body.catalog.clicks).toBeGreaterThanOrEqual(1);
    // Nunca deve existir um campo de total único somando os dois canais.
    expect(res.body.total).toBeUndefined();
    expect(res.body.revenueBrl).toBeUndefined();
  });

  it("expõe funil e consumo de créditos sem erro (shape básico)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const funnelRes = await request(server).get("/admin/business/funnel").set(auth).expect(200);
    expect(Array.isArray(funnelRes.body)).toBe(true);

    const creditRes = await request(server).get("/admin/business/credit-usage").set(auth).expect(200);
    expect(Array.isArray(creditRes.body)).toBe(true);

    const recallRes = await request(server).get("/admin/recall/effectiveness").set(auth).expect(200);
    expect(Array.isArray(recallRes.body)).toBe(true);
  });
});
