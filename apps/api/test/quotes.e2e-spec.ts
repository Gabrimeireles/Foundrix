import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp, sleep, uniqueEmail } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";

describe("POST /quotes (FR-004/FR-024 — base + custo operacional vigente)", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  async function registerAndGetToken(server: any): Promise<string> {
    const res = await request(server).post("/auth/register").send({ email: uniqueEmail("quotes"), password: "senha12345" }).expect(201);
    return res.body.accessToken;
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

  it("calcula o preço como basePriceBrl + operationalCostBrl, com validade de 7 dias", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const token = await registerAndGetToken(server);
    const previewId = await completedPreview3dAttemptId(server, token);

    const res = await request(server)
      .post("/quotes")
      .set("Authorization", `Bearer ${token}`)
      .send({ preview3dGenerationAttemptId: previewId, size: "MEDIUM", material: "PLA", complexity: "SIMPLE" })
      .expect(201);

    const base = Number(res.body.basePriceBrl);
    const operational = Number(res.body.operationalCostBrl);
    const total = Number(res.body.priceBrl);

    expect(base).toBeCloseTo(89 * 1.5 * 1, 2); // PLA(89) * MEDIUM(1.5) * SIMPLE(1)
    expect(total).toBeCloseTo(base + operational, 2);
    expect(operational).toBeGreaterThanOrEqual(0);

    const expiresAt = new Date(res.body.expiresAt).getTime();
    const daysUntilExpiry = (expiresAt - Date.now()) / (1000 * 60 * 60 * 24);
    expect(daysUntilExpiry).toBeGreaterThan(6.9);
    expect(daysUntilExpiry).toBeLessThan(7.1);
  });

  it("rejeita orçamento sem autenticação (401)", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    await request(server).post("/quotes").send({ preview3dGenerationAttemptId: "x", size: "SMALL", material: "PLA", complexity: "SIMPLE" }).expect(401);
  });
});
