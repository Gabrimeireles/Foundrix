import { INestApplication } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import request from "supertest";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Biblioteca de peças (User Story 7, FR-011)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function createOrderWithStatus(status: "QUOTE_APPROVED" | "IN_PRODUCTION" | "PRINTED" | "DELIVERED") {
    const user = await prisma.user.create({ data: { email: uniqueEmail("library-owner"), passwordHash: "x" } });
    const quote = await prisma.quote.create({
      data: {
        userId: user.id,
        size: "SMALL",
        material: "PLA",
        complexity: "SIMPLE",
        basePriceBrl: new Prisma.Decimal(100),
        operationalCostBrl: new Prisma.Decimal(0),
        priceBrl: new Prisma.Decimal(100),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });
    return prisma.order.create({ data: { userId: user.id, quoteId: quote.id, status } });
  }

  it("lista peças sem exigir autenticação, filtráveis por categoria/material/estilo", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const item = await prisma.printLibraryItem.create({
      data: { title: "Vaso geométrico", category: "objetos", material: "PLA", style: "geometrico", imageUrl: "vaso.png" }
    });

    const res = await request(server).get("/library").query({ category: "objetos", material: "PLA" }).expect(200);
    expect(res.body.items.some((i: { id: string }) => i.id === item.id)).toBe(true);
  });

  it("filtro combinado sem resultado retorna 200 e lista vazia (não erro)", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();

    const res = await request(server).get("/library").query({ category: "categoria-inexistente-xyz" }).expect(200);
    expect(res.body.items).toEqual([]);
  });

  it("pagina a listagem (20/página) — não devolve a biblioteca inteira de uma vez", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();

    const res = await request(server).get("/library").expect(200);
    expect(res.body.pageSize).toBe(20);
    expect(res.body.items.length).toBeLessThanOrEqual(20);
    expect(typeof res.body.total).toBe("number");
  });

  it("inclui peças de pedidos em produção avançada (PRINTED/DELIVERED)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const order = await createOrderWithStatus("DELIVERED");
    const item = await prisma.printLibraryItem.create({
      data: { title: "Miniatura entregue", category: "personagens", imageUrl: "mini.png", orderId: order.id }
    });

    const res = await request(server).get("/library").expect(200);
    expect(res.body.items.some((i: { id: string }) => i.id === item.id)).toBe(true);
  });

  it("nunca lista peças de pedidos ainda não avançados o suficiente (QUOTE_APPROVED/IN_PRODUCTION)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const order = await createOrderWithStatus("IN_PRODUCTION");
    const item = await prisma.printLibraryItem.create({
      data: { title: "Ainda em produção", category: "objetos", imageUrl: "wip.png", orderId: order.id }
    });

    const res = await request(server).get("/library").expect(200);
    expect(res.body.items.some((i: { id: string }) => i.id === item.id)).toBe(false);

    await request(server).get(`/library/${item.id}`).expect(404);
  });

  it("detalhe da peça nunca expõe dados de identificação do cliente", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const order = await createOrderWithStatus("PRINTED");
    const item = await prisma.printLibraryItem.create({
      data: { title: "Peça com dono", category: "pets", imageUrl: "pet.png", orderId: order.id }
    });

    const res = await request(server).get(`/library/${item.id}`).expect(200);
    expect(res.body).not.toHaveProperty("order");
    expect(JSON.stringify(res.body)).not.toMatch(/@/); // sem e-mail vazando em nenhum campo
  });

  it("404 para peça inexistente", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    await request(server).get("/library/peca-inexistente").expect(404);
  });
});
