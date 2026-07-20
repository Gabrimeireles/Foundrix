import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { OrderStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { StorageService } from "./storage.service";

export const PHOTO_RETENTION_QUEUE = "photo-retention";
export const PHOTO_RETENTION_REPEAT_JOB_ID = "photo-retention-daily";
const RETENTION_DAYS = 30;

/**
 * FR-022 — apaga a foto original (GenerationAttempt.inputUrl) 30 dias
 * após a CONCLUSÃO do pedido (Order.status = DELIVERED). A data de
 * conclusão vem de OrderStatusEvent (não existe `Order.deliveredAt`
 * dedicado — o histórico de status já registra exatamente esse
 * instante, ver T044).
 */
@Processor(PHOTO_RETENTION_QUEUE)
export class PhotoRetentionProcessor extends WorkerHost {
  private readonly logger = new Logger(PhotoRetentionProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService
  ) {
    super();
  }

  async process(_job: Job): Promise<void> {
    await this.cleanup();
  }

  /** Corpo extraído — testável diretamente, sem precisar simular um Job do BullMQ. */
  async cleanup(): Promise<void> {
    const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

    const deliveredEvents = await this.prisma.orderStatusEvent.findMany({
      where: { status: OrderStatus.DELIVERED, createdAt: { lt: cutoff } },
      select: { orderId: true }
    });
    if (deliveredEvents.length === 0) return;

    const orders = await this.prisma.order.findMany({
      where: { id: { in: deliveredEvents.map((e) => e.orderId) } },
      include: { quote: { include: { generationAttempt: true } } }
    });

    let cleaned = 0;
    for (const order of orders) {
      const cartoonId = order.quote.generationAttempt?.sourceGenerationAttemptId;
      if (!cartoonId) continue;

      const cartoon = await this.prisma.generationAttempt.findUnique({ where: { id: cartoonId } });
      if (!cartoon?.inputUrl) continue;

      await this.storage.delete(cartoon.inputUrl);
      await this.prisma.generationAttempt.update({ where: { id: cartoon.id }, data: { inputUrl: null } });
      cleaned += 1;
    }

    if (cleaned > 0) {
      this.logger.log(`Apagou a foto original de ${cleaned} pedido(s) entregue(s) há mais de ${RETENTION_DAYS} dias.`);
    }
  }
}
