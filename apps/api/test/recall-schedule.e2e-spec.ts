import { INestApplication } from "@nestjs/common";
import { getQueueToken } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import request from "supertest";
import { buildTestApp, sleep, uniqueEmail } from "./test-app.factory";
import { createTestPng } from "./fixtures/create-test-glb";
import { PrismaService } from "../src/prisma/prisma.service";
import { RecallDispatchProcessor } from "../src/modules/recall/recall-dispatch.processor";
import { RECALL_DISPATCH_QUEUE } from "../src/modules/recall/recall-dispatch.constants";
import { RecallTokenService } from "../src/modules/recall/recall-token.service";
import { recallJobId, RECALL_DELAYS } from "../src/modules/recall/recall-scheduler.service";

describe("Recall automático (User Story 4)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let dispatcher: RecallDispatchProcessor;
  let tokenService: RecallTokenService;

  afterEach(async () => {
    await app?.close();
  });

  async function setupQuote(server: any) {
    const email = uniqueEmail("recall");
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

    return { auth, quoteId: quoteRes.body.id };
  }

  it("agenda os 4 jobs de recall (1h/24h/72h/7d) na criação do Quote", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const { quoteId } = await setupQuote(server);

    const queue = app.get<Queue>(getQueueToken(RECALL_DISPATCH_QUEUE));
    for (const { label } of RECALL_DELAYS) {
      const job = await queue.getJob(recallJobId(quoteId, label));
      expect(job).toBeTruthy();
    }
  });

  it("não envia e cancela os jobs restantes quando o Quote já converteu em Order", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    dispatcher = app.get(RecallDispatchProcessor);
    const server = app.getHttpServer();
    const { auth, quoteId } = await setupQuote(server);

    await request(server).post("/orders").set(auth).send({ quoteId }).expect(201);

    await dispatcher.dispatch(quoteId, "1h");

    const events = await prisma.recallEvent.findMany({ where: { quoteId } });
    expect(events).toHaveLength(0); // nenhum RecallEvent criado — não chegou a enviar

    const queue = app.get<Queue>(getQueueToken(RECALL_DISPATCH_QUEUE));
    const remainingJob = await queue.getJob(recallJobId(quoteId, "24h"));
    expect(remainingJob).toBeFalsy(); // cancelado
  });

  it("envia o recall e marca o Quote como EXPIRED quando o prazo já passou (dispatch do 7d)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    dispatcher = app.get(RecallDispatchProcessor);
    const server = app.getHttpServer();
    const { quoteId } = await setupQuote(server);

    await prisma.quote.update({ where: { id: quoteId }, data: { expiresAt: new Date(Date.now() - 1000) } });

    await dispatcher.dispatch(quoteId, "7d");

    const quote = await prisma.quote.findUniqueOrThrow({ where: { id: quoteId } });
    expect(quote.status).toBe("EXPIRED");

    const events = await prisma.recallEvent.findMany({ where: { quoteId } });
    expect(events).toHaveLength(1);
    expect(events[0].channel).toBe("EMAIL");
  });

  it("reabre um Quote expirado via link de recall (token assinado) e autentica quem clica", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    tokenService = app.get(RecallTokenService);
    const server = app.getHttpServer();
    const { quoteId } = await setupQuote(server);

    await prisma.quote.update({ where: { id: quoteId }, data: { status: "EXPIRED", expiresAt: new Date(Date.now() - 1000) } });
    const token = tokenService.create(quoteId);

    const res = await request(server).get(`/recall/${quoteId}/reopen`).query({ token }).expect(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.quoteId).toBe(quoteId);

    const revived = await prisma.quote.findUniqueOrThrow({ where: { id: quoteId } });
    expect(revived.status).toBe("PENDING");
    expect(revived.expiresAt.getTime()).toBeGreaterThan(Date.now());

    // Com o Quote revivido e autenticado pelo próprio reopen, o checkout normal funciona.
    const auth = { Authorization: `Bearer ${res.body.accessToken}` };
    await request(server).post("/orders").set(auth).send({ quoteId }).expect(201);
  });

  it("rejeita reabertura de um Quote já convertido (409 — nada a reabrir)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    tokenService = app.get(RecallTokenService);
    const server = app.getHttpServer();
    const { auth, quoteId } = await setupQuote(server);

    await request(server).post("/orders").set(auth).send({ quoteId }).expect(201);
    const token = tokenService.create(quoteId);

    await request(server).get(`/recall/${quoteId}/reopen`).query({ token }).expect(409);
  });

  it("rejeita pagamento direto (POST /orders) sobre um Quote EXPIRED sem passar pelo reopen (410 Gone)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const { auth, quoteId } = await setupQuote(server);

    await prisma.quote.update({ where: { id: quoteId }, data: { status: "EXPIRED" } });

    await request(server).post("/orders").set(auth).send({ quoteId }).expect(410);
  });

  it("rejeita token de recall inválido (401)", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    const server = app.getHttpServer();
    const { quoteId } = await setupQuote(server);

    await request(server).get(`/recall/${quoteId}/reopen`).query({ token: "token-forjado" }).expect(401);
  });
});
