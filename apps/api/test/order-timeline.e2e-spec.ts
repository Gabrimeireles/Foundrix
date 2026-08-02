import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { buildTestApp, sleep, uniqueEmail } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";

describe("Linha do tempo do pedido (User Story 2)", () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  async function setupOrder(server: any) {
    const email = uniqueEmail("order-timeline");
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

    return { auth, orderId: orderRes.body.id };
  }

  it("expõe QUOTE_APPROVED na criação do pedido, com timestamp", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { auth, orderId } = await setupOrder(server);

    const res = await request(server).get(`/orders/${orderId}/timeline`).set(auth).expect(200);
    expect(res.body.currentStatus).toBe("QUOTE_APPROVED");
    expect(res.body.events).toHaveLength(1);
    expect(res.body.events[0].status).toBe("QUOTE_APPROVED");
    expect(res.body.events[0].createdAt).toBeTruthy();
  });

  it("adiciona IN_PRODUCTION à linha do tempo quando o pagamento é confirmado via webhook", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { auth, orderId } = await setupOrder(server);

    const intentRes = await request(server).post("/payments/intent").set(auth).send({ orderId }).expect(201);
    const paymentIntentId = intentRes.body.clientSecret.split("_secret_")[0];
    const webhookEvent = { type: "payment_intent.succeeded", data: { object: { id: paymentIntentId } } };
    await request(server).post("/payments/webhook").set("stripe-signature", "t=1,v1=fake").send(webhookEvent).expect(200);

    const res = await request(server).get(`/orders/${orderId}/timeline`).set(auth).expect(200);
    expect(res.body.currentStatus).toBe("IN_PRODUCTION");
    expect(res.body.events.map((e: { status: string }) => e.status)).toEqual(["QUOTE_APPROVED", "IN_PRODUCTION"]);
  });

  it("rejeita acesso à linha do tempo de um pedido de outro usuário (404 — não vaza existência)", async () => {
    app = await buildTestApp();
    const server = app.getHttpServer();
    const { orderId } = await setupOrder(server);

    const otherEmail = uniqueEmail("order-timeline-other");
    const otherRegisterRes = await request(server).post("/auth/register").send({ email: otherEmail, password: "senha12345" }).expect(201);
    const otherAuth = { Authorization: `Bearer ${otherRegisterRes.body.accessToken}` };

    await request(server).get(`/orders/${orderId}/timeline`).set(otherAuth).expect(404);
  });
});
