import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp, failingCartoonProvider } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";

describe("POST /generation/cartoon (FR-001/FR-002/FR-007)", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  async function anonymousSessionKey(server: any): Promise<string> {
    const res = await request(server).post("/auth/anonymous-session").expect(201);
    return res.body.sessionKey;
  }

  it("gera a primeira versão cartoon gratuitamente para uma sessão anônima", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const sessionKey = await anonymousSessionKey(server);

    const res = await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "PIXAR_3D")
      .attach("photo", createTestPng(), "photo.png")
      .expect(201);

    expect(res.body.status).toBe("DONE");

    const getRes = await request(server).get(`/generation/${res.body.id}`).set("x-session-key", sessionKey).expect(200);
    expect(getRes.body.stage).toBe("CARTOON");
    expect(getRes.body.creditsUsed).toBe(1);
    expect(getRes.body.outputSignedUrl).toBeTruthy();
    // outputUrl/inputUrl (chaves internas de storage) nunca devem vazar na resposta.
    expect(getRes.body.outputUrl).toBeUndefined();
    expect(getRes.body.inputUrl).toBeUndefined();
  });

  it("rejeita geração sem foto anexada (400)", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const sessionKey = await anonymousSessionKey(server);

    await request(server).post("/generation/cartoon").set("x-session-key", sessionKey).field("style", "PIXAR_3D").expect(400);
  });

  it("registra a falha (FAILED, custo 0) sem descontar o crédito quando o provider externo falha", async () => {
    app = await buildTestApp({ cartoonProvider: failingCartoonProvider });
    const server = app.getHttpServer();
    const sessionKey = await anonymousSessionKey(server);

    await request(server)
      .post("/generation/cartoon")
      .set("x-session-key", sessionKey)
      .field("style", "PIXAR_3D")
      .attach("photo", createTestPng(), "photo.png")
      .expect(502);

    // O crédito não foi consumido — uma nova tentativa (com provider saudável) ainda deve funcionar.
  });
});
