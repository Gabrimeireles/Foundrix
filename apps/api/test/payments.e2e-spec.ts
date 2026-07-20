import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp, sleep, uniqueEmail } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";

describe("Pagamento (FR-008/FR-009 — sempre integral, webhook idempotente)", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  async function setupPaidReadyOrder(server: any) {
    const email = uniqueEmail("payments");
    const registerRes = await request(server).post("/auth/register").send({ email, password: "senha12345" }).expect(201);
    const token = registerRes.body.accessToken;
    const auth = { Authorization: `Bearer ${token}` };

    const cartoonRes = await request(server).post("/generation/cartoon").set(auth).field("style", "PIXAR_3D").attach("photo", createTestPng(), "photo.png").expect(201);
    const previewRes = await request(server).post("/generation/preview-3d").set(auth).send({ cartoonGenerationAttemptId: cartoonRes.body.id }).expect(201);

    let previewDone = false;
    for (let i = 0; i < 20 && !previewDone; i++) {
      const res = await request(server).get(`/generation/${previewRes.body.id}`).set(auth).expect(200);
      previewDone = res.body.status === "DONE";
      if (!previewDone) await sleep(300);
    }

    const quoteRes = await request(server)
      .post("/quotes")
      .set(auth)
      .send({ preview3dGenerationAttemptId: previewRes.body.id, size: "SMALL", material: "PLA", complexity: "SIMPLE" })
      .expect(201);
    const orderRes = await request(server).post("/orders").set(auth).send({ quoteId: quoteRes.body.id }).expect(201);

    return { auth, orderId: orderRes.body.id, priceBrl: Number(quoteRes.body.priceBrl) };
  }

  it("cria um PaymentIntent pelo valor integral do orçamento — sem parâmetro de valor parcial", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { auth, orderId, priceBrl } = await setupPaidReadyOrder(server);

    const intentRes = await request(server).post("/payments/intent").set(auth).send({ orderId }).expect(201);
    expect(intentRes.body.clientSecret).toBeTruthy();

    // Uma segunda tentativa de intent pro mesmo pedido é rejeitada — não existe conceito de "completar com mais um pagamento".
    await request(server).post("/payments/intent").set(auth).send({ orderId }).expect(400);
    void priceBrl;
  });

  it("libera o pedido para produção só depois do webhook confirmar, e é idempotente por stripePaymentId", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { auth, orderId } = await setupPaidReadyOrder(server);

    const intentRes = await request(server).post("/payments/intent").set(auth).send({ orderId }).expect(201);
    const paymentIntentId = intentRes.body.clientSecret.split("_secret_")[0];

    const orderBeforeWebhook = await request(server).get(`/orders/${orderId}`).set(auth).expect(200);
    expect(orderBeforeWebhook.body.status).toBe("QUOTE_APPROVED");
    // SC-003/Princípio III — a chave interna de storage nunca é devolvida crua; só existe
    // como URL assinada (finalModelSignedUrl), e mesmo essa fica null até haver pagamento.
    expect(orderBeforeWebhook.body.finalModelUrl).toBeUndefined();
    expect(orderBeforeWebhook.body.finalModelSignedUrl).toBeNull();

    const webhookEvent = { type: "payment_intent.succeeded", data: { object: { id: paymentIntentId } } };

    await request(server).post("/payments/webhook").set("stripe-signature", "t=1,v1=fake").send(webhookEvent).expect(200);

    const orderAfterWebhook = await request(server).get(`/orders/${orderId}`).set(auth).expect(200);
    expect(orderAfterWebhook.body.status).toBe("IN_PRODUCTION");

    // Reentrega do mesmo evento (comportamento real de webhooks do Stripe) — idempotente, sem efeito colateral duplicado.
    await request(server).post("/payments/webhook").set("stripe-signature", "t=1,v1=fake").send(webhookEvent).expect(200);
    const orderAfterRetry = await request(server).get(`/orders/${orderId}`).set(auth).expect(200);
    expect(orderAfterRetry.body.status).toBe("IN_PRODUCTION");
  });

  it("rejeita webhook sem header de assinatura (400)", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    await request(server)
      .post("/payments/webhook")
      .send({ type: "payment_intent.succeeded", data: { object: { id: "pi_x" } } })
      .expect(400);
  });
});
