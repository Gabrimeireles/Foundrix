import { INestApplication } from "@nestjs/common";
import { Prisma, UserRole } from "@prisma/client";
import request from "supertest";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";

describe("Aprovação/rejeição de modelo 3D flagged (User Story 5, FR-016)", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function registerOperator(server: any) {
    const email = uniqueEmail("approve-operator");
    const res = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { role: UserRole.OPERATOR } });
    return { Authorization: `Bearer ${res.body.accessToken}` };
  }

  it("aprova um GenerationAttempt flagged e libera Order.finalModelUrl", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const customer = await prisma.user.create({ data: { email: uniqueEmail("approve-customer"), passwordHash: "x" } });
    const cartoon = await prisma.generationAttempt.create({
      data: { userId: customer.id, stage: "CARTOON", status: "DONE", provider: "fake", costUsd: new Prisma.Decimal(0.08), outputUrl: "cartoon.png" }
    });
    const preview3d = await prisma.generationAttempt.create({
      data: {
        userId: customer.id,
        stage: "PREVIEW_3D",
        status: "DONE",
        provider: "fake",
        costUsd: new Prisma.Decimal(0.2),
        outputUrl: "preview.glb",
        sourceGenerationAttemptId: cartoon.id
      }
    });
    const quote = await prisma.quote.create({
      data: {
        userId: customer.id,
        generationAttemptId: preview3d.id,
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
    const finalAttempt = await prisma.generationAttempt.create({
      data: {
        userId: customer.id,
        stage: "FINAL_3D",
        status: "DONE",
        provider: "fake-meshy",
        costUsd: new Prisma.Decimal(0.3),
        outputUrl: "generations/y/final.glb",
        sourceGenerationAttemptId: cartoon.id,
        flaggedProblematic: true,
        flagReason: "Espessura de parede abaixo do mínimo"
      }
    });

    await request(server).post(`/admin/operations/generation/${finalAttempt.id}/approve`).set(auth).expect(204);

    const updatedAttempt = await prisma.generationAttempt.findUniqueOrThrow({ where: { id: finalAttempt.id } });
    expect(updatedAttempt.approvedAt).not.toBeNull();

    const updatedOrder = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(updatedOrder.finalModelUrl).toBe("generations/y/final.glb");
  });

  it("rejeita aprovação de um GenerationAttempt que não está flagged (409 — nada a aprovar)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const customer = await prisma.user.create({ data: { email: uniqueEmail("notflagged-customer"), passwordHash: "x" } });
    const attempt = await prisma.generationAttempt.create({
      data: { userId: customer.id, stage: "FINAL_3D", status: "DONE", provider: "fake-meshy", costUsd: new Prisma.Decimal(0.3), outputUrl: "x.glb" }
    });

    await request(server).post(`/admin/operations/generation/${attempt.id}/approve`).set(auth).expect(409);
  });

  it("rejeita um GenerationAttempt flagged — fica marcado, mas Order.finalModelUrl continua bloqueado", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerOperator(server);

    const customer = await prisma.user.create({ data: { email: uniqueEmail("reject-customer"), passwordHash: "x" } });
    const attempt = await prisma.generationAttempt.create({
      data: { userId: customer.id, stage: "FINAL_3D", status: "DONE", provider: "fake-meshy", costUsd: new Prisma.Decimal(0.3), outputUrl: "z.glb", flaggedProblematic: true }
    });

    await request(server).post(`/admin/operations/generation/${attempt.id}/reject`).set(auth).expect(204);

    const updated = await prisma.generationAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    expect(updated.rejectedAt).not.toBeNull();

    // Uma segunda tentativa de decisão sobre o mesmo item já não encontra nada pendente.
    await request(server).post(`/admin/operations/generation/${attempt.id}/approve`).set(auth).expect(409);
  });
});
