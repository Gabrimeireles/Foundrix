import { INestApplication } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import request from "supertest";
import { buildTestApp, sleep, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";
import { createTestPng } from "./fixtures/create-test-glb";

describe("Edição do motor de precificação do orçamento — Painel de Negócio", () => {
  let app: INestApplication;
  let prisma: PrismaService;

  afterEach(async () => {
    await app?.close();
  });

  async function registerAdmin(server: any) {
    const email = uniqueEmail("pricing-admin");
    const res = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { role: UserRole.ADMIN } });
    return { Authorization: `Bearer ${res.body.accessToken}` };
  }

  async function completedPreview3dAttemptId(server: any, token: string): Promise<string> {
    const cartoonRes = await request(server)
      .post("/generation/cartoon")
      .set("Authorization", `Bearer ${token}`)
      .field("style", "PIXAR_3D")
      .attach("photo", createTestPng(), "photo.png")
      .expect(201);

    const previewRes = await request(server)
      .post("/generation/preview-3d")
      .set("Authorization", `Bearer ${token}`)
      .send({ cartoonGenerationAttemptId: cartoonRes.body.id })
      .expect(201);

    for (let i = 0; i < 20; i++) {
      const res = await request(server).get(`/generation/${previewRes.body.id}`).set("Authorization", `Bearer ${token}`).expect(200);
      if (res.body.status === "DONE") return previewRes.body.id;
      await sleep(300);
    }
    throw new Error("Preview 3D não terminou a tempo");
  }

  it("lista as regras de preço seedadas (tamanho/material/complexidade)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerAdmin(server);

    const res = await request(server).get("/admin/business/quote-pricing").set(auth).expect(200);
    expect(res.body.length).toBe(9);
    expect(res.body.some((r: { kind: string; key: string; value: string }) => r.kind === "MATERIAL_BASE_BRL" && r.key === "PLA" && Number(r.value) === 89)).toBe(true);
  });

  it("edita uma regra e o próximo orçamento reflete o novo valor (FR-004)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerAdmin(server);

    // Usa RESIN (não PLA) de propósito: quotes.e2e-spec.ts roda em
    // paralelo (mesmo banco, sem isolamento por arquivo) e assume
    // PLA=89 — mutar PLA aqui, mesmo restaurando ao final, cria uma
    // janela de corrida real entre arquivos de teste.
    const rules = await request(server).get("/admin/business/quote-pricing").set(auth).expect(200);
    const resinRule = rules.body.find((r: { kind: string; key: string }) => r.kind === "MATERIAL_BASE_BRL" && r.key === "RESIN");
    const originalValue = Number(resinRule.value);

    try {
      await request(server).patch(`/admin/business/quote-pricing/${resinRule.id}`).set(auth).send({ value: 200 }).expect(200);

      const customerEmail = uniqueEmail("pricing-customer");
      const customerRes = await request(server).post("/auth/register").send({ email: customerEmail, password: "senha12345" }).expect(201);
      const customerAuth = { Authorization: `Bearer ${customerRes.body.accessToken}` };
      const previewId = await completedPreview3dAttemptId(server, customerRes.body.accessToken);

      const quoteRes = await request(server)
        .post("/quotes")
        .set(customerAuth)
        .send({ preview3dGenerationAttemptId: previewId, size: "SMALL", material: "RESIN", complexity: "SIMPLE" })
        .expect(201);

      expect(Number(quoteRes.body.basePriceBrl)).toBeCloseTo(200, 2); // 200 (editado) * SMALL(1) * SIMPLE(1)
    } finally {
      // Restaura pra não vazar estado pros próximos runs (banco de teste
      // é o mesmo Postgres usado em dev, não é resetado entre execuções).
      await request(server).patch(`/admin/business/quote-pricing/${resinRule.id}`).set(auth).send({ value: originalValue }).expect(200);
    }
  });

  it("rejeita valor inválido (0 ou negativo) — 400", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const auth = await registerAdmin(server);

    const rules = await request(server).get("/admin/business/quote-pricing").set(auth).expect(200);
    await request(server).patch(`/admin/business/quote-pricing/${rules.body[0].id}`).set(auth).send({ value: 0 }).expect(400);
  });

  it("rejeita acesso sem papel de operador/admin (403)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();

    const customerEmail = uniqueEmail("pricing-plain");
    const res = await request(server).post("/auth/register").send({ email: customerEmail, password: "senha12345" }).expect(201);
    const auth = { Authorization: `Bearer ${res.body.accessToken}` };

    await request(server).get("/admin/business/quote-pricing").set(auth).expect(403);
  });
});
