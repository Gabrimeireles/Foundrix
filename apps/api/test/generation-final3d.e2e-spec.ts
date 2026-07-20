import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp, sleep, uniqueEmail } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";

describe("POST /generation/final-3d (FR-008/SC-003 — só pós-pagamento integral)", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  async function setupOrder(server: any) {
    const email = uniqueEmail("final3d");
    const registerRes = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    const token = registerRes.body.accessToken;
    const auth = { Authorization: `Bearer ${token}` };

    const cartoonRes = await request(server).post("/generation/cartoon").set(auth).field("style", "PIXAR_3D").attach("photo", createTestPng(), "photo.png").expect(201);
    const previewRes = await request(server).post("/generation/preview-3d").set(auth).send({ cartoonGenerationAttemptId: cartoonRes.body.id }).expect(201);

    for (let i = 0; i < 20; i++) {
      const res = await request(server).get(`/generation/${previewRes.body.id}`).set(auth).expect(200);
      if (res.body.status === "DONE") break;
      await sleep(300);
    }

    const quoteRes = await request(server)
      .post("/quotes")
      .set(auth)
      .send({ preview3dGenerationAttemptId: previewRes.body.id, size: "SMALL", material: "PLA", complexity: "SIMPLE" })
      .expect(201);
    const orderRes = await request(server).post("/orders").set(auth).send({ quoteId: quoteRes.body.id }).expect(201);

    return { auth, orderId: orderRes.body.id };
  }

  it("bloqueia (403) a geração do modelo final se o pedido ainda não foi pago", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { auth, orderId } = await setupOrder(server);

    await request(server).post("/generation/final-3d").set(auth).send({ orderId }).expect(403);
  });

  it("gera o modelo final e libera Order.finalModelUrl só depois do pagamento confirmado", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { auth, orderId } = await setupOrder(server);

    const intentRes = await request(server).post("/payments/intent").set(auth).send({ orderId }).expect(201);
    const paymentIntentId = intentRes.body.clientSecret.split("_secret_")[0];
    await request(server)
      .post("/payments/webhook")
      .set("stripe-signature", "t=1,v1=fake")
      .send({ type: "payment_intent.succeeded", data: { object: { id: paymentIntentId } } })
      .expect(200);

    const finalRes = await request(server).post("/generation/final-3d").set(auth).send({ orderId }).expect(201);
    expect(finalRes.body.status).toBe("DONE");

    const orderAfter = await request(server).get(`/orders/${orderId}`).set(auth).expect(200);
    // SC-003/Princípio III — nunca a chave crua de storage, só uma URL assinada de curta duração.
    expect(orderAfter.body.finalModelUrl).toBeUndefined();
    if (!finalRes.body.flaggedProblematic) {
      expect(orderAfter.body.finalModelSignedUrl).toBeTruthy();
      expect(orderAfter.body.finalModelSignedUrl).toMatch(/^https?:\/\//);
    }
  });

  it("404 ao tentar gerar o modelo final de um pedido de outra conta", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { orderId } = await setupOrder(server);

    const otherRegisterRes = await request(app.getHttpServer()).post("/auth/register").send({ email: uniqueEmail("outra-conta"), password: "senha12345" }).expect(201);
    const otherAuth = { Authorization: `Bearer ${otherRegisterRes.body.accessToken}` };

    await request(server).post("/generation/final-3d").set(otherAuth).send({ orderId }).expect(404);
  });
});
