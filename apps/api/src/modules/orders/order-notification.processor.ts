import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { OrderStatus } from "@prisma/client";
import { Resend } from "resend";
import { PrismaService } from "../../prisma/prisma.service";
import { RESEND_CLIENT } from "../../common/resend-client.provider";

export const ORDER_NOTIFICATION_QUEUE = "order-notification";

export type OrderNotificationJobData = { orderId: string; status: OrderStatus };

const STATUS_MESSAGE: Record<OrderStatus, string> = {
  QUOTE_APPROVED: "Recebemos seu pedido — a produção começa em breve.",
  IN_PRODUCTION: "Seu pedido entrou em produção.",
  PRINTED: "Sua peça foi impressa e está em preparação para envio.",
  SHIPPED_OR_READY: "Seu pedido foi enviado (ou está pronto para retirada).",
  DELIVERED: "Seu pedido foi entregue. Esperamos que goste!"
};

/**
 * Dispara a notificação de mudança de status (T046): sempre grava a
 * notificação in-app (fonte de verdade), e tenta o e-mail via Resend em
 * melhor esforço — falha no provider de e-mail não derruba o job nem
 * afeta a notificação in-app já persistida.
 */
@Processor(ORDER_NOTIFICATION_QUEUE)
export class OrderNotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(OrderNotificationProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(RESEND_CLIENT) private readonly resend: Resend
  ) {
    super();
  }

  async process(job: Job<OrderNotificationJobData>): Promise<void> {
    const { orderId, status } = job.data;
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { user: true } });
    if (!order) return;

    const message = STATUS_MESSAGE[status];

    await this.prisma.notification.create({
      data: { userId: order.userId, type: "ORDER_STATUS_CHANGED", message, orderId: order.id }
    });

    try {
      await this.resend.emails.send({
        from: "Foundrix <pedidos@foundrix.com>",
        to: order.user.email,
        subject: "Atualização do seu pedido Foundrix",
        html: `<p>${message}</p>`
      });
    } catch (err) {
      this.logger.warn(`Falha ao enviar e-mail de notificação para o pedido ${orderId}: ${(err as Error).message}`);
    }
  }
}
