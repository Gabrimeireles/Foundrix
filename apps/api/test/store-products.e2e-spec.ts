import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Catálogo (User Story 3 — sem carrinho/checkout interno)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function seedProduct(overrides: Partial<{ name: string; marketplaceUrl: string }> = {}) {
    return prisma.storeProduct.create({
      data: {
        name: overrides.name ?? "Vaso geométrico P",
        description: "Peça pronta de demonstração",
        priceBrl: 89.9,
        stock: 5,
        marketplaceUrl: overrides.marketplaceUrl ?? "https://shopee.com.br/produto-teste"
      }
    });
  }

  it("lista produtos publicamente, sem exigir autenticação", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const product = await seedProduct();

    const res = await request(server).get("/store/products").expect(200);
    expect(Array.isArray(res.body.products)).toBe(true);
    expect(res.body.products.some((p: { id: string }) => p.id === product.id)).toBe(true);
  });

  it("pagina a listagem (20/página) — não devolve o catálogo inteiro de uma vez", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    await seedProduct();

    const res = await request(server).get("/store/products").expect(200);
    expect(res.body.pageSize).toBe(20);
    expect(res.body.products.length).toBeLessThanOrEqual(20);
    expect(typeof res.body.total).toBe("number");
  });

  it("retorna o detalhe do produto incluindo marketplaceUrl", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const product = await seedProduct({ marketplaceUrl: "https://shopee.com.br/detalhe-teste" });

    const res = await request(server).get(`/store/products/${product.id}`).expect(200);
    expect(res.body.marketplaceUrl).toBe("https://shopee.com.br/detalhe-teste");
  });

  it("404 para produto inexistente", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    await request(server).get("/store/products/produto-inexistente").expect(404);
  });
});
