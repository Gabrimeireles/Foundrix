import { INestApplication } from "@nestjs/common";
import { Prisma, UserRole } from "@prisma/client";
import request from "supertest";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Fila de produção — Operação (User Story 5)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function registerOperator(server: any) {
    const email = uniqueEmail("operator");
    const res = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { role: UserRole.OPERATOR } });
    return { Authorization: `Bearer ${res.body.accessToken}` };
  }

  it("rejeita acesso sem papel de operador/admin (403)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const customerEmail = uniqueEmail("customer");
    const res = await request(server).post("/auth/register").send({ email: customerEmail, password: "senha12345" }).expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken}` };

    await request(server).get("/admin/operations/production-queue").set(auth).expect(403);
  });

  it("lista Orders (exceto DELIVERED) e GenerationAttempts FINAL_3D flagged pendentes", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const customer = await prisma.user.create({ data: { email: uniqueEmail("cq-customer"), passwordHash: "x" } });
    const quote = await prisma.quote.create({
      data: {
        userId: customer.id,
        size: "SMALL",
        material: "PLA",
        complexity: "SIMPLE",
        basePriceBrl: new Prisma.Decimal(100),
        operationalCostBrl: new Prisma.Decimal(0),
        priceBrl: new Prisma.Decimal(100),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });
    const order = await prisma.order.create({ data: { userId: customer.id, quoteId: quote.id } });

    const flaggedAttempt = await prisma.generationAttempt.create({
      data: {
        userId: customer.id,
        stage: "FINAL_3D",
        status: "DONE",
        provider: "fake-meshy",
        costUsd: new Prisma.Decimal(0.3),
        outputUrl: "generations/x/final.glb",
        flaggedProblematic: true,
        flagReason: "Malha não-manifold detectada"
      }
    });

    // Fila é paginada (20/página) e o banco de teste acumula pedidos de
    // outras execuções — busca por status (default do Order recém-criado)
    // e percorre as páginas em vez de assumir que a página 1 contém
    // necessariamente o registro deste teste.
    const first = await request(server)
      .get("/admin/operations/production-queue")
      .query({ status: "QUOTE_APPROVED" })
      .set(auth)
      .expect(200);
    expect(first.body.countsByStatus).toBeDefined();

    const totalPages = Math.ceil(first.body.total / first.body.pageSize);
    let found = false;
    for (let page = 1; page <= totalPages && !found; page++) {
      const res = page === 1 ? first : await request(server).get("/admin/operations/production-queue").query({ status: "QUOTE_APPROVED", page }).set(auth).expect(200);
      found = res.body.orders.some((o: { id: string }) => o.id === order.id);
    }
    expect(found).toBe(true);

    const flaggedRes = await request(server).get("/admin/operations/production-queue").set(auth).expect(200);
    expect(flaggedRes.body.flaggedGenerationAttempts.some((a: { id: string }) => a.id === flaggedAttempt.id)).toBe(true);
  });

  it("filtra por status e pagina (20/página) — não devolve a fila inteira de uma vez", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const res = await request(server).get("/admin/operations/production-queue").query({ status: "IN_PRODUCTION" }).set(auth).expect(200);
    expect(res.body.orders.length).toBeLessThanOrEqual(20);
    expect(res.body.orders.every((o: { status: string }) => o.status === "IN_PRODUCTION")).toBe(true);
    expect(typeof res.body.total).toBe("number");
  });
});
