import { INestApplication } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { buildTestApp, uniqueEmail } from "./test-app.factory";
import { PrismaService } from "../src/prisma/prisma.service";
import { PhotoRetentionProcessor } from "../src/modules/generation/photo-retention.processor";
import { StorageService } from "../src/modules/generation/storage.service";

describe("Retenção da foto original (FR-022)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: StorageService;
  let processor: PhotoRetentionProcessor;

  afterEach(async () => {
    await app?.close();
  });

  async function createDeliveredOrderWithPhoto(deliveredAt: Date) {
    const user = await prisma.user.create({ data: { email: uniqueEmail("retention"), passwordHash: "x" } });
    const photoKey = `retention-test/${user.id}/photo.png`;
    await storage.upload(photoKey, Buffer.from("fake-photo-bytes"), "image/png");

    const cartoon = await prisma.generationAttempt.create({
      data: { userId: user.id, stage: "CARTOON", status: "DONE", provider: "fake", costUsd: new Prisma.Decimal(0.08), inputUrl: photoKey }
    });
    const preview3d = await prisma.generationAttempt.create({
      data: {
        userId: user.id,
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
        userId: user.id,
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
    const order = await prisma.order.create({ data: { userId: user.id, quoteId: quote.id, status: "DELIVERED" } });
    await prisma.orderStatusEvent.create({ data: { orderId: order.id, status: "DELIVERED", createdAt: deliveredAt } });

    return { cartoonId: cartoon.id, photoKey };
  }

  it("apaga a foto original de pedidos entregues há mais de 30 dias", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    processor = app.get(PhotoRetentionProcessor);

    const { cartoonId } = await createDeliveredOrderWithPhoto(new Date(Date.now() - 31 * 24 * 60 * 60 * 1000));

    await processor.cleanup();

    const updated = await prisma.generationAttempt.findUniqueOrThrow({ where: { id: cartoonId } });
    expect(updated.inputUrl).toBeNull();
  });

  it("não mexe na foto de um pedido entregue há menos de 30 dias", async () => {
    app = await buildTestApp();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);
    processor = app.get(PhotoRetentionProcessor);

    const { cartoonId, photoKey } = await createDeliveredOrderWithPhoto(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000));

    await processor.cleanup();

    const updated = await prisma.generationAttempt.findUniqueOrThrow({ where: { id: cartoonId } });
    expect(updated.inputUrl).toBe(photoKey);
  });
});
