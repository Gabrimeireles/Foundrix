import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";

describe("Gate de crédito gratuito (FR-002/FR-019 — sem compra de crédito avulso)", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  it("bloqueia definitivamente uma 2ª geração de cartoon — resposta não oferece nenhuma compra", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const sessionKey = (await request(server).post("/auth/anonymous-session").expect(201)).body.sessionKey;

    await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "CHIBI")
      .attach("photo", createTestPng(), "photo.png")
      .expect(201);

    const blocked = await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "CHIBI")
      .attach("photo", createTestPng(), "photo.png")
      .expect(403);

    const bodyText = JSON.stringify(blocked.body).toLowerCase();
    expect(bodyText).not.toMatch(/compr|purchase|checkout|pagar/);
  });

  it("navegação/outras rotas continuam acessíveis com crédito de cartoon esgotado (só a geração é bloqueada)", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const sessionKey = (await request(server).post("/auth/anonymous-session").expect(201)).body.sessionKey;

    const cartoonRes = await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "COMIC_POP")
      .attach("photo", createTestPng(), "photo.png")
      .expect(201);
    await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "COMIC_POP")
      .attach("photo", createTestPng(), "photo.png")
      .expect(403);

    // Crédito de CARTOON esgotado não bloqueia o preview 3D (crédito independente)
    // nem a simples consulta de uma geração já feita — só a ação específica é negada.
    await request(server).get(`/generation/${cartoonRes.body.id}`).set("x-session-key", sessionKey).expect(200);

    const token = (
      await request(server).post("/auth/capture-email").set("x-session-key", sessionKey).send({ email: uniqueEmail("credit-gate") }).expect(201)
    ).body.accessToken;
    await request(server)
      .post("/generation/preview-3d")
      .set("Authorization", `Bearer ${token}`)
      .send({ cartoonGenerationAttemptId: cartoonRes.body.id })
      .expect(201);
  });

  it("capturar e-mail migra o ledger anônimo em vez de conceder um novo cartoon grátis pra mesma pessoa", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const sessionKey = (await request(server).post("/auth/anonymous-session").expect(201)).body.sessionKey;

    await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "PIXAR_3D")
      .attach("photo", createTestPng(), "photo.png")
      .expect(201);

    const token = (
      await request(server).post("/auth/capture-email").set("x-session-key", sessionKey).send({ email: uniqueEmail("no-double-dip") }).expect(201)
    ).body.accessToken;

    // A conta recém-criada herdou o ledger da sessão anônima — a
    // geração de cartoon já usada continua contando, não reseta.
    await request(server)
      .post("/generation/cartoon")
      .set("Authorization", `Bearer ${token}`)
      .field("style", "PIXAR_3D")
      .attach("photo", createTestPng(), "photo.png")
      .expect(403);
  });
});
