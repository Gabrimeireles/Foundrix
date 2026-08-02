import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Registro de clique do catálogo — ProductClickEvent (User Story 3)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  it("grava um ProductClickEvent para clique anônimo (sem conta)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const product = await prisma.storeProduct.create({
      data: { name: "Suporte de celular", priceBrl: 59.9, stock: 3, marketplaceUrl: "https://shopee.com.br/x" }
    });

    await request(server).post(`/store/products/${product.id}/click`).expect(204);

    const events = await prisma.productClickEvent.findMany({ where: { storeProductId: product.id } });
    expect(events).toHaveLength(1);
    expect(events[0].userId).toBeNull();
  });

  it("404 ao clicar em produto inexistente", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    await request(server).post("/store/products/produto-inexistente/click").expect(404);
  });
});
