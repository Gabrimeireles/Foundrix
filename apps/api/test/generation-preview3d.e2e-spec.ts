import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp, sleep, uniqueEmail } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";

describe("POST /generation/preview-3d (FR-003 — decimado + watermarked; e-mail obrigatório antes desta etapa)", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  it("cartoon fica anônimo; preview 3D exige e-mail capturado, e a tentativa de cartoon migra pra essa conta", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();

    const sessionRes = await request(server).post("/auth/anonymous-session").expect(201);
    const sessionKey = sessionRes.body.sessionKey;

    const cartoonRes = await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "ANIME")
      .attach("photo", createTestPng(), "photo.png")
      .expect(201);

    // Sem e-mail capturado, preview-3d é rejeitado (rota exige JWT).
    await request(server).post("/generation/preview-3d").send({ cartoonGenerationAttemptId: cartoonRes.body.id }).expect(401);

    // Captura de e-mail — sem senha, aceita a sessão anônima do cartoon.
    const captureRes = await request(server)
      .post("/auth/capture-email")
      .set("x-session-key", sessionKey)
      .send({ email: uniqueEmail("preview3d") })
      .expect(201);
    const token = captureRes.body.accessToken;
    expect(captureRes.body.user.id).toBeTruthy();

    // A tentativa de cartoon (antes anônima) migrou pra essa conta —
    // consultável agora via Bearer, sem precisar mais do x-session-key.
    const cartoonAfterCapture = await request(server).get(`/generation/${cartoonRes.body.id}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(cartoonAfterCapture.body.stage).toBe("CARTOON");

    const previewRes = await request(server)
      .post("/generation/preview-3d")
      .set("Authorization", `Bearer ${token}`)
      .send({ cartoonGenerationAttemptId: cartoonRes.body.id })
      .expect(201);

    // Assíncrono por design (processor BullMQ) — status inicial é PENDING.
    expect(previewRes.body.status).toBe("PENDING");

    const done = await pollUntilDone(server, previewRes.body.id, token);
    expect(done.status).toBe("DONE");
    expect(done.stage).toBe("PREVIEW_3D");
    expect(done.creditsUsed).toBe(1);
    expect(done.outputSignedUrl).toBeTruthy();
  });

  it("404 ao pedir preview 3D a partir de um cartoon inexistente/de outra conta", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const token = (await request(server).post("/auth/capture-email").send({ email: uniqueEmail("preview3d-404") }).expect(201)).body.accessToken;

    await request(server)
      .post("/generation/preview-3d")
      .set("Authorization", `Bearer ${token}`)
      .send({ cartoonGenerationAttemptId: "attempt-que-nao-existe" })
      .expect(404);
  });

  it("captura de e-mail nunca autentica silenciosamente uma conta que já tem senha (409)", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const email = uniqueEmail("full-account");
    await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);

    await request(server).post("/auth/capture-email").send({ email }).expect(409);
  });

  async function pollUntilDone(server: any, attemptId: string, token: string, attempts = 20): Promise<any> {
    for (let i = 0; i < attempts; i++) {
      const res = await request(server).get(`/generation/${attemptId}`).set("Authorization", `Bearer ${token}`).expect(200);
      if (res.body.status !== "PENDING") return res.body;
      await sleep(300);
    }
    throw new Error("Preview 3D não terminou de processar a tempo");
  }
});
